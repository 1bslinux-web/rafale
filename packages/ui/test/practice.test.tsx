import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { LogicalLayout, PracticeSource } from '@rafale/core';
import { parseKeyboardLayouts } from '../src/keyboards/catalog';
import { buildGeometry } from '../src/keyboards/geometries';
import { DEFAULT_GEOMETRY } from '../src/keyboards/types';
import { TestConfigBar } from '../src/practice/TestConfigBar';
import { WordStream } from '../src/practice/WordStream';
import { ConsistencyChart } from '../src/practice/ConsistencyChart';
import { LiveMeter } from '../src/practice/LiveMeter';
import { PracticeView } from '../src/practice/PracticeView';
import { MiniKeyboardDock } from '../src/practice/MiniKeyboardDock';
import { PracticeResults } from '../src/practice/PracticeResults';
import { PracticeEngine } from '@rafale/core';

const layouts: LogicalLayout[] = parseKeyboardLayouts(
  JSON.parse(readFileSync(resolve(process.cwd(), '../../data/keyboards/layouts.json'), 'utf8')),
);
const trQ = layouts.find((l) => l.id === 'tr-Q')!;
const geometry = buildGeometry({ ...DEFAULT_GEOMETRY });

const source: PracticeSource = {
  words: ['ab', 'cd', 'ef'],
  commonWords: ['ab', 'cd', 'ef'],
  quotes: [{ id: 'q1', text: 'ab cd', source: 'Test' }],
  code: [{ id: 'c1', title: 'Test code', text: 'ab\ncd' }],
};
const sources = [{ id: 'en', label: 'English', source }];

