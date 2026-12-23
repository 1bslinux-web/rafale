import { describe, expect, it } from 'vitest';
import { SurvivalEngine } from '../../src/index';
import type { Clock } from '../../src/index';

function manualClock(start = 1000): Clock & { advance(ms: number): void } {
  let now = start;
  return { now: () => now, advance: (ms) => (now += ms) };
}

function words(list: string[]): () => string {
  let i = 0;
  return () => list[i++ % list.length]!;
}

describe('SurvivalEngine', () => {
  const opts = { startMs: 5000, bonusMs: 1500, minBonusMs: 500, rampMs: 10_000, penaltyMs: 1000, maxBankMs: 8000 };

  it('starts on the first key and buys time with clean words', () => {
    const clock = manualClock();
    const engine = new SurvivalEngine(words(['ab']), opts, clock);
    expect(engine.snapshot().status).toBe('idle');
    expect(engine.snapshot().remainingMs).toBe(5000);
    engine.pressChar('a');
    clock.advance(1000);
    engine.pressChar('b');
    engine.pressChar(' ');
    const snap = engine.snapshot();
    expect(snap.cleanWords).toBe(1);
    // A two-letter word buys 60% of the bonus (the bonus is set for five-letter words).
    expect(snap.lastEvent).toMatchObject({ kind: 'bonus', deltaMs: 840 });
    expect(snap.remainingMs).toBe(5000 - 1000 + 840);
  });

  it('gives longer words a bigger bonus', () => {
    const clock = manualClock();
    const engine = new SurvivalEngine(words(['abcdefghijk']), opts, clock);
    for (const ch of 'abcdefghijk ') engine.pressChar(ch);
    expect(engine.snapshot().lastEvent?.deltaMs).toBe(3000);
  });

  it('takes time for mistakes and gives no bonus for a word with a mistake', () => {
    const clock = manualClock();
    const engine = new SurvivalEngine(words(['ab']), opts, clock);
    engine.pressChar('a');
    expect(engine.pressChar('x')).toBe('wrong');
    engine.pressChar('b');
    engine.pressChar(' ');
    const snap = engine.snapshot();
    expect(snap.errors).toBe(1);
    expect(snap.cleanWords).toBe(0);
    expect(snap.words).toBe(1);
    expect(snap.remainingMs).toBe(4000);
    expect(snap.streak).toBe(0);
  });

  it('ends when the clock runs out and caps the bank', () => {
    const clock = manualClock();
    const engine = new SurvivalEngine(words(['a']), opts, clock);
    for (let n = 0; n < 10; n++) {
      engine.pressChar('a');
      engine.pressChar(' ');
    }
    expect(engine.snapshot().remainingMs).toBe(8000);
    clock.advance(8000);
    engine.tick();
    const snap = engine.snapshot();
    expect(snap.status).toBe('over');
    expect(snap.elapsedMs).toBe(8000);
    expect(engine.pressChar('a')).toBe('ignored');
  });

  it('shrinks the word bonus over the round', () => {
    const engine = new SurvivalEngine(words(['a']), opts, manualClock());
    expect(engine.bonusAt(0)).toBe(1500);
    expect(engine.bonusAt(5000)).toBe(1000);
    expect(engine.bonusAt(60_000)).toBe(500);
  });

  it('freezes the clock while paused', () => {
    const clock = manualClock();
    const engine = new SurvivalEngine(words(['ab']), opts, clock);
    engine.pressChar('a');
    engine.pause();
    clock.advance(30_000);
    expect(engine.snapshot().remainingMs).toBe(5000);
    engine.resume();
    clock.advance(1000);
    expect(engine.snapshot().remainingMs).toBe(4000);
  });

  it('builds momentum from speed and a clean streak and loses it on a mistake', () => {
    const clock = manualClock();
    const engine = new SurvivalEngine(words(['abcd']), opts, clock);
    for (let n = 0; n < 40; n++) {
      clock.advance(80);
      engine.pressChar(engine.snapshot().target[engine.snapshot().position]!);
    }
    const fast = engine.snapshot().momentum;
    expect(fast).toBeGreaterThan(0.9);
    engine.pressChar('#');
    expect(engine.snapshot().momentum).toBeLessThan(0.4);
  });

  it('frameState matches snapshot status, remainingMs and momentum', () => {
    const clock = manualClock();
    const engine = new SurvivalEngine(words(['abcd']), opts, clock);
    expect(engine.frameState()).toEqual({ status: 'idle', remainingMs: opts.startMs, momentum: 0 });
    for (let n = 0; n < 12; n++) {
      clock.advance(80);
      engine.pressChar(engine.snapshot().target[engine.snapshot().position]!);
    }
    const snap = engine.snapshot();
    expect(engine.frameState()).toEqual({
      status: snap.status,
      remainingMs: snap.remainingMs,
      momentum: snap.momentum,
    });
    clock.advance(opts.maxBankMs + 1000);
    expect(engine.frameState().status).toBe('over');
  });
});
