import { describe, expect, it } from 'vitest';
import {
  LessonEngine,
  PracticeEngine,
  addSession,
  analyzeKeystrokes,
  decodeMarks,
  emptyHistory,
  encodeMarks,
  ghostLeadMs,
  ghostMarks,
  ghostPosition,
  isBetterGhost,
  keyAccuracy,
  keyAverageMs,
  lessonStars,
  normalizeHistory,
  readGhost,
  summarize,
  todayPracticeMs,
  MAX_GHOSTS,
} from '../../src/index';
import type { Clock, KeyInput, Keystroke, SessionRecord } from '../../src/index';

function manualClock(start = 1000): Clock & { advance(ms: number): void } {
  let now = start;
  return { now: () => now, advance: (ms) => (now += ms) };
}
const char = (c: string): KeyInput => (c === ' ' ? { kind: 'space', char: ' ' } : { kind: 'char', char: c });

function session(over: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: 's1',
    mode: 'flow',
    track: 'flow:en:time:30',
    layoutId: 'en-US',
    startedAt: 1_700_000_000_000,
    durationMs: 30_000,
    wpm: 50,
    accuracy: 96,
    chars: 250,
    errors: 4,
    ...over,
  };
}

describe('keystroke log', () => {
  it('records time, positions and correctness in the lesson engine', () => {
    const clock = manualClock();
    const engine = new LessonEngine('fj', { clock });
    engine.press(char('f'));
    clock.advance(200);
    engine.press(char('k'));
    clock.advance(100);
    engine.press({ kind: 'backspace' });
    clock.advance(300);
    engine.press(char('j'));
    expect(engine.keyLog()).toEqual([
      { t: 0, i: 0, to: 1, expected: 'f', typed: 'f', ok: true },
      { t: 200, i: 1, to: 1, expected: 'j', typed: 'k', ok: false },
      { t: 300, i: 1, to: 1, expected: 'j', typed: '\b', ok: false },
      { t: 600, i: 1, to: 2, expected: 'j', typed: 'j', ok: true },
    ]);
  });

  it('records keystrokes in the practice engine and clears them on reset', () => {
    const clock = manualClock();
    const engine = new PracticeEngine({ words: ['ab'] }, { mode: 'words', wordCount: 2, seed: 1 }, clock);
    engine.pressChar('a');
    clock.advance(150);
    engine.pressChar('x');
    clock.advance(50);
    engine.backspace();
    const log = engine.snapshot().keystrokes;
    expect(log.map((k) => [k.t, k.i, k.to, k.ok])).toEqual([
      [0, 0, 1, true],
      [150, 1, 2, false],
      [200, 2, 1, false],
    ]);
    engine.reset(1);
    expect(engine.snapshot().keystrokes).toEqual([]);
  });
});

describe('ghost', () => {
  const log: Keystroke[] = [
    { t: 0, i: 0, to: 1, expected: 'a', typed: 'a', ok: true },
    { t: 300, i: 1, to: 2, expected: 'b', typed: 'x', ok: false },
    { t: 400, i: 2, to: 1, expected: 'c', typed: '\b', ok: false },
    { t: 700, i: 1, to: 2, expected: 'b', typed: 'b', ok: true },
    { t: 900, i: 2, to: 3, expected: 'c', typed: 'c', ok: true },
  ];

  it('marks the first time each position was reached', () => {
    expect(ghostMarks(log)).toEqual([0, 300, 900]);
  });

  it('finds the ghost position and the lead over it', () => {
    const marks = [100, 300, 900];
    expect(ghostPosition(marks, 0)).toBe(0);
    expect(ghostPosition(marks, 300)).toBe(2);
    expect(ghostPosition(marks, 5000)).toBe(3);
    expect(ghostLeadMs(marks, 2, 250)).toBe(50);
    expect(ghostLeadMs(marks, 3, 1000)).toBe(-100);
    expect(ghostLeadMs(marks, 4, 1000)).toBeNull();
    expect(ghostLeadMs(marks, 0, 10)).toBeNull();
  });

  it('round-trips the compact encoding', () => {
    const marks = [0, 180, 340, 340, 1200];
    expect(decodeMarks(encodeMarks(marks))).toEqual(marks);
  });

  it('keeps only clean, faster runs', () => {
    const current = { marks: [1], wpm: 40, accuracy: 97, recordedAt: 1 };
    expect(isBetterGhost({ wpm: 45, accuracy: 95 }, current)).toBe(true);
    expect(isBetterGhost({ wpm: 45, accuracy: 85 }, current)).toBe(false);
    expect(isBetterGhost({ wpm: 39, accuracy: 99 }, current)).toBe(false);
    expect(isBetterGhost({ wpm: 20, accuracy: 92 }, undefined)).toBe(true);
  });
});