describe('TestConfigBar', () => {
  const baseProps = {
    config: {
      mode: 'time' as const,
      durationSec: 30,
      wordCount: 25,
      wordSet: 'common' as const,
      punctuation: false,
      numbers: false,
    },
    onChange: vi.fn(),
    languages: [
      { id: 'en', label: 'English' },
      { id: 'tr', label: 'Türkçe' },
    ],
    language: 'en',
    onLanguageChange: vi.fn(),
    onRestart: vi.fn(),
  };

  it('switches mode and time/word-count options', () => {
    const onChange = vi.fn();
    const { rerender } = render(<TestConfigBar {...baseProps} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Words' }));
    expect(onChange).toHaveBeenCalledWith({ mode: 'words' });

    rerender(<TestConfigBar {...baseProps} onChange={onChange} config={{ ...baseProps.config, mode: 'words' }} />);
    expect(screen.queryByRole('button', { name: '60' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '50' }));
    expect(onChange).toHaveBeenCalledWith({ wordCount: 50 });

    rerender(<TestConfigBar {...baseProps} onChange={onChange} config={{ ...baseProps.config, mode: 'time' }} />);
    fireEvent.click(screen.getByRole('button', { name: '120' }));
    expect(onChange).toHaveBeenCalledWith({ durationSec: 120 });
  });

  it('toggles punctuation/numbers, word set, language and restart', () => {
    const onChange = vi.fn();
    const onLanguageChange = vi.fn();
    const onRestart = vi.fn();
    render(
      <TestConfigBar
        {...baseProps}
        onChange={onChange}
        onLanguageChange={onLanguageChange}
        onRestart={onRestart}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Punctuation' }));
    expect(onChange).toHaveBeenCalledWith({ punctuation: true });
    fireEvent.click(screen.getByRole('button', { name: 'Numbers' }));
    expect(onChange).toHaveBeenCalledWith({ numbers: true });
    fireEvent.click(screen.getByRole('button', { name: 'Extended' }));
    expect(onChange).toHaveBeenCalledWith({ wordSet: 'extended' });
    fireEvent.change(screen.getByLabelText('Practice language'), { target: { value: 'tr' } });
    expect(onLanguageChange).toHaveBeenCalledWith('tr');
    fireEvent.click(screen.getByRole('button', { name: 'Restart' }));
    expect(onRestart).toHaveBeenCalled();
  });

  it('keeps Restart outside the scrolling options, with an icon for narrow windows', () => {
    render(
      <TestConfigBar
        config={{ mode: 'time' }}
        language="en"
        languages={[{ id: 'en', label: 'English' }]}
        onChange={vi.fn()}
        onLanguageChange={vi.fn()}
        onRestart={vi.fn()}
      />,
    );
    const restart = screen.getByRole('button', { name: 'Restart' });
    expect(restart.closest('.rf-flow-config-scroll')).toBeNull();
    expect(restart.getAttribute('title')).toBe('Restart');
    expect(restart.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Time' }).closest('.rf-flow-config-scroll')).not.toBeNull();
  });

  it('hides punctuation/number options in quote and code modes', () => {
    const { rerender } = render(
      <TestConfigBar {...baseProps} config={{ ...baseProps.config, mode: 'quote' }} />,
    );
    expect(screen.queryByRole('button', { name: 'Punctuation' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Duration' })).toBeNull();
    rerender(<TestConfigBar {...baseProps} config={{ ...baseProps.config, mode: 'code' }} />);
    expect(screen.getByRole('button', { name: 'Code' })).toBeTruthy();
  });
});

describe('WordStream + chart + meter', () => {
  it('renders correct/wrong/pending chars and a smooth caret', () => {
    const { container } = render(<WordStream targetText="abc" typed="aX" status="running" />);
    const chars = container.querySelectorAll('.rf-flow-char');
    expect(chars).toHaveLength(3);
    expect(chars[0]!.className).toContain('is-correct');
    expect(chars[1]!.className).toContain('is-wrong');
    expect(chars[2]!.className).toContain('is-pending');
    expect(chars[2]!.className).toContain('is-active');
    expect(container.querySelector('.rf-flow-caret')).not.toBeNull();
  });

  it('marks the space the caret waits at while extra letters are typed', () => {
    const { container, rerender } = render(<WordStream targetText="ab cd" typed="ab" extra={1} status="running" />);
    const space = () => container.querySelector('[data-index="2"]')!.className.split(' ');
    expect(space()).toEqual(expect.arrayContaining(['is-wrong', 'is-active']));
    rerender(<WordStream targetText="ab cd" typed="ab" extra={0} status="running" />);
    expect(space()).toEqual(expect.arrayContaining(['is-pending', 'is-active']));
  });

  it('renders a consistency chart with one dot per sample', () => {
    const { container } = render(<ConsistencyChart samples={[1, 2, 3, 2]} />);
    expect(screen.getByRole('img', { name: 'Consistency chart' })).toBeTruthy();
    expect(container.querySelectorAll('.rf-flow-chart-dot')).toHaveLength(4);
    expect(container.querySelector('.rf-flow-chart-line')?.getAttribute('d')).toContain('M ');
  });

  it('shows live WPM/accuracy/remaining time', () => {
    const clock = { t: 0, now() { return this.t; } };
    const engine = new PracticeEngine(source, { mode: 'time', durationSec: 15, seed: 1 }, clock);
    engine.pressChar('a');
    clock.t = 1000;
    const snap = engine.snapshot();
    render(<LiveMeter snapshot={snap} />);
    expect(screen.getAllByText('wpm')[0]).toBeTruthy();
    expect(screen.getByText('Accuracy')).toBeTruthy();
    expect(screen.getByText('0:14')).toBeTruthy();
  });
});

describe('PracticeView integration', () => {
  it('starts on typing, shows focus class, completes a words test and shows results', () => {
    const onFocusChange = vi.fn();
    const onSound = vi.fn();
    const config = { mode: 'words' as const, wordCount: 1, seed: 9, wordSet: 'common' as const };
    const { container } = render(
      <PracticeView
        sources={[{ id: 'en', label: 'English', source: { words: ['ab'] } }]}
        language="en"
        onLanguageChange={vi.fn()}
        config={config}
        onConfigChange={vi.fn()}
        layout={trQ}
        geometry={geometry}
        focusMode
        onFocusChange={onFocusChange}
        onSound={onSound}
      />,
    );
    const root = screen.getByLabelText('Typing test');
    expect(container.querySelector('.rf-flow')).not.toBeNull();
    expect(container.querySelector('.rf-flow.is-focus')).toBeNull();
    expect(container.querySelector('.rf-flow-stream')?.textContent?.trim()).toBe('ab');

    fireEvent.keyDown(root, { key: 'a', code: 'KeyA' });
    expect(container.querySelector('.rf-flow.is-focus')).not.toBeNull();
    expect(onFocusChange).toHaveBeenLastCalledWith(true);
    expect(onSound).toHaveBeenCalledWith('key', expect.any(String));

    fireEvent.keyDown(root, { key: 'b', code: 'KeyB' });
    expect(screen.getByRole('region', { name: 'Test results' })).toBeTruthy();
    expect(onFocusChange).toHaveBeenLastCalledWith(false);
    expect(onSound).toHaveBeenCalledWith('complete');
    expect(screen.getByRole('button', { name: 'New test' })).toBeTruthy();
  });

  it('accepts a wrong character, marks it, and Backspace/Escape restart the run', () => {
    const { container } = render(
      <PracticeView
        sources={[{ id: 'en', label: 'English', source: { words: ['ab'] } }]}
        language="en"
        onLanguageChange={vi.fn()}
        config={{ mode: 'words', wordCount: 1, seed: 9, wordSet: 'common' }}
        onConfigChange={vi.fn()}
        layout={trQ}
        geometry={geometry}
        focusMode
      />,
    );
    const root = screen.getByLabelText('Typing test');
    fireEvent.keyDown(root, { key: 'x', code: 'KeyX' });
    expect(container.querySelector('.rf-flow-char.is-wrong')).not.toBeNull();
    fireEvent.keyDown(root, { key: 'Backspace', code: 'Backspace' });
    expect(container.querySelector('.rf-flow-char.is-wrong')).toBeNull();
    fireEvent.keyDown(root, { key: 'a', code: 'KeyA' });
    expect(container.querySelector('.rf-flow.is-focus')).not.toBeNull();
    fireEvent.keyDown(root, { key: 'Escape', code: 'Escape' });
    expect(container.querySelector('.rf-flow.is-focus')).toBeNull();
  });

  it('handles quote and code modes through the shared input', () => {
    const { container, rerender } = render(
      <PracticeView
        sources={sources}
        language="en"
        onLanguageChange={vi.fn()}
        config={{ mode: 'quote', quoteId: 'q1' }}
        onConfigChange={vi.fn()}
        layout={trQ}
        geometry={geometry}
        focusMode={false}
      />,
    );
    expect(container.querySelector('.rf-flow-stream')?.textContent?.trim()).toBe('ab cd');
    expect(screen.getByText(/Test/)).toBeTruthy();
    rerender(
      <PracticeView
        sources={sources}
        language="en"
        onLanguageChange={vi.fn()}
        config={{ mode: 'code', codeId: 'c1' }}
        onConfigChange={vi.fn()}
        layout={trQ}
        geometry={geometry}
        focusMode={false}
      />,
    );
    expect(container.querySelector('.rf-flow-stream')?.textContent?.replace(/\s+/g, '')).toBe('abcd');
    expect(screen.getByText('Test code')).toBeTruthy();
  });

  it('prose waits at a space after an extra letter; code keeps every position', () => {
    const onSound = vi.fn();
    const view = (customKind: 'prose' | 'code') => (
      <PracticeView
        sources={sources}
        language="en"
        onLanguageChange={vi.fn()}
        config={{ mode: 'custom', customText: 'ab cd', customKind }}
        onConfigChange={vi.fn()}
        layout={trQ}
        geometry={geometry}
        onSound={onSound}
      />
    );
    const press = (key: string) =>
      fireEvent.keyDown(screen.getByLabelText('Typing test'), {
        key,
        code: key === ' ' ? 'Space' : `Key${key.toUpperCase()}`,
      });
    const { container, rerender } = render(view('prose'));
    const charClass = (i: number) => container.querySelector(`[data-index="${i}"]`)!.className;
    press('a');
    press('b');
    press('x');
    expect(onSound).toHaveBeenLastCalledWith('error', expect.anything());
    expect(charClass(2)).toContain('is-wrong is-active');
    [' ', 'c', 'd'].forEach(press);
    expect(screen.getByRole('region', { name: 'Test results' })).toBeTruthy();
    expect(screen.getByText('Errors').nextElementSibling?.textContent).toBe('1');

    rerender(view('code'));
    press('a');
    press(' ');
    expect(charClass(1)).toContain('is-wrong');
    expect(charClass(2)).toContain('is-active');
  });

  it('focus-loss overlay: first key dismisses without typing and restores focus', () => {
    const { container } = render(
      <PracticeView
        sources={[{ id: 'en', label: 'English', source: { words: ['ab'] } }]}
        language="en"
        onLanguageChange={vi.fn()}
        config={{ mode: 'words', wordCount: 1, seed: 9, wordSet: 'common' }}
        onConfigChange={vi.fn()}
        layout={trQ}
        geometry={geometry}
        focusMode={false}
      />,
    );
    const root = screen.getByLabelText('Typing test');
    root.focus();
    fireEvent.blur(root, { relatedTarget: document.body });
    expect(screen.getByText('Click or press any key to continue')).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'a', code: 'KeyA' });
    expect(screen.queryByText('Click or press any key to continue')).toBeNull();
    expect(container.querySelector('.rf-flow-char.is-correct')).toBeNull(); // the first key was not typed
    expect(document.activeElement).toBe(root);
    // The next key types.
    fireEvent.keyDown(root, { key: 'a', code: 'KeyA' });
    expect(container.querySelector('.rf-flow-char.is-correct')).not.toBeNull();
  });

  it('focus loss pauses the Flow timer; dismissing the overlay resumes it', () => {
    const nowSpy = vi.spyOn(Date, 'now');
    let now = 1_000_000;
    nowSpy.mockImplementation(() => now);
    try {
      const { container } = render(
        <PracticeView
          sources={[{ id: 'en', label: 'English', source: { words: ['ab', 'cd'] } }]}
          language="en"
          onLanguageChange={vi.fn()}
          config={{ mode: 'time', durationSec: 15, seed: 9, wordSet: 'common' }}
          onConfigChange={vi.fn()}
          layout={trQ}
          geometry={geometry}
          focusMode={false}
        />,
      );
      const root = screen.getByLabelText('Typing test');
      root.focus();
      const first = container.querySelector('.rf-flow-char')?.textContent ?? 'a';
      fireEvent.keyDown(root, { key: first, code: `Key${first.toUpperCase()}` });
      now += 2000;
      fireEvent.blur(root, { relatedTarget: document.body });
      expect(screen.getByText('Click or press any key to continue')).toBeTruthy();
      now += 30_000; // no time passes while paused, the test does not end
      fireEvent.keyDown(document.body, { key: 'Shift', code: 'ShiftLeft' }); // re-render; the overlay stays
      expect(screen.getByText('Click or press any key to continue')).toBeTruthy();
      expect(container.querySelector('.rf-flow-results, .rf-practice-results')).toBeNull();
      fireEvent.keyDown(document.body, { key: 'x', code: 'KeyX' });
      expect(screen.queryByText('Click or press any key to continue')).toBeNull();
      now += 1000;
      // The clock counts active time only: the 30 s pause did not count (0:12–0:13 left, not 0:00)
      const clock = container.querySelector('.rf-flow-live-clock');
      expect(clock?.textContent).toMatch(/^0:1[23]$/);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('renders a 3-line clipped viewport and line-aligned text transform', () => {
    const { container } = render(<WordStream targetText="abc def ghi jkl mno" typed="" status="running" />);
    const stream = container.querySelector('.rf-flow-stream')!;
    const view = stream.querySelector('.rf-flow-stream-view')!;
    const text = stream.querySelector('.rf-flow-stream-text') as HTMLElement;
    expect(view).toBeTruthy();
    expect(view.contains(text)).toBe(true);
    expect(text.style.transform).toContain('translateY');
    expect(text.querySelectorAll('.rf-flow-char')).toHaveLength(19);
    expect(stream.querySelector('.rf-flow-caret')).not.toBeNull();
  });

  it('opens the mini keyboard dock with SmartKeyboard', () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <MiniKeyboardDock
          layout={trQ}
          geometry={geometry}
          combo={null}
          activeStep={0}
          open={open}
          onToggle={() => setOpen((v) => !v)}
        />
      );
    }
    const { container } = render(<Harness />);
    expect(container.querySelectorAll('.rf-sk-key')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /Keyboard/ }));
    expect(container.querySelectorAll('.rf-sk-key').length).toBe(geometry.keys.length);
  });

  it('renders PracticeResults metrics and actions', () => {
    const engine = new PracticeEngine(source, { mode: 'words', wordCount: 1, seed: 9, wordSet: 'common' });
    const onRetry = vi.fn();
    const onNext = vi.fn();
    render(
      <PracticeResults
        snapshot={{ ...engine.snapshot(), status: 'finished', stats: { ...engine.snapshot().stats, wpm: 60 } }}
        onRetry={onRetry}
        onNext={onNext}
      />,
    );
    expect(screen.getAllByText('wpm')[0]).toBeTruthy();
    expect(screen.getByText('60')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    fireEvent.click(screen.getByRole('button', { name: 'New test' }));
    expect(onRetry).toHaveBeenCalled();
    expect(onNext).toHaveBeenCalled();
  });

  it('PracticeResults shortcuts: Enter new test, R retry, Esc close; Kbd hints', () => {
    vi.useFakeTimers();
    const engine = new PracticeEngine(source, { mode: 'words', wordCount: 1, seed: 9, wordSet: 'common' });
    const snap = engine.snapshot();
    const onRetry = vi.fn();
    const onNext = vi.fn();
    const onClose = vi.fn();
    render(
      <PracticeResults snapshot={{ ...snap, status: 'finished' }} onRetry={onRetry} onNext={onNext} onClose={onClose} />,
    );
    const newTest = screen.getByRole('button', { name: 'New test' });
    expect(document.activeElement).toBe(newTest);
    expect(newTest.querySelector('kbd.rf-kbd')?.textContent).toBe('Enter');
    expect(screen.getByRole('button', { name: 'Try again' }).querySelector('kbd.rf-kbd')?.textContent).toBe('R');
    vi.advanceTimersByTime(600);
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onNext).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(600);
    fireEvent.keyDown(document.body, { key: 'r' });
    expect(onRetry).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(600);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
