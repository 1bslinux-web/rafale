import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { PracticeEngine } from '@rafale/core';
import { RESULT_KEY_GRACE_MS, createKeyGrace } from '../src/hooks/keyGrace';
import { PracticeResults } from '../src/practice/PracticeResults';
import { winCampaign } from './arcadeHarness';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

function renderResults() {
  const snapshot = new PracticeEngine({ words: ['ab'] }, { mode: 'words', wordCount: 1, seed: 9 }).snapshot();
  const handlers = { onRetry: vi.fn(), onNext: vi.fn(), onClose: vi.fn() };
  render(<PracticeResults snapshot={{ ...snapshot, status: 'finished' }} {...handlers} />);
  return handlers;
}

describe('createKeyGrace', () => {
  it('accepts keys after 600 quiet milliseconds, counted from the last key, until the next screen', () => {
    let now = 0;
    const grace = createKeyGrace(() => now);
    expect(RESULT_KEY_GRACE_MS).toBe(600);
    now = 599;
    expect(grace.press()).toBe(false);
    now = 1198;
    expect(grace.press()).toBe(false);
    now = 1798;
    expect(grace.press()).toBe(true);
    now = 1850;
    expect(grace.press()).toBe(true);
    grace.restart();
    now = 1900;
    expect(grace.press()).toBe(false);
  });
});

describe('result screen shortcuts', () => {
  it('ignores R until typing has stopped', () => {
    const { onRetry } = renderResults();
    wait(599);
    fireEvent.keyDown(document.body, { key: 'r' });
    expect(onRetry).not.toHaveBeenCalled();
    wait(600);
    fireEvent.keyDown(document.body, { key: 'r' });
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('swallows Space, Enter and Escape while the typist keeps going', () => {
    const { onRetry, onNext, onClose } = renderResults();
    const focused = document.activeElement!;
    for (let i = 0; i < 20; i++) {
      wait(100);
      fireEvent.keyDown(focused, { key: 'a' });
    }
    for (const key of [' ', 'Enter', 'Escape', 'R']) {
      wait(100);
      // fireEvent returns false when the default action (activating the focused button) is prevented.
      expect(fireEvent.keyDown(focused, { key }), key).toBe(false);
    }
    expect([onRetry, onNext, onClose].map((f) => f.mock.calls.length)).toEqual([0, 0, 0]);
    wait(600);
    expect(fireEvent.keyDown(focused, { key: 'Enter' })).toBe(true);
  });

  it('stays usable from the keyboard once typing has stopped', () => {
    const { onRetry } = renderResults();
    wait(30_000);
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    wait(300);
    // Not prevented: Enter activates the focused button.
    expect(fireEvent.keyDown(document.activeElement!, { key: 'Enter' })).toBe(true);
    wait(100);
    fireEvent.keyDown(document.body, { key: 'r' });
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('a held key does nothing until it is released', () => {
    const { onRetry } = renderResults();
    for (let i = 0; i < 40; i++) {
      wait(30);
      fireEvent.keyDown(document.body, { key: 'r', repeat: true });
    }
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('clicks work at once, and other keys are left alone', () => {
    const { onNext } = renderResults();
    expect(fireEvent.keyDown(document.body, { key: 'Tab' })).toBe(true);
    expect(fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true })).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'New test' }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('Arcade keeps its end screen while the typist keeps going', () => {
    const { root } = winCampaign(vi.fn());
    fireEvent.keyDown(root, { key: 'r', code: 'KeyR' });
    fireEvent.keyDown(root, { key: 'Enter', code: 'Enter' });
    expect(screen.getByRole('dialog', { name: 'Victory' })).toBeTruthy();
    wait(600);
    fireEvent.keyDown(root, { key: 'r', code: 'KeyR' });
    expect(screen.queryByRole('dialog', { name: 'Victory' })).toBeNull();
  });
});
