// clock.ts — injectable millisecond clock, so engines stay deterministic under test.

export interface Clock {
  now(): number;
}

export const systemClock: Clock = { now: () => Date.now() };
