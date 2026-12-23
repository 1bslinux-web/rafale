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
  /** Optional BCP 47 locale for case folding (handles Turkish İ/i and I/ı). */
  locale?: string;
}

function lowerChar(ch: string, locale?: string): string {
  // Turkish dotted capital I always folds to ASCII 'i' rather than 'i\u0307'.
  if (ch === 'İ') return 'i';
  if (locale?.toLowerCase().startsWith('tr') && ch === 'I') return 'ı';
  if (locale !== undefined && locale.length > 0) {
    try {
      return ch.toLocaleLowerCase(locale);
    } catch {
      return ch.toLowerCase();
    }
  }
  return ch.toLowerCase();
}

function lowerText(text: string, locale?: string): string {
  if (locale?.toLowerCase().startsWith('tr')) {
    return text.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
  }
  if (locale !== undefined && locale.length > 0) {
    try {
      return text.toLocaleLowerCase(locale);
    } catch {
      return text.toLowerCase();
    }
  }
  return text.toLowerCase();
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
  const { locale } = options;

  const merged = new Map<string, KeyStat>();
  for (const [raw, stat] of Object.entries(stats)) {
    const ch = lowerChar(raw, locale);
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
  /** Optional BCP 47 locale for case folding (handles Turkish İ/i and I/ı). */
  locale?: string;
}

/**
 * Builds a short practice text from the words of a language that use the weak characters.
 * Every weak character gets one word first (weakest first), then the text is filled with
 * further matching words until it reaches the requested length, never repeating a word twice
 * in a row (when more than one word matches). Matching ignores case. Returns '' when no word
 * uses any of the characters.
 */
export function buildWeakKeysDrill(
  words: readonly string[],
  weakChars: readonly string[],
  options: WeakKeysDrillOptions = {},
): string {
  const target = Math.max(10, options.length ?? 120);
  const rng = options.random ?? Math.random;
  const { locale } = options;

  const weak: string[] = [];
  for (const raw of weakChars) {
    const ch = lowerChar(raw, locale);
    if (ch.length === 1 && !/\s/.test(ch) && !weak.includes(ch)) weak.push(ch);
  }
  if (weak.length === 0) return '';

  const entries: { word: string; lower: string }[] = [];
  const seen = new Set<string>();
  for (const raw of words) {
    const word = raw.trim();
    if (word.length < 2 || /\s/.test(word)) continue;
    const lower = lowerText(word, locale);
    if (seen.has(lower) || !weak.some((ch) => lower.includes(ch))) continue;
    seen.add(lower);
    entries.push({ word, lower });
  }
  if (entries.length === 0) return '';

  const pickEntry = (items: readonly { word: string; lower: string }[]) =>
    items[Math.min(items.length - 1, Math.floor(rng() * items.length))]!;
  const picked: string[] = [];
  let lastLower: string | null = null;
  let lastIndex = -1;

  // Cover every weak character with a word that contains it (weakest character first).
  for (const ch of weak) {
    const matches = entries.filter((e) => e.lower !== lastLower && e.lower.includes(ch));
    if (matches.length > 0) {
      const chosen = pickEntry(matches);
      picked.push(chosen.word);
      lastLower = chosen.lower;
      lastIndex = entries.indexOf(chosen);
      continue;
    }
    const contains = entries.find((e) => e.lower.includes(ch));
    if (contains !== undefined && contains.lower !== lastLower) {
      picked.push(contains.word);
      lastLower = contains.lower;
      lastIndex = entries.indexOf(contains);
    }
  }

  // Fill to the requested length in O(1) per pick, keeping the same word from repeating.
  let total = picked.length === 0 ? 0 : picked.join(' ').length;
  let guard = 0;
  while (total < target && guard < 1000) {
    guard++;
    let idx: number;
    if (entries.length === 1) {
      idx = 0;
    } else if (lastIndex >= 0) {
      idx = Math.min(entries.length - 2, Math.floor(rng() * (entries.length - 1)));
      if (idx >= lastIndex) idx++;
    } else {
      idx = Math.min(entries.length - 1, Math.floor(rng() * entries.length));
    }
    const chosen = entries[idx]!;
    lastIndex = idx;
    lastLower = chosen.lower;
    total += (picked.length > 0 ? 1 : 0) + chosen.word.length;
    picked.push(chosen.word);
  }
  return picked.join(' ');
}

/**
 * Picks the weakest 2-character pairs (bigrams) from per-bigram statistics, weakest first.
 */
export function weakBigrams(
  stats: Readonly<Record<string, KeyStat>>,
  options: WeakCharactersOptions = {},
): string[] {
  const keyCount = Math.min(MAX_WEAK, options.keyCount ?? 5);
  const minPresses = options.minPresses ?? 4;
  const { locale } = options;

  const merged = new Map<string, KeyStat>();
  for (const [raw, stat] of Object.entries(stats)) {
    const pair = lowerText(raw, locale);
    if (pair.length !== 2 || /\s/.test(pair)) continue;
    const current = merged.get(pair);
    merged.set(
      pair,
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

  const scored: { pair: string; score: number }[] = [];
  for (const [pair, stat] of eligible) {
    const misses = 1 - keyAccuracy(stat) / 100;
    const avg = stat.samples > 0 ? keyAverageMs(stat) : baseline;
    const slowness = baseline > 0 ? avg / baseline : 1;
    if (misses < WEAK_MISS_RATE && slowness < WEAK_SLOWNESS) continue;
    scored.push({ pair, score: slowness + 2 * misses });
  }
  scored.sort((a, b) => b.score - a.score || (a.pair < b.pair ? -1 : a.pair > b.pair ? 1 : 0));
  return scored.slice(0, Math.max(0, keyCount)).map((entry) => entry.pair);
}

/**
 * Builds a short drill from words that contain the weak bigrams (weakest pair covered first),
 * avoiding consecutive duplicate words. Returns '' when no word matches.
 */
export function buildWeakBigramsDrill(
  words: readonly string[],
  weakPairs: readonly string[],
  options: WeakKeysDrillOptions = {},
): string {
  const target = Math.max(10, options.length ?? 120);
  const rng = options.random ?? Math.random;
  const { locale } = options;

  const weak: string[] = [];
  for (const raw of weakPairs) {
    const pair = lowerText(raw, locale);
    if (pair.length === 2 && !/\s/.test(pair) && !weak.includes(pair)) weak.push(pair);
  }
  if (weak.length === 0) return '';

  const entries: { word: string; lower: string }[] = [];
  const seen = new Set<string>();
  for (const raw of words) {
    const word = raw.trim();
    if (word.length < 2 || /\s/.test(word)) continue;
    const lower = lowerText(word, locale);
    if (seen.has(lower) || !weak.some((pair) => lower.includes(pair))) continue;
    seen.add(lower);
    entries.push({ word, lower });
  }
  if (entries.length === 0) return '';

  const pickEntry = (items: readonly { word: string; lower: string }[]) =>
    items[Math.min(items.length - 1, Math.floor(rng() * items.length))]!;
  const picked: string[] = [];
  let lastLower: string | null = null;
  let lastIndex = -1;

  for (const pair of weak) {
    const matches = entries.filter((e) => e.lower !== lastLower && e.lower.includes(pair));
    if (matches.length > 0) {
      const chosen = pickEntry(matches);
      picked.push(chosen.word);
      lastLower = chosen.lower;
      lastIndex = entries.indexOf(chosen);
      continue;
    }
    const contains = entries.find((e) => e.lower.includes(pair));
    if (contains !== undefined && contains.lower !== lastLower) {
      picked.push(contains.word);
      lastLower = contains.lower;
      lastIndex = entries.indexOf(contains);
    }
  }

  let total = picked.length === 0 ? 0 : picked.join(' ').length;
  let guard = 0;
  while (total < target && guard < 1000) {
    guard++;
    let idx: number;
    if (entries.length === 1) {
      idx = 0;
    } else if (lastIndex >= 0) {
      idx = Math.min(entries.length - 2, Math.floor(rng() * (entries.length - 1)));
      if (idx >= lastIndex) idx++;
    } else {
      idx = Math.min(entries.length - 1, Math.floor(rng() * entries.length));
    }
    const chosen = entries[idx]!;
    lastIndex = idx;
    lastLower = chosen.lower;
    total += (picked.length > 0 ? 1 : 0) + chosen.word.length;
    picked.push(chosen.word);
  }
  return picked.join(' ');
}
