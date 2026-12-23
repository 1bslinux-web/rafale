import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Curriculum, HistoryData, KeyStat, LogicalLayout, SessionRecord } from '@rafale/core';
import { ProgressView } from '../src/progress/ProgressView';
import { identityTranslator as t } from '../src/i18n/i18n';

const NOW = 1_800_000_000_000;

const layout: LogicalLayout = {
  id: 'test',
  language: 'en',
  languageLabel: 'Test',
  name: 'Test',
  fingerprint: {},
  keys: {
    KeyA: { normal: 'a', shift: 'A' },
    KeyB: { normal: 'b', shift: 'B' },
    KeyK: { normal: 'k', shift: 'K' },
    Space: { normal: ' ' },
  },
  deadKeys: {},
};

const curriculum: Curriculum = { layoutId: 'test', courses: [] };

function stat(hits: number, avgMs: number, misses = 0): KeyStat {
  return { hits, samples: hits, totalMs: Math.round(avgMs * hits), misses };
}

function historyWith(keyStats: Record<string, KeyStat> | null): HistoryData {
  const session: SessionRecord = {
    id: 's1',
    mode: 'training',
    track: 'training:test:home:1',
    layoutId: 'test',
    startedAt: NOW - 60_000,
    durationMs: 30_000,
    wpm: 42,
    accuracy: 96,
    chars: 120,
    errors: 2,
  };
  return {
    version: 1,
    sessions: [session],
    keyStats: keyStats === null ? {} : { test: keyStats },
    bests: {},
    ghosts: {},
  };
}

function renderProgress(history: HistoryData, onPracticeWeakKeys = vi.fn()) {
  render(
    <ProgressView
      history={history}
      curriculum={curriculum}
      layout={layout}
      speedUnit="wpm"
      locale="en"
      t={t}
      onOpenLesson={vi.fn()}
      onExport={vi.fn()}
      onImport={() => true}
      onClear={vi.fn()}
      onPracticeWeakKeys={onPracticeWeakKeys}
      now={NOW}
    />,
  );
  return onPracticeWeakKeys;
}

describe('ProgressView weak-keys practice', () => {
  it('offers a lesson from the slow and missed keys and reports them', () => {
    const onPractice = renderProgress(historyWith({ a: stat(40, 120), k: stat(30, 400, 12) }));
    fireEvent.click(screen.getByRole('button', { name: 'Practice weak keys' }));
    expect(onPractice).toHaveBeenCalledWith(['k']);
  });

  it('hides the button without statistics', () => {
    renderProgress(historyWith(null));
    expect(screen.queryByRole('button', { name: 'Practice weak keys' })).toBeNull();
  });

  it('hides the button when every key is steady', () => {
    renderProgress(historyWith({ a: stat(40, 120), b: stat(40, 118) }));
    expect(screen.queryByRole('button', { name: 'Practice weak keys' })).toBeNull();
  });
});

function importFile(text: string) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([text], 'backup.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: async () => text });
  fireEvent.change(input, { target: { files: [file] } });
}

function renderWithImport(history: HistoryData, onImport: (json: string) => boolean) {
  render(
    <ProgressView
      history={history}
      curriculum={curriculum}
      layout={layout}
      speedUnit="wpm"
      locale="en"
      t={t}
      onOpenLesson={vi.fn()}
      onExport={vi.fn()}
      onImport={onImport}
      onClear={vi.fn()}
      now={NOW}
    />,
  );
}

/** The smallest export the import accepts. */
const EXPORT = JSON.stringify(historyWith({}));

describe('ProgressView import', () => {
  it('rejects a file without sessions before asking', async () => {
    const onImport = vi.fn(() => true);
    renderWithImport(historyWith({}), onImport);
    importFile('{"version":1}');
    expect((await screen.findByRole('alert')).textContent).toBe('That file is not a Rafale history export.');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onImport).not.toHaveBeenCalled();
  });

  it('asks before replacing a non-empty history', async () => {
    const onImport = vi.fn(() => true);
    renderWithImport(historyWith({}), onImport);

    importFile(EXPORT);
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(onImport).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onImport).not.toHaveBeenCalled();

    importFile(EXPORT);
    fireEvent.click(await screen.findByRole('button', { name: 'Replace' }));
    expect(onImport).toHaveBeenCalledWith(EXPORT);
  });

  it('imports immediately when there is no history yet', async () => {
    const onImport = vi.fn(() => true);
    const empty: HistoryData = { version: 1, sessions: [], keyStats: {}, bests: {}, ghosts: {} };
    renderWithImport(empty, onImport);

    importFile(EXPORT);
    await waitFor(() => expect(onImport).toHaveBeenCalledWith(EXPORT));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
