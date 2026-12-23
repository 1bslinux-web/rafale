// curriculum/text.ts — builds drill, word and sentence texts from a set of characters.
import { pick } from './rng';
import type { Rng } from './rng';

/** Joins tokens with spaces until the text reaches about `length` characters. */
export function fillToLength(next: () => string, length: number): string {
  const parts: string[] = [];
  let size = 0;
  while (size < length) {
    const token = next();
    if (token === '') break;
    parts.push(token);
    size += token.length + 1;
  }
  return parts.join(' ');
}

/** Opening drill for new keys: repeated and alternating patterns ("fff jjj fjf jfj"). */
export function introPatterns(keys: readonly string[]): string[] {
  const out: string[] = [];
  for (const k of keys) out.push(k.repeat(3));
  if (keys.length >= 2) {
    const [a, b] = keys as [string, string];
    out.push(`${a}${b}${a}`, `${b}${a}${b}`, `${a}${a}${b}`, `${b}${b}${a}`, `${a}${b}`, `${b}${a}`);
  } else if (keys.length === 1) {
    const k = keys[0]!;
    out.push(`${k}${k}`, k, `${k}${k}${k}${k}`);
  }
  return out;
}

/**
 * Random letter groups of 2–5 characters. About half of the characters come from `focus`
 * (the new keys), the rest from `pool`.
 */
export function letterGroup(rng: Rng, focus: readonly string[], pool: readonly string[]): string {
  if (focus.length === 0 && pool.length === 0) return '';
  const len = 2 + Math.floor(rng() * 4);
  let out = '';
  for (let i = 0; i < len; i++) {
    const source = focus.length > 0 && (pool.length === 0 || rng() < 0.5) ? focus : pool;
    let ch = pick(rng, source);
    // Avoid triple repeats, which read as noise (doubles are fine).
    if (out.length >= 2 && out[out.length - 1] === ch && out[out.length - 2] === ch) {
      const alt = pool.filter((c) => c !== ch);
      ch = alt.length > 0 ? pick(rng, alt) : pick(rng, source);
    }
    out += ch;
  }
  return out;
}

/** Words of `words` written only with `allowed` characters, in list order. */
export function wordsUsing(words: readonly string[], allowed: ReadonlySet<string>, minLength = 2): string[] {
  const out: string[] = [];
  for (const w of words) {
    if (w.length < minLength) continue;
    let ok = true;
    for (const ch of w) {
      if (!allowed.has(ch)) {
        ok = false;
        break;
      }
    }
    if (ok) out.push(w);
  }
  return out;
}

/** Picks words, never the same word twice in a row; frequent words come up more often. */
export function wordPicker(rng: Rng, words: readonly string[]): () => string {
  let last = '';
  return () => {
    if (words.length === 0) return '';
    for (let tries = 0; tries < 4; tries++) {
      // Squaring the uniform draw biases the pick toward the head of the (frequency-sorted) list.
      const r = rng();
      const w = words[Math.floor(r * r * words.length)]!;
      if (w !== last || words.length === 1) {
        last = w;
        return w;
      }
    }
    const idx = words.indexOf(last);
    const fallback = words[(idx + 1) % words.length]!;
    last = fallback;
    return fallback;
  };
}

export function capitalize(word: string, upper: ReadonlyMap<string, string>): string {
  const first = word[0];
  if (first === undefined) return word;
  return (upper.get(first) ?? first) + word.slice(1);
}

/** A sentence of 3–7 words: capitalized first word, final period. */
export function sentence(
  rng: Rng,
  nextWord: () => string,
  upper: ReadonlyMap<string, string>,
  ending: string,
  comma: string | null,
): string {
  const count = 3 + Math.floor(rng() * 5);
  const words: string[] = [];
  for (let i = 0; i < count; i++) words.push(nextWord());
  // Prefer an opening word whose first letter has a capital on this layout and differs from words[1].
  for (let tries = 0; tries < 6 && (!upper.has(words[0]![0] ?? '') || words[0] === words[1]); tries++) {
    words[0] = nextWord();
  }
  if (comma !== null && count >= 5 && rng() < 0.5) {
    const at = 1 + Math.floor(rng() * (count - 3));
    words[at] = `${words[at]}${comma}`;
  }
  words[0] = capitalize(words[0]!, upper);
  return `${words.join(' ')}${ending}`;
}
