import { describe, expect, it } from 'vitest';
import {
  PracticeEngine,
  buildWordList,
  compareChars,
  computeConsistency,
  computeStats,
  mulberry32,
  normalizePracticeConfig,
} from '../../src/index';
import type { Clock, PracticeSource } from '../../src/index';

const source: PracticeSource = {
  words: ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliet'],
  commonWords: ['one', 'two', 'three', 'four', 'five'],
  quotes: [
    { id: 'q1', text: 'To be or not to be.', source: 'Shakespeare' },
    { id: 'q2', text: 'Simplicity is the soul of efficiency.', source: 'Austin Freeman' },
  ],
  code: [
    { id: 'c1', title: 'Sum', text: 'const sum = (a, b) => a + b;\nconsole.log(sum(2, 3));' },
    { id: 'c2', title: 'Loop', text: 'for (let i = 0; i < 3; i += 1) {\n  console.log(i);\n}' },
  ],
};

class FakeClock implements Clock {
  t = 0;
  now() {
    return this.t;
  }
  advance(ms: number) {
    this.t += ms;
  }
}

describe('practice rng + word generation', () => {
  it('mulberry32 is deterministic for the same seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const seqA = [a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
    expect(mulberry32(43)()).not.toBe(seqA[0]);
  });

  it('builds deterministic word lists with the requested count and word set', () => {
    const a = buildWordList(source, { count: 25, seed: 7, wordSet: 'common' });
    const b = buildWordList(source, { count: 25, seed: 7, wordSet: 'common' });
    expect(a).toEqual(b);
    expect(a).toHaveLength(25);
    for (const w of a) expect(['one', 'two', 'three', 'four', 'five']).toContain(w);
    const extended = buildWordList(source, { count: 12, seed: 7, wordSet: 'extended' });
    expect(extended.some((w) => source.words.includes(w))).toBe(true);
  });

  it('applies punctuation and numbers deterministically', () => {
    const plain = buildWordList(source, { count: 80, seed: 11, punctuation: false, numbers: false });
    const decorated = buildWordList(source, { count: 80, seed: 11, punctuation: true, numbers: true });
    expect(decorated.some((w) => /[.,!?;:"]/.test(w))).toBe(true);
    expect(decorated.some((w) => /^\d+$/.test(w))).toBe(true);
    expect(plain.every((w) => /^[a-z]+$/.test(w))).toBe(true);
    expect(buildWordList(source, { count: 80, seed: 11, punctuation: true, numbers: true })).toEqual(decorated);
  });

  it('avoids immediate duplicate words and capitalizes with the language locale', () => {
    const list = buildWordList({ words: ['alpha', 'beta'] }, { count: 30, seed: 7 });
    for (let i = 1; i < list.length; i++) expect(list[i]).not.toBe(list[i - 1]);
    const tr = buildWordList({ language: 'tr', words: ['için'] }, { count: 40, seed: 3, punctuation: true });
    expect(tr.some((w) => w.includes('İ'))).toBe(true);
    expect(tr.some((w) => w.includes('I'))).toBe(false);
  });
});

describe('practice stats', () => {
  it('compareChars marks pending/correct/wrong', () => {
    const result = compareChars('abcde', 'abX');
    expect(result.states).toEqual(['correct', 'correct', 'wrong', 'pending', 'pending']);
    expect(result.correctChars).toBe(2);
    expect(result.wrongChars).toBe(1);
  });

  it('computes WPM, raw WPM, accuracy and consistency', () => {
    // 60 correct characters in 60 s → 60/5 = 12 WPM; 70 keys → raw 14 WPM; accuracy 60/70.
    const stats = computeStats({
      targetText: 'a'.repeat(100),
      typed: 'a'.repeat(60) + 'x'.repeat(10),
      elapsedMs: 60000,
      correctKeystrokes: 60,
      totalKeystrokes: 70,
      secondSamples: Array.from({ length: 60 }, () => 1),
    });
    expect(stats.wpm).toBeCloseTo(12, 5);
    expect(stats.rawWpm).toBeCloseTo(14, 5);
    expect(stats.accuracy).toBeCloseTo((60 / 70) * 100, 5);
    expect(stats.consistency).toBeCloseTo(100, 5);
  });

  it('consistency reflects variation between seconds', () => {
    expect(computeConsistency([])).toBe(0);
    expect(computeConsistency([2, 2, 2])).toBeCloseTo(100, 5);
    const varied = computeConsistency([1, 3]);
    // wpms [12, 36], mean 24, std 12 → 1 - 0.5 = 50
    expect(varied).toBeCloseTo(50, 5);
  });
});

describe('PracticeEngine — words/quote/code', () => {
  it('normalizes config with safe defaults', () => {
    const cfg = normalizePracticeConfig({ mode: 'words', wordCount: 0, durationSec: -5, seed: 5 });
    expect(cfg.mode).toBe('words');
    expect(cfg.durationSec).toBe(30);
    expect(cfg.wordCount).toBe(25);
    expect(cfg.wordSet).toBe('common');
    expect(cfg.seed).toBe(5);
  });

  it('words mode ends when the target length is typed and tracks errors/backspace', () => {
    const clock = new FakeClock();
    const engine = new PracticeEngine(
      source,
      { mode: 'words', wordCount: 5, seed: 3, wordSet: 'common' },
      clock,
    );
    const target = engine.target;
    expect(target.split(' ')).toHaveLength(5);
    expect(engine.currentStatus).toBe('idle');

    clock.advance(500);
    engine.pressChar('x'); // first char wrong, starts timer
    clock.advance(500);
    engine.pressChar(target[0]!);
    expect(engine.typed).toBe(`x${target[0]}`);
    expect(engine.currentStatus).toBe('running');

    engine.backspace();
    engine.backspace();
    expect(engine.typed).toBe('');

    for (const ch of target) {
      clock.advance(100);
      engine.pressChar(ch);
    }
    expect(engine.currentStatus).toBe('finished');
    const snap = engine.snapshot();
    expect(snap.typed).toBe(target);
    expect(snap.stats.correctChars).toBe(target.length);
    expect(snap.stats.wrongChars).toBe(0);
    expect(snap.stats.totalKeystrokes).toBe(target.length + 2);
    expect(snap.stats.correctKeystrokes).toBe(target.length);
    expect(snap.stats.accuracy).toBeLessThan(100);
    expect(snap.stats.wpm).toBeGreaterThan(0);
    // no input is accepted once finished
    engine.pressChar('z');
    expect(engine.typed).toBe(target);
  });

  it('quote mode picks the requested quote and supports newlines in code mode', () => {
    const clock = new FakeClock();
    const quoteEngine = new PracticeEngine(
      source,
      { mode: 'quote', quoteId: 'q2', seed: 1 },
      clock,
    );
    expect(quoteEngine.target).toBe('Simplicity is the soul of efficiency.');
    expect(quoteEngine.snapshot().quote?.source).toBe('Austin Freeman');

    const codeEngine = new PracticeEngine(source, { mode: 'code', codeId: 'c1', seed: 1 }, clock);
    expect(codeEngine.target).toContain('\n');
    clock.advance(10);
    codeEngine.pressChar('x');
    for (const ch of codeEngine.target) {
      clock.advance(10);
      codeEngine.pressChar(ch);
    }
    expect(codeEngine.currentStatus).toBe('finished');
    expect(codeEngine.snapshot().code?.title).toBe('Sum');
  });

  it('quote/code fall back to words when no source data exists', () => {
    const empty: PracticeSource = { words: ['a', 'bb', 'ccc'] };
    const quote = new PracticeEngine(empty, { mode: 'quote', seed: 2, wordCount: 4 });
    expect(quote.target.split(' ')).toHaveLength(4);
    const code = new PracticeEngine(empty, { mode: 'code', seed: 2, wordCount: 3 });
    expect(code.target.split(' ')).toHaveLength(3);
  });

  it('reset(seed) regenerates a deterministic test', () => {
    const engine = new PracticeEngine(source, { mode: 'words', wordCount: 8, seed: 17 }, new FakeClock());
    const first = engine.target;
    engine.reset(17);
    expect(engine.target).toBe(first);
    engine.reset(99);
    const other = engine.target;
    engine.reset(99);
    expect(engine.target).toBe(other);
  });
});

describe('PracticeEngine — time mode', () => {
  it('starts on first key, ends exactly at the configured duration without pausing', () => {
    const clock = new FakeClock();
    const engine = new PracticeEngine(
      source,
      { mode: 'time', durationSec: 15, seed: 21 },
      clock,
    );
    clock.advance(10000); // time before the first key does not count
    engine.pressChar('o');
    clock.advance(14999);
    engine.tick();
    expect(engine.currentStatus).toBe('running');
    clock.advance(1);
    engine.tick();
    expect(engine.currentStatus).toBe('finished');
    const snap = engine.snapshot();
    expect(snap.elapsedMs).toBe(15000);
    expect(snap.remainingMs).toBe(0);
    // A key pressed after time is up does not count
    const typedBefore = snap.typed;
    engine.pressChar('x');
    expect(engine.typed).toBe(typedBefore);
  });

  it('ignores clock time before the first key and extends target as typing progresses', () => {
    const clock = new FakeClock();
    const engine = new PracticeEngine(
      source,
      { mode: 'time', durationSec: 30, seed: 5 },
      clock,
    );
    const initialLen = engine.target.length;
    clock.advance(5000);
    expect(engine.snapshot().elapsedMs).toBe(0);
    expect(engine.snapshot().remainingMs).toBe(30000);

    engine.pressChar(engine.target[0]!);
    clock.advance(1000);
    // Keep typing until near the end of the target: the stream must grow
    while (engine.typed.length < initialLen) {
      const next = engine.target[engine.typed.length]!;
      engine.pressChar(next);
    }
    expect(engine.currentStatus).toBe('running');
    expect(engine.target.length).toBeGreaterThan(initialLen);
    const snap = engine.snapshot();
    expect(snap.elapsedMs).toBe(1000);
    expect(snap.remainingMs).toBe(29000);
  });

  it('records per-second raw samples and pauses are not deducted', () => {
    const clock = new FakeClock();
    const engine = new PracticeEngine(source, { mode: 'time', durationSec: 15, seed: 8 }, clock);
    engine.pressChar(engine.target[0]!);
    clock.advance(1000);
    engine.pressChar(engine.target[1]!);
    engine.pressChar(engine.target[2]!);
    clock.advance(1000);
    engine.pressChar(engine.target[3]!);
    clock.advance(1);
    const snap = engine.snapshot();
    expect(snap.samples).toEqual([1, 2]); // the third second has only just begun
    expect(snap.elapsedMs).toBe(2001);
  });

  it('an unfinished last second does not lower the consistency', () => {
    const clock = new FakeClock();
    const engine = new PracticeEngine(source, { mode: 'words', wordCount: 10, seed: 3 }, clock);
    for (let i = 0; i < 16; i++) {
      engine.pressChar(engine.target[i]!);
      clock.advance(200);
    }
    engine.finish();
    const snap = engine.snapshot();
    expect(snap.elapsedMs).toBe(3200);
    expect(snap.samples).toEqual([5, 5, 5]);
    expect(snap.stats.consistency).toBeCloseTo(100, 5);
  });

  it('manual finish ends the test and freezes elapsed time', () => {
    const clock = new FakeClock();
    const engine = new PracticeEngine(source, { mode: 'words', wordCount: 10, seed: 2 }, clock);
    engine.pressChar(engine.target[0]!);
    clock.advance(1200);
    engine.finish();
    const snap = engine.snapshot();
    expect(snap.status).toBe('finished');
    expect(snap.elapsedMs).toBe(1200);
    clock.advance(5000);
    expect(engine.snapshot().elapsedMs).toBe(1200);
  });
});

describe('practice pause / resume (focus lost)', () => {
  it('time mode: paused time does not count; typing resumes automatically', () => {
    const clock = new FakeClock();
    const engine = new PracticeEngine(source, { mode: 'time', durationSec: 15, seed: 2 }, clock);
    engine.pause(); // no effect while idle
    expect(engine.isPaused).toBe(false);
    engine.pressChar(engine.target[0]!);
    clock.advance(2000);
    engine.pause();
    expect(engine.isPaused).toBe(true);
    expect(engine.snapshot().paused).toBe(true);
    clock.advance(60_000); // time does not run out
    engine.tick();
    expect(engine.currentStatus).toBe('running');
    expect(engine.snapshot().elapsedMs).toBe(2000);
    expect(engine.snapshot().remainingMs).toBe(13_000);
    engine.resume();
    expect(engine.snapshot().paused).toBe(false);
    clock.advance(1000);
    expect(engine.snapshot().elapsedMs).toBe(3000);
    // a keystroke clears the pause
    engine.pause();
    clock.advance(5000);
    engine.pressChar(engine.target[1]!);
    expect(engine.isPaused).toBe(false);
    expect(engine.snapshot().elapsedMs).toBe(3000);
    clock.advance(12_000);
    engine.tick();
    expect(engine.currentStatus).toBe('finished');
    expect(engine.snapshot().elapsedMs).toBe(15_000);
  });

  it('finish while paused uses the pause instant; reset clears the pause', () => {
    const clock = new FakeClock();
    const engine = new PracticeEngine(source, { mode: 'words', wordCount: 5, seed: 3 }, clock);
    engine.pressChar(engine.target[0]!);
    clock.advance(1500);
    engine.pause();
    clock.advance(9000);
    engine.finish();
    expect(engine.currentStatus).toBe('finished');
    expect(engine.snapshot().elapsedMs).toBe(1500);
    engine.reset(4);
    expect(engine.isPaused).toBe(false);
    engine.resume(); // no-op when not paused
    expect(engine.currentStatus).toBe('idle');
  });
});

describe('custom practice text', () => {
  it('types the given text in custom mode', () => {
    const engine = new PracticeEngine({ words: ['x'] }, { mode: 'custom', customText: 'hi there' }, new FakeClock());
    expect(engine.snapshot().targetText).toBe('hi there');
    for (const ch of 'hi there') engine.pressChar(ch);
    expect(engine.snapshot().status).toBe('finished');
  });

  it('filters code snippets by codeLanguage and falls back when empty', () => {
    const multi: PracticeSource = {
      words: ['a'],
      code: [
        { id: 'js1', title: 'JS', language: 'js', text: 'const x = 1;' },
        { id: 'rs1', title: 'RS', language: 'rs', text: 'let x = 1;' },
      ],
    };
    const rs = new PracticeEngine(multi, { mode: 'code', codeLanguage: 'rs', seed: 1 }, new FakeClock());
    expect(rs.snapshot().code?.id).toBe('rs1');
    const missing = new PracticeEngine(multi, { mode: 'code', codeLanguage: 'zig', seed: 1 }, new FakeClock());
    expect(missing.snapshot().code).toBeDefined();
  });
});
