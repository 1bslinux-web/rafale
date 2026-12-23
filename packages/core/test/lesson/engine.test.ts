import { describe, expect, it } from 'vitest';
import { LessonEngine, rateLesson } from '../../src/index';
import type { Clock, KeyInput } from '../../src/index';

function manualClock(start = 1000): Clock & { advance(ms: number): void } {
  let now = start;
  return { now: () => now, advance: (ms) => (now += ms) };
}

const char = (c: string): KeyInput => (c === ' ' ? { kind: 'space', char: ' ' } : { kind: 'char', char: c });
const back: KeyInput = { kind: 'backspace' };

describe('LessonEngine', () => {
  it('starts idle and starts the clock on the first key', () => {
    const clock = manualClock();
    const engine = new LessonEngine('fj', { clock });
    expect(engine.state).toBe('idle');
    clock.advance(5000);
    expect(engine.elapsedMs()).toBe(0);
    expect(engine.press(char('f'))).toBe('correct');
    expect(engine.state).toBe('active');
    clock.advance(1500);
    expect(engine.elapsedMs()).toBe(1500);
  });

  it('finishes on the last character and freezes the clock', () => {
    const clock = manualClock();
    const engine = new LessonEngine('f j', { clock });
    engine.press(char('f'));
    clock.advance(400);
    engine.press(char(' '));
    clock.advance(600);
    engine.press(char('j'));
    expect(engine.state).toBe('finished');
    expect(engine.expectedChar).toBeNull();
    clock.advance(10_000);
    expect(engine.elapsedMs()).toBe(1000);
    expect(engine.press(char('x'))).toBe('ignored');
    expect(engine.charResults()).toEqual(['correct', 'correct', 'correct']);
  });

  it("'stop' mode waits on a wrong key and marks the character as corrected", () => {
    const engine = new LessonEngine('ab', { errorMode: 'stop', clock: manualClock() });
    expect(engine.press(char('x'))).toBe('wrong');
    expect(engine.position).toBe(0);
    expect(engine.charResults()[0]).toBe('wrong');
    expect(engine.press(char('a'))).toBe('correct');
    expect(engine.charResults()[0]).toBe('corrected');
    expect(engine.position).toBe(1);
  });

  it("'advance' mode records the mistake and moves on", () => {
    const engine = new LessonEngine('ab', { errorMode: 'advance', clock: manualClock() });
    engine.press(char('x'));
    expect(engine.position).toBe(1);
    expect(engine.charResults()).toEqual(['wrong', 'pending']);
  });

  it('Backspace steps back and clears marks; it can be disabled', () => {
    const engine = new LessonEngine('abc', { errorMode: 'advance', clock: manualClock() });
    engine.press(char('a'));
    engine.press(char('x'));
    expect(engine.press(back)).toBe('back');
    expect(engine.position).toBe(1);
    expect(engine.charResults()).toEqual(['correct', 'pending', 'pending']);
    engine.press(char('b'));
    expect(engine.charResults()[1]).toBe('corrected');

    const strict = new LessonEngine('ab', { allowBackspace: false, clock: manualClock() });
    strict.press(char('a'));
    expect(strict.press(back)).toBe('ignored');
    expect(strict.position).toBe(1);
  });

  it("in 'stop' mode Backspace first clears the wrong mark under the cursor", () => {
    const engine = new LessonEngine('ab', { errorMode: 'stop', clock: manualClock() });
    engine.press(char('a'));
    engine.press(char('x'));
    expect(engine.press(back)).toBe('back');
    expect(engine.position).toBe(1);
    expect(engine.charResults()).toEqual(['correct', 'pending']);
  });

  it('pause freezes elapsed time and ignores keys until resumed', () => {
    const clock = manualClock();
    const engine = new LessonEngine('abc', { clock });
    engine.press(char('a'));
    clock.advance(1000);
    engine.pause();
    expect(engine.state).toBe('paused');
    clock.advance(30_000);
    expect(engine.elapsedMs()).toBe(1000);
    expect(engine.press(char('b'))).toBe('ignored');
    engine.resume();
    clock.advance(500);
    expect(engine.elapsedMs()).toBe(1500);
    expect(engine.press(char('b'))).toBe('correct');
  });

  it('computes net speed, raw speed and keystroke accuracy', () => {
    const clock = manualClock();
    const engine = new LessonEngine('aaaaa', { errorMode: 'stop', clock });
    engine.press(char('a'));
    engine.press(char('x')); // one wrong keystroke
    clock.advance(60_000);
    for (let i = 0; i < 4; i++) engine.press(char('a'));
    const stats = engine.stats();
    expect(stats.elapsedMs).toBe(60_000);
    expect(stats.correctChars).toBe(5);
    expect(stats.keystrokes).toBe(6);
    expect(stats.wrongKeystrokes).toBe(1);
    expect(stats.wpm).toBeCloseTo(1); // 5 characters = 1 word in one minute
    expect(stats.rawWpm).toBeCloseTo(1.2);
    expect(stats.accuracy).toBeCloseTo((5 / 6) * 100);
    expect(stats.progress).toBe(100);
  });

  it('an empty text is finished from the start', () => {
    const engine = new LessonEngine('');
    expect(engine.state).toBe('finished');
    expect(engine.stats().progress).toBe(100);
  });

  it('tracks incremental correctChars accurately across wrong and backspace in stop and advance modes', () => {
    const stopEngine = new LessonEngine('abc', { errorMode: 'stop', clock: manualClock() });
    stopEngine.press(char('a'));
    expect(stopEngine.stats().correctChars).toBe(1);
    stopEngine.press(char('x'));
    expect(stopEngine.stats().correctChars).toBe(1);
    stopEngine.press(back); // clears wrong mark without decrementing correctChars
    expect(stopEngine.stats().correctChars).toBe(1);
    stopEngine.press(back); // steps back over 'a'
    expect(stopEngine.stats().correctChars).toBe(0);
    stopEngine.press(char('a')); // corrected
    expect(stopEngine.stats().correctChars).toBe(1);

    const advEngine = new LessonEngine('abc', { errorMode: 'advance', clock: manualClock() });
    advEngine.press(char('a'));
    advEngine.press(char('x'));
    expect(advEngine.stats().correctChars).toBe(1);
    advEngine.press(back); // clears wrong mark on 'b'
    expect(advEngine.stats().correctChars).toBe(1);
    advEngine.press(back); // steps back over 'a'
    expect(advEngine.stats().correctChars).toBe(0);
    advEngine.press(char('a'));
    advEngine.press(char('b'));
    expect(advEngine.stats().correctChars).toBe(2);
  });
});

describe('rateLesson', () => {
  const goals = { wpm: 20, accuracy: 92 };
  it('puts accuracy before speed', () => {
    expect(rateLesson({ wpm: 40, accuracy: 70 }, goals).stars).toBe(0);
    expect(rateLesson({ wpm: 40, accuracy: 85 }, goals).stars).toBe(1);
    expect(rateLesson({ wpm: 12, accuracy: 95 }, goals)).toEqual({ stars: 2, accuracyMet: true, speedMet: false });
    expect(rateLesson({ wpm: 20, accuracy: 92 }, goals)).toEqual({ stars: 3, accuracyMet: true, speedMet: true });
  });
});
