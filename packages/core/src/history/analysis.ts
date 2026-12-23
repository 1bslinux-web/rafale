// analysis.ts — where did the typist slow down or miss? Works on a keystroke log, so the same
// analysis serves lessons, Flow tests and the long-term per-key statistics.
import type { Keystroke } from '../lesson/types';

/** Gaps longer than this are breaks (reading, thinking), not key timings. */
export const MAX_KEY_GAP_MS = 2500;

export interface CharTiming {
  char: string;
  /** Correct presses. */
  hits: number;
  /** Correct presses with a usable time (not the first key, not after a break). */
  samples: number;
  /** Average time from the previous key, in milliseconds (0 without samples). */
  avgMs: number;
  /** Wrong presses while this character was expected. */
  misses: number;
}

export interface StumbleReport {
  /** Average time between keys over all timed correct presses. */
  avgMs: number;
  /** Characters that took clearly longer than average, slowest first. */
  slowest: CharTiming[];
  /** Characters that were missed, most missed first. */
  missed: CharTiming[];
  /** Every expected character, for long-term statistics. */
  perChar: Record<string, CharTiming>;
  /** Consecutive non-whitespace character pairs (bigrams), for long-term statistics. */
  perBigram?: Record<string, CharTiming>;
}

export const MAX_BIGRAM_STATS = 120;

export interface AnalyzeOptions {
  /** How many entries to keep in `slowest` and `missed` (default 5). */
  top?: number;
  /** A character is "slow" when its average is at least this many times the overall average. */
  slowFactor?: number;
}

interface Acc {
  total: number;
  hits: number;
  samples: number;
  misses: number;
}

const isPrintableNonSpace = (ch: string): boolean => ch.length === 1 && !/\s/.test(ch);

export function analyzeKeystrokes(keystrokes: readonly Keystroke[], options: AnalyzeOptions = {}): StumbleReport {
  const top = options.top ?? 5;
  const slowFactor = options.slowFactor ?? 1.35;
  const acc = new Map<string, Acc>();
  const bigramAcc = new Map<string, Acc>();
  const get = (map: Map<string, Acc>, key: string): Acc => {
    let a = map.get(key);
    if (a === undefined) {
      a = { total: 0, hits: 0, samples: 0, misses: 0 };
      map.set(key, a);
    }
    return a;
  };

  let sum = 0;
  let count = 0;
  let prevExpected: string | null = null;
  for (let n = 0; n < keystrokes.length; n++) {
    const k = keystrokes[n]!;
    if (k.typed === '\b' || k.expected === '') {
      prevExpected = null;
      continue;
    }
    const a = get(acc, k.expected);
    const gap = n > 0 ? k.t - keystrokes[n - 1]!.t : 0;
    const hasPair = prevExpected !== null && isPrintableNonSpace(k.expected);
    if (!k.ok) {
      a.misses++;
      if (hasPair) get(bigramAcc, prevExpected! + k.expected).misses++;
      continue;
    }
    a.hits++;
    if (hasPair) {
      const b = get(bigramAcc, prevExpected! + k.expected);
      b.hits++;
      if (gap > 0 && gap <= MAX_KEY_GAP_MS) {
        b.total += gap;
        b.samples++;
      }
    }
    if (n > 0 && gap > 0 && gap <= MAX_KEY_GAP_MS) {
      a.total += gap;
      a.samples++;
      sum += gap;
      count++;
    }
    prevExpected = isPrintableNonSpace(k.expected) ? k.expected : null;
  }

  const perChar: Record<string, CharTiming> = {};
  for (const [char, a] of acc) {
    perChar[char] = { char, hits: a.hits, samples: a.samples, avgMs: a.samples > 0 ? a.total / a.samples : 0, misses: a.misses };
  }
  const perBigram: Record<string, CharTiming> = {};
  for (const [pair, a] of bigramAcc) {
    perBigram[pair] = { char: pair, hits: a.hits, samples: a.samples, avgMs: a.samples > 0 ? a.total / a.samples : 0, misses: a.misses };
  }
  const avgMs = count > 0 ? sum / count : 0;
  const all = Object.values(perChar);
  const slowest = all
    .filter((c) => c.samples > 0 && avgMs > 0 && c.avgMs >= avgMs * slowFactor)
    .sort((a, b) => b.avgMs - a.avgMs)
    .slice(0, top);
  const missed = all
    .filter((c) => c.misses > 0)
    .sort((a, b) => b.misses - a.misses || b.avgMs - a.avgMs)
    .slice(0, top);
  return {
    avgMs,
    slowest,
    missed,
    perChar,
    ...(bigramAcc.size > 0 ? { perBigram } : {}),
  };
}

/** Running per-key statistics kept across sessions. */
export interface KeyStat {
  /** Correct presses. */
  hits: number;
  /** Timed correct presses. */
  samples: number;
  /** Sum of their times, in milliseconds. */
  totalMs: number;
  misses: number;
}

export function mergeKeyStats(
  into: Readonly<Record<string, KeyStat>>,
  report: StumbleReport,
): Record<string, KeyStat> {
  const out: Record<string, KeyStat> = { ...into };
  for (const c of Object.values(report.perChar)) {
    const prev = out[c.char] ?? { hits: 0, samples: 0, totalMs: 0, misses: 0 };
    out[c.char] = {
      hits: prev.hits + c.hits,
      samples: prev.samples + c.samples,
      totalMs: prev.totalMs + c.avgMs * c.samples,
      misses: prev.misses + c.misses,
    };
  }
  return out;
}

/** Merges bigram statistics and caps the table to the most informative pairs. */
export function mergeBigramStats(
  into: Readonly<Record<string, KeyStat>>,
  report: StumbleReport,
): Record<string, KeyStat> {
  const out: Record<string, KeyStat> = { ...into };
  const bigrams = report.perBigram;
  if (bigrams === undefined) return out;
  for (const c of Object.values(bigrams)) {
    const prev = out[c.char] ?? { hits: 0, samples: 0, totalMs: 0, misses: 0 };
    out[c.char] = {
      hits: prev.hits + c.hits,
      samples: prev.samples + c.samples,
      totalMs: prev.totalMs + c.avgMs * c.samples,
      misses: prev.misses + c.misses,
    };
  }
  const entries = Object.entries(out);
  if (entries.length <= MAX_BIGRAM_STATS) return out;
  entries.sort((a, b) => (b[1].samples + b[1].misses) - (a[1].samples + a[1].misses));
  const trimmed: Record<string, KeyStat> = {};
  for (const [k, v] of entries.slice(0, MAX_BIGRAM_STATS)) trimmed[k] = v;
  return trimmed;
}

/** Average time of one key in milliseconds (0 without timed presses). */
export function keyAverageMs(stat: KeyStat): number {
  return stat.samples > 0 ? stat.totalMs / stat.samples : 0;
}

/** Accuracy of one key in percent, from its running statistics (100 without data). */
export function keyAccuracy(stat: KeyStat): number {
  const total = stat.hits + stat.misses;
  return total === 0 ? 100 : (stat.hits / total) * 100;
}