describe('analyzeKeystrokes', () => {
  it('finds slow and missed characters', () => {
    const log: Keystroke[] = [];
    let t = 0;
    const type = (expected: string, gap: number, ok = true) => {
      t += gap;
      log.push({ t, i: 0, to: 0, expected, typed: ok ? expected : '?', ok });
    };
    type('a', 0);
    for (let n = 0; n < 6; n++) type('a', 200);
    type('@', 900);
    type('@', 300, false);
    type('@', 800);
    type('b', 5000); // a break: counted as a hit, not timed
    const report = analyzeKeystrokes(log);
    expect(report.slowest.map((c) => c.char)).toEqual(['@']);
    expect(report.missed).toEqual([{ char: '@', hits: 2, samples: 2, avgMs: 850, misses: 1 }]);
    expect(report.perChar.b).toEqual({ char: 'b', hits: 1, samples: 0, avgMs: 0, misses: 0 });
    expect(report.perChar.a?.hits).toBe(7);
    expect(Math.round(report.avgMs)).toBe(Math.round((6 * 200 + 900 + 800) / 8));
  });

  it('computes running key statistics', () => {
    expect(keyAccuracy({ hits: 9, samples: 8, totalMs: 1600, misses: 1 })).toBe(90);
    expect(keyAverageMs({ hits: 9, samples: 8, totalMs: 1600, misses: 1 })).toBe(200);
    expect(keyAccuracy({ hits: 0, samples: 0, totalMs: 0, misses: 0 })).toBe(100);
  });
});

