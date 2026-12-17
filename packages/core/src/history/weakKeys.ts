// weakKeys.ts — turns the long-term per-key statistics into practice targets: the weakest
// characters of a layout, and a short drill text built from words that use them.
import { keyAccuracy, keyAverageMs } from './analysis';
import type { KeyStat } from './analysis';

/** A character is weak from this miss rate (misses per press) on… */
const WEAK_MISS_RATE = 0.05;
/** …or when it takes this many times longer than the average key. */
const WEAK_SLOWNESS = 1.2;
/** Characters slower or more often missed than this score count as weak. */
const MAX_WEAK = 1000;

export interface WeakCharactersOptions {
  /** How many characters to return (default 5). */
  keyCount?: number;
  /** Presses (hits + misses) needed before a character is considered (default 5). */
  minPresses?: number;
}

/**
 * Picks the weakest characters from the per-key statistics of one layout, weakest first.
 * Shifted and unshifted statistics of the same letter are merged, whitespace is ignored, and
 * keys that are neither slow nor missed are left out (an empty list means nothing stands out).
 */
export function weakCharacters(
  stats: Readonly<Record<string, KeyStat>>,
  options: WeakCharactersOptions = {},
): string[] {
  const keyCount = Math.min(MAX_WEAK, options.keyCount ?? 5);
  const minPresses = options.minPresses ?? 5;

  const merged = new Map<string, KeyStat>();
  for (const [raw, stat] of Object.entries(stats)) {
    const ch = raw.toLowerCase();
    if (ch.length !== 1 || /\s/.test(ch)) continue;
    const current = merged.get(ch);
    merged.set(
      ch,
      current === undefined
        ? stat
        : {
            hits: current.hits + stat.hits,
            samples: current.samples + stat.samples,
            totalMs: current.totalMs + stat.totalMs,
            misses: current.misses + stat.misses,
          },
    );
  }

  const eligible = [...merged.entries()].filter(([, stat]) => stat.hits + stat.misses >= minPresses);
  if (eligible.length === 0) return [];

  let totalMs = 0;
  let samples = 0;
  for (const [, stat] of eligible) {
    totalMs += stat.totalMs;
    samples += stat.samples;
  }
  const baseline = samples > 0 ? totalMs / samples : 0;

  const scored: { ch: string; score: number }[] = [];
  for (const [ch, stat] of eligible) {
    const misses = 1 - keyAccuracy(stat) / 100;
    const avg = stat.samples > 0 ? keyAverageMs(stat) : baseline;
    const slowness = baseline > 0 ? avg / baseline : 1;
    if (misses < WEAK_MISS_RATE && slowness < WEAK_SLOWNESS) continue;
    scored.push({ ch, score: slowness + 2 * misses });
  }
  scored.sort((a, b) => b.score - a.score || (a.ch < b.ch ? -1 : a.ch > b.ch ? 1 : 0));
  return scored.slice(0, Math.max(0, keyCount)).map((entry) => entry.ch);
}

export interface WeakKeysDrillOptions {
  /** Approximate length of the drill in characters (default 120). */
  length?: number;
  /** Random source for word choices; tests inject a fixed one. */
  random?: () => number;
}

/**
 * Builds a short practice text from the words of a language that use the weak characters.
 * Every weak character gets one word first (weakest first), then the text is filled with
 * further matching words until it reaches the requested length, never repeating a word twice
 * in a row. Matching ignores case. Returns '' when no word uses any of the characters.
 */
export function buildWeakKeysDrill(
  words: readonly string[],
  weakChars: readonly string[],
  options: WeakKeysDrillOptions = {},
): string {
  const target = Math.max(10, options.length ?? 120);
  const rng = options.random ?? Math.random;

  const weak: string[] = [];
  for (const raw of weakChars) {
    const ch = raw.toLowerCase();
    if (ch.length === 1 && !/\s/.test(ch) && !weak.includes(ch)) weak.push(ch);
  }
  if (weak.length === 0) return '';

  const pool: string[] = [];
  const seen = new Set<string>();
  for (const raw of words) {
    const word = raw.trim();
    if (word.length < 2 || /\s/.test(word)) continue;
    const key = word.toLowerCase();
    if (seen.has(key) || !weak.some((ch) => key.includes(ch))) continue;
    seen.add(key);
    pool.push(word);
  }
  if (pool.length === 0) return '';

  const pick = (items: readonly string[]): string => items[Math.min(items.length - 1, Math.floor(rng() * items.length))]!;
  const picked: string[] = [];

  // Cover every weak character with a word that contains it (weakest character first).
  for (const ch of weak) {
    const last = picked.length > 0 ? picked[picked.length - 1]!.toLowerCase() : null;
    const matches = pool.filter((word) => word.toLowerCase() !== last && word.toLowerCase().includes(ch));
    if (matches.length > 0) {
      picked.push(pick(matches));
      continue;
    }
    const contains = pool.find((word) => word.toLowerCase().includes(ch));
    if (contains !== undefined && picked[picked.length - 1] !== contains) picked.push(contains);
  }

  // Fill to the requested length, keeping the same word from appearing twice in a row.
  let total = picked.length === 0 ? 0 : picked.join(' ').length;
  let guard = 0;
  while (total < target && guard < 1000) {
    guard++;
    const last = picked.length > 0 ? picked[picked.length - 1]!.toLowerCase() : null;
    const choices = pool.filter((word) => word.toLowerCase() !== last);
    const word = pick(choices.length > 0 ? choices : pool);
    total += (picked.length > 0 ? 1 : 0) + word.length;
    picked.push(word);
  }
  return picked.join(' ');
}
