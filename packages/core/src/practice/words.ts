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
  language?: string;
}

function poolOf(source: PracticeSource, wordSet: PracticeWordSet): readonly string[] {
  if (wordSet === 'common' && source.commonWords && source.commonWords.length > 0) {
    return source.commonWords;
  }
  return source.words;
}

function capitalize(word: string, language?: string): string {
  if (word.length === 0) return word;
  const first = word[0]!;
  let upper: string;
  if (language !== undefined && language.length > 0) {
    try {
      upper = first.toLocaleUpperCase(language);
    } catch {
      upper = first.toUpperCase();
    }
  } else {
    upper = first.toUpperCase();
  }
  return upper + word.slice(1);
}

/** Generates one word; advances the same RNG. */
export function nextWord(
  source: PracticeSource,
  rng: Rng,
  options: WordGenOptions = {},
  lastWord?: string,
): string {
  const pool = poolOf(source, options.wordSet ?? 'common');
  if (pool.length === 0) return 'the';
  let word = pool[Math.floor(rng() * pool.length)] ?? 'the';
  if (lastWord !== undefined && pool.length > 1 && word === lastWord) {
    let idx = pool.indexOf(word);
    for (let attempt = 0; attempt < 4 && word === lastWord; attempt++) {
      idx = Math.floor(rng() * pool.length);
      word = pool[idx] ?? 'the';
    }
    if (word === lastWord) {
      word = pool[(pool.indexOf(word) + 1) % pool.length] ?? word;
    }
  }

  if (options.numbers === true && rng() < 0.15) {
    return String(1 + Math.floor(rng() * 9999));
  }

  if (options.punctuation === true) {
    const lang = options.language ?? source.language;
    if (rng() < 0.12) word = capitalize(word, lang);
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
  let last: string | undefined;
  for (let i = 0; i < count; i++) {
    const word = nextWord(source, rng, options, last);
    out.push(word);
    last = word.replace(/^"|"$/g, '').replace(/[.,!?;:]$/, '').toLowerCase();
  }
  return out;
}

/** Word generator on the same RNG, used to extend the stream in time mode. */
export function createWordGenerator(
  source: PracticeSource,
  rng: Rng,
  options: WordGenOptions = {},
): () => string {
  let last: string | undefined;
  return () => {
    const word = nextWord(source, rng, options, last);
    last = word.replace(/^"|"$/g, '').replace(/[.,!?;:]$/, '').toLowerCase();
    return word;
  };
}
