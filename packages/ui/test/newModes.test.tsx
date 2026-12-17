import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Keystroke, LogicalLayout, StumbleReport } from '@rafale/core';
import { Rail } from '../src/components/Rail';
import { stumbleRows } from '../src/components/StumbleList';
import { canTypeOn } from '../src/components/CopyDesk';
import { createHistoryStore } from '../src/history/store';
import { recordSession } from '../src/history/recorders';
import { MAX_SAVED_TEXTS, createTextStore, normalizeTexts, titleFor } from '../src/history/texts';
import { heatStep } from '../src/progress/ProgressView';
import { comboText } from '../src/utils/combo';
import { createWordPicker } from '../src/utils/words';
import { defaultSettings, normalizeSettings } from '../src/settings';
import { ZenView } from '../src/zen/ZenView';
import { identityTranslator as t } from '../src/i18n/i18n';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const layout: LogicalLayout = {
  id: 'test',
  language: 'xx',
  languageLabel: 'Test',
  name: 'Test',
  fingerprint: {},
  keys: {
    KeyA: { normal: 'a', shift: 'A' },
    KeyB: { normal: 'b', shift: 'B' },
    KeyE: { normal: 'e', shift: 'E', altGr: '€' },
    Space: { normal: ' ' },
    BracketLeft: { normal: '^', shift: '¨', dead: ['normal', 'shift'] },
  },
  deadKeys: { '^': { e: 'ê' } },
};

function keys(text: string, stepMs = 200): Keystroke[] {
  return [...text].map((ch, i) => ({ t: (i + 1) * stepMs, i, to: i + 1, expected: ch, typed: ch, ok: true }));
}

describe('recordSession', () => {
  const base = {
    mode: 'flow' as const,
    track: 'flow:en:words:10',
    layoutId: 'test',
    startedAt: 1,
    durationMs: 10_000,
    wpm: 40,
    chars: 50,
    errors: 1,
  };

  it('keeps a ghost only for an accurate run', () => {
    const store = createHistoryStore(memoryStorage());
    recordSession(store, { ...base, accuracy: 80, keystrokes: keys('ab ab ab'), ghost: true });
    expect(store.get().ghosts[base.track]).toBeUndefined();
    recordSession(store, { ...base, accuracy: 97, keystrokes: keys('ab ab ab'), ghost: true });
    expect(store.get().ghosts[base.track]).toBeDefined();
  });

  it('reports the previous best and returns a stumble report', () => {
    const store = createHistoryStore(memoryStorage());
    const first = recordSession(store, { ...base, accuracy: 97, keystrokes: keys('abab') });
    expect(first.isBest).toBe(true);
    expect(first.report).toBeDefined();
    const second = recordSession(store, { ...base, wpm: 30, accuracy: 97 });
    expect(second.isBest).toBe(false);
    expect(second.previousBest?.wpm).toBe(40);
  });
});

describe('saved texts', () => {
  it('saves newest first, dedupes the same text and caps the list', () => {
    const store = createTextStore(memoryStorage());
    store.save({ title: 'One', text: 'first text', kind: 'prose' }, 1);
    store.save({ title: 'Two', text: 'second text', kind: 'prose' }, 2);
    store.save({ title: 'One again', text: 'first text', kind: 'prose' }, 3);
    expect(store.list().map((s) => s.title)).toEqual(['One again', 'Two']);
    for (let i = 0; i < MAX_SAVED_TEXTS + 3; i++) store.save({ title: `T${i}`, text: `text ${i}`, kind: 'code' }, 10 + i);
    expect(store.list()).toHaveLength(MAX_SAVED_TEXTS);
    const id = store.list()[0]!.id;
    store.remove(id);
    expect(store.list().some((s) => s.id === id)).toBe(false);
  });

  it('drops broken entries when loading', () => {
    expect(normalizeTexts([{ id: 'x' }, null, { id: 'a', title: 'A', text: 'abc', kind: 'prose', addedAt: 1 }])).toHaveLength(1);
  });

  it('titles a text by its file name or its first line', () => {
    expect(titleFor('whatever', 'notes.md')).toBe('notes');
    expect(titleFor('Notes on wind\nA rafale is a gust')).toBe('Notes on wind');
  });
});

