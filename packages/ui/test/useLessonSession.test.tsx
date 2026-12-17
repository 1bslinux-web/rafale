import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { KeyInput, PressOutcome } from '@rafale/core';
import { useLessonSession } from '../src/hooks/useLessonSession';
import type { LessonSession, UseLessonSessionOptions } from '../src/hooks/useLessonSession';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let now = 0;
const clock = { now: () => now };

interface Harness {
  result: { current: LessonSession };
  feedback: (PressOutcome | 'finished')[];
  rerender: (opts: Partial<UseLessonSessionOptions>) => void;
}

function setup(overrides: Partial<UseLessonSessionOptions> = {}): Harness {
  const feedback: (PressOutcome | 'finished')[] = [];
  const hook = renderHook(
    (opts: Partial<UseLessonSessionOptions>) =>
      useLessonSession({ text: 'abc', clock, onFeedback: (e) => feedback.push(e), ...opts }),
    { initialProps: overrides },
  );
  return { result: hook.result, feedback, rerender: hook.rerender };
}

const press = (h: Harness, input: KeyInput) =>
  act(() => {
    h.result.current.press(input);
  });
const type = (h: Harness, ch: string) => press(h, { kind: 'char', char: ch });
const backspace = (h: Harness) => press(h, { kind: 'backspace' });

beforeEach(() => {
  now = 0;
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useLessonSession', () => {
  it('advances on correct keys and finishes with feedback', () => {
    const h = setup();
    expect(h.result.current.state).toBe('idle');
    expect(h.result.current.expectedChar).toBe('a');
    type(h, 'a');
    expect(h.result.current.state).toBe('active');
    type(h, 'b');
    type(h, 'c');
    expect(h.result.current.state).toBe('finished');
    expect(h.result.current.position).toBe(3);
    expect(h.result.current.results).toEqual(['correct', 'correct', 'correct']);
    expect(h.result.current.expectedChar).toBeNull();
    expect(h.feedback).toEqual(['correct', 'correct', 'correct', 'finished']);
  });

  it('stop mode: a wrong key keeps the cursor, marks the character and bumps wrongTick', () => {
    const h = setup();
    type(h, 'x');
    expect(h.result.current.position).toBe(0);
    expect(h.result.current.results[0]).toBe('wrong');
    expect(h.result.current.wrongTick).toBe(1);
    type(h, 'a');
    expect(h.result.current.position).toBe(1);
    expect(h.result.current.results[0]).toBe('corrected');
    expect(h.result.current.stats.wrongKeystrokes).toBe(1);
  });

  it('advance mode: a wrong key is marked and the cursor moves on', () => {
    const h = setup({ errorMode: 'advance' });
    type(h, 'x');
    expect(h.result.current.position).toBe(1);
    expect(h.result.current.results[0]).toBe('wrong');
  });

  it('backspace moves back and clears marks; it is ignored when disabled', () => {
    const h = setup();
    type(h, 'a');
    type(h, 'b');
    backspace(h);
    expect(h.result.current.position).toBe(1);
    expect(h.result.current.results).toEqual(['correct', 'pending', 'pending']);
    expect(h.feedback.at(-1)).toBe('back');

    const locked = setup({ allowBackspace: false });
    type(locked, 'a');
    backspace(locked);
    expect(locked.result.current.position).toBe(1);
    expect(locked.feedback).toEqual(['correct']);
  });

  it('pause stops the clock and ignores keys until resume', () => {
    const h = setup({ text: 'abcd' });
    type(h, 'a');
    now = 1000;
    act(() => h.result.current.pause());
    expect(h.result.current.state).toBe('paused');
    now = 61_000;
    type(h, 'b');
    expect(h.result.current.position).toBe(1);
    act(() => h.result.current.resume());
    now = 62_000;
    type(h, 'b');
    expect(h.result.current.position).toBe(2);
    expect(h.result.current.stats.elapsedMs).toBe(2000);
  });

  it('ticks while active so the clock display updates', () => {
    const h = setup();
    type(h, 'a');
    now = 1500;
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(h.result.current.stats.elapsedMs).toBe(1500);
  });

  it('restart and a new text start a fresh engine', () => {
    const h = setup();
    type(h, 'a');
    type(h, 'x');
    act(() => h.result.current.restart());
    expect(h.result.current.state).toBe('idle');
    expect(h.result.current.position).toBe(0);
    expect(h.result.current.results).toEqual(['pending', 'pending', 'pending']);

    h.rerender({ text: 'xy' });
    expect(h.result.current.total).toBe(2);
    expect(h.result.current.expectedChar).toBe('x');
  });

  it('reports live speed and progress', () => {
    const h = setup({ text: 'abcde' });
    type(h, 'a');
    now = 60_000;
    for (const ch of 'bcde') type(h, ch);
    expect(h.result.current.stats.progress).toBe(100);
    expect(h.result.current.stats.wpm).toBeCloseTo(1, 5);
  });
});
