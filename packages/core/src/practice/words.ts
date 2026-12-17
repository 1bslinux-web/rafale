// words.ts — deterministic word stream with optional punctuation and numbers.
import { mulberry32 } from './rng';
import type { Rng } from './rng';
import type { PracticeSource, PracticeWordSet } from './types';

export const PUNCTUATION_MARKS = ['.', ',', ';', ':', '!', '?'] as const;

export interface WordGenOptions {
  wordSet?: PracticeWordSet;
  punctuation?: boolean;
  numbers?: boolean;
  seed?: number;
}

function poolOf(source: PracticeSource, wordSet: PracticeWordSet): readonly string[] {
  if (wordSet === 'common' && source.commonWords && source.commonWords.length > 0) {
    return source.commonWords;
  }
  return source.words;
}

function capitalize(word: string): string {
  return word.length === 0 ? word : word[0]!.toUpperCase() + word.slice(1);
}

/** Generates one word; advances the same RNG. */
export function nextWord(source: PracticeSource, rng: Rng, options: WordGenOptions = {}): string {
  const pool = poolOf(source, options.wordSet ?? 'common');
  if (pool.length === 0) return 'the';
  let word = pool[Math.floor(rng() * pool.length)] ?? 'the';

  if (options.numbers === true && rng() < 0.15) {
    return String(1 + Math.floor(rng() * 9999));
  }

  if (options.punctuation === true) {
    if (rng() < 0.12) word = capitalize(word);
    const r = rng();
    if (r < 0.1) word += ',';
    else if (r < 0.18) word += '.';
    else if (r < 0.21) word += '!';
    else if (r < 0.24) word += '?';
    else if (r < 0.26) word += ';';
    else if (r < 0.28) word += ':';
    if (rng() < 0.04) word = `"${word}"`;
  }
  return word;
}

export interface BuildWordOptions extends WordGenOptions {
  count: number;
  seed: number;
}

/** Generates a fixed number of deterministic words. */
export function buildWordList(source: PracticeSource, options: BuildWordOptions): string[] {
  const rng = mulberry32(options.seed);
  const count = Math.max(0, Math.floor(options.count));
  const out: string[] = [];
  for (let i = 0; i < count; i++) out.push(nextWord(source, rng, options));
  return out;
}

/** Word generator on the same RNG, used to extend the stream in time mode. */
export function createWordGenerator(
  source: PracticeSource,
  rng: Rng,
  options: WordGenOptions = {},
): () => string {
  return () => nextWord(source, rng, options);
}