describe('small helpers', () => {
  it('stumbleRows lists the slowest keys first, then the missed ones', () => {
    const report: StumbleReport = {
      avgMs: 150,
      slowest: [
        { char: 'q', avgMs: 400, samples: 3, misses: 0, hits: 3, accuracy: 100 },
        { char: 'z', avgMs: 300, samples: 3, misses: 1, hits: 3, accuracy: 75 },
      ],
      missed: [{ char: 'x', avgMs: 0, samples: 0, misses: 2, hits: 0, accuracy: 0 }],
      perChar: {},
    } as unknown as StumbleReport;
    expect(stumbleRows(report).map((r) => r.char)).toEqual(['q', 'z', 'x']);
    expect(stumbleRows(report, 1)).toHaveLength(1);
  });

  it('comboText names modifier and dead-key steps, and nothing for a plain key', () => {
    expect(comboText(layout, 'a', t)).toBeNull();
    expect(comboText(layout, '€', t)).toContain('AltGr');
    expect(comboText(layout, 'ê', t)).toContain('^');
  });

  it('heatStep maps a value into five steps', () => {
    expect(heatStep(100, 100, 500)).toBe(0);
    expect(heatStep(500, 100, 500)).toBe(4);
    expect(heatStep(300, 100, 500)).toBe(2);
    expect(heatStep(3, 3, 3)).toBe(2);
  });

  it('the word picker never repeats a word twice in a row', () => {
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const next = createWordPicker(['a', 'b', 'c'], random);
    let last = '';
    for (let i = 0; i < 60; i++) {
      const w = next();
      expect(w).not.toBe(last);
      last = w;
    }
  });

  it('canTypeOn accepts what the layout can produce', () => {
    const can = canTypeOn(layout);
    expect(can('a')).toBe(true);
    expect(can('ê')).toBe(true);
    expect(can('©')).toBe(false);
    expect(can('\n')).toBe(true);
  });

  it('settings keep the new options and repair bad values', () => {
    const d = defaultSettings();
    expect(d.keySoundProfile).toBe('thock');
    expect(d.ghost).toBe(true);
    expect(d.survivalEffects).toBe('on');
    const n = normalizeSettings({ ...d, keySoundProfile: 'loud', ghost: 'yes', survivalEffects: false });
    expect(normalizeSettings({ ...d, survivalEffects: 'on' }).survivalEffects).toBe('on');
    expect(normalizeSettings({ ...d, survivalEffects: true }).survivalEffects).toBe('on');
    expect(n.keySoundProfile).toBe('thock');
    expect(n.ghost).toBe(true);
    expect(n.survivalEffects).toBe('off');
  });
});

describe('Rail', () => {
  it('moves between modes with the arrow keys', () => {
    const onSelect = vi.fn();
    render(
      <Rail
        items={[
          { id: 'training', label: 'Training', icon: 'target', color: 'red' },
          { id: 'flow', label: 'Flow', icon: 'flow', color: 'blue' },
        ]}
        active="training"
        onSelect={onSelect}
        keyboardCode="EN-US"
        keyboardName="English (US)"
        onKeyboard={() => {}}
        onSettings={() => {}}
        t={t}
      />,
    );
    fireEvent.keyDown(screen.getByRole('tab', { name: /Training/ }), { key: 'ArrowDown' });
    expect(onSelect).toHaveBeenCalledWith('flow', true);
    fireEvent.click(screen.getByRole('tab', { name: /Flow/ }));
    expect(onSelect).toHaveBeenCalledWith('flow', false);
  });
});

describe('ZenView', () => {
  it('waits for the right key: a slip does not move the caret', () => {
    const onSound = vi.fn();
    const { container } = render(
      <ZenView
        words={['ab']}
        custom={{ title: 'Mine', text: 'ab ab' }}
        onClearCustom={() => {}}
        layout={layout}
        t={t}
        onSound={onSound}
        soundProfile="thock"
        onSoundProfile={() => {}}
        languages={[{ id: 'xx', label: 'Test' }]}
        language="xx"
        onLanguageChange={() => {}}
      />,
    );
    const root = container.querySelector('.rf-zen') as HTMLElement;
    const typed = () => container.querySelectorAll('.rf-flow-char.is-correct, .rf-flow-char.is-wrong').length;
    fireEvent.keyDown(root, { key: 'a', code: 'KeyA' });
    expect(typed()).toBe(1);
    fireEvent.keyDown(root, { key: 'a', code: 'KeyA' });
    expect(typed()).toBe(1);
    expect(onSound).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(root, { key: 'b', code: 'KeyB' });
    expect(typed()).toBe(2);
  });
});
