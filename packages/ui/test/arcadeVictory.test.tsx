import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { winCampaign } from './arcadeHarness';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Arcade victory', () => {
  it('records a victory exactly once, although the last key ends the game', () => {
    const onGameEnd = vi.fn();
    const { engine } = winCampaign(onGameEnd);
    expect(screen.getByRole('dialog', { name: 'Victory' })).toBeTruthy();
    expect(onGameEnd).toHaveBeenCalledTimes(1);
    expect(onGameEnd.mock.calls[0]![0]).toBe(engine.snapshot().score);
    expect(screen.getByText('New record!')).toBeTruthy();
  });
});