describe('history records', () => {
  it('adds sessions, tracks the best and merges key statistics', () => {
    const report = analyzeKeystrokes([
      { t: 0, i: 0, to: 1, expected: 'a', typed: 'a', ok: true },
      { t: 200, i: 1, to: 2, expected: 'b', typed: 'b', ok: true },
    ]);
    const first = addSession(emptyHistory(), session(), { report });
    expect(first.isBest).toBe(true);
    expect(first.previousBest).toBeUndefined();
    expect(first.data.keyStats['en-US']?.b).toEqual({ hits: 1, samples: 1, totalMs: 200, misses: 0 });
    const second = addSession(first.data, session({ id: 's2', wpm: 45 }));
    expect(second.isBest).toBe(false);
    expect(second.previousBest?.wpm).toBe(50);
    expect(second.data.sessions).toHaveLength(2);
  });

  it('keeps the highest star count of a lesson', () => {
    const track = 'training:tr-Q:home:3';
    const base = session({ mode: 'training', track, layoutId: 'tr-Q', lesson: { courseId: 'home', lessonId: 3 } });
    let data = addSession(emptyHistory(), { ...base, stars: 3, wpm: 30 }).data;
    data = addSession(data, { ...base, id: 's2', stars: 2, wpm: 40 }).data;
    expect(data.bests[track]?.stars).toBe(3);
    expect(lessonStars(data, 'tr-Q').get('home:3')).toBe(3);
    expect(lessonStars(data, 'en-US').size).toBe(0);
  });

  it('ranks survival and arcade by score', () => {
    const track = 'survival:en';
    let res = addSession(emptyHistory(), session({ mode: 'survival', track, score: 20 }));
    res = addSession(res.data, session({ id: 's2', mode: 'survival', track, score: 18, wpm: 90 }));
    expect(res.isBest).toBe(false);
    expect(res.data.bests[track]?.score).toBe(20);
  });

  it('stores the ghost of a better run and drops the oldest ones', () => {
    const ghost = { marks: [0, 200, 400], wpm: 50, accuracy: 96, recordedAt: 5 };
    let data = addSession(emptyHistory(), session(), { ghost }).data;
    expect(readGhost(data, 'flow:en:time:30')?.marks).toEqual([0, 200, 400]);
    data = addSession(data, session({ id: 's2' }), { ghost: { ...ghost, marks: [0, 900], wpm: 30 } }).data;
    expect(readGhost(data, 'flow:en:time:30')?.wpm).toBe(50);
    for (let n = 0; n < MAX_GHOSTS + 3; n++) {
      data = addSession(data, session({ id: `g${n}`, track: `t${n}` }), { ghost: { ...ghost, recordedAt: 100 + n } }).data;
    }
    expect(Object.keys(data.ghosts)).toHaveLength(MAX_GHOSTS);
    expect(data.ghosts['flow:en:time:30']).toBeUndefined();
  });

  it('summarizes time, best speed and the daily streak', () => {
    const day = 86_400_000;
    const now = Date.UTC(2026, 11, 17, 12);
    let data = emptyHistory();
    for (const [i, offset] of [3, 1, 0].entries()) {
      data = addSession(data, session({ id: `d${i}`, startedAt: now - offset * day, wpm: 40 + i, accuracy: 90 + i })).data;
    }
    const sum = summarize(data, now);
    expect(sum.sessions).toBe(3);
    expect(sum.totalMs).toBe(90_000);
    expect(sum.bestWpm).toBe(42);
    expect(sum.accuracy).toBe(91);
    expect(sum.streakDays).toBe(2);
  });

  it('normalizes stored data and drops broken entries', () => {
    const raw = {
      version: 1,
      sessions: [session(), { id: 'bad' }, session({ id: 'old', startedAt: 1 })],
      keyStats: { 'en-US': { a: { hits: 2, samples: 1, totalMs: 120, misses: -3 }, b: 'x' } },
      bests: { t: { wpm: 10, accuracy: 90, at: 1, stars: 9 } },
      ghosts: { t: { d: [0, 'x', 100], wpm: 10, accuracy: 95, at: 1 }, u: { d: [] } },
    };
    const data = normalizeHistory(raw);
    expect(data.sessions.map((s) => s.id)).toEqual(['old', 's1']);
    expect(data.keyStats['en-US']).toEqual({ a: { hits: 2, samples: 1, totalMs: 120, misses: 0 } });
    expect(data.bests.t).toEqual({ wpm: 10, accuracy: 90, at: 1 });
    expect(data.ghosts.t?.d).toEqual([0, 100]);
    expect(data.ghosts.u).toBeUndefined();
    expect(normalizeHistory('nope')).toEqual(emptyHistory());
    expect(normalizeHistory({ version: 2 })).toEqual(emptyHistory());
  });

  it('tracks per-bigram stats and today practice time', () => {
    const now = Date.UTC(2026, 11, 23, 12);
    const day = 86_400_000;
    const report = analyzeKeystrokes([
      { t: 0, i: 0, to: 1, expected: 't', typed: 't', ok: true },
      { t: 120, i: 1, to: 2, expected: 'h', typed: 'h', ok: true },
      { t: 220, i: 2, to: 3, expected: 'e', typed: 'x', ok: false },
      { t: 380, i: 2, to: 3, expected: 'e', typed: 'e', ok: true },
    ]);
    expect(report.perBigram?.th).toEqual({ char: 'th', hits: 1, samples: 1, avgMs: 120, misses: 0 });
    expect(report.perBigram?.he).toEqual({ char: 'he', hits: 1, samples: 1, avgMs: 160, misses: 1 });
    let data = addSession(emptyHistory(), session({ id: 't1', startedAt: now - 1000, durationMs: 25_000 }), { report }).data;
    data = addSession(data, session({ id: 'y1', startedAt: now - day, durationMs: 60_000 })).data;
    expect(data.bigramStats?.['en-US']?.he).toEqual({ hits: 1, samples: 1, totalMs: 160, misses: 1 });
    expect(normalizeHistory(data).bigramStats?.['en-US']?.th?.hits).toBe(1);
    expect(todayPracticeMs(data, now)).toBe(25_000);
  });
});
