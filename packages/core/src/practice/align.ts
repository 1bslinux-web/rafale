// align.ts — keeps a prose test in step with the words: Space after a missing letter moves on to
// the next word, and extra letters wait at the space, so one slip never spoils the rest.

/** Stands in the typed text for a letter that was jumped over. */
export const SKIPPED_CHAR = '\u0000';

export type ProseMove =
  /** The key takes the next position, right or wrong. */
  | { kind: 'type' }
  /** The caret stays at the space (or at the start of the word). */
  | { kind: 'wait' }
  /** The rest of the word is skipped; `separator` is the position the key belongs to. */
  | { kind: 'jump'; separator: number };

const isSeparator = (ch: string | undefined): boolean => ch === ' ' || ch === '\n';

export function alignProse(target: string, at: number, ch: string): ProseMove {
  const expected = target[at];
  if (expected === undefined || expected === ch) return { kind: 'type' };
  if (isSeparator(expected)) return { kind: 'wait' };
  if (!isSeparator(ch)) return { kind: 'type' };
  // A second Space must not skip a word that has not been started.
  if (at === 0 || isSeparator(target[at - 1])) return { kind: 'wait' };
  let separator = at;
  while (separator < target.length && !isSeparator(target[separator])) separator++;
  if (separator === target.length) return ch === ' ' ? { kind: 'jump', separator } : { kind: 'type' };
  return target[separator] === ch ? { kind: 'jump', separator } : { kind: 'type' };
}

/** Drops the last character, together with the skipped ones right before it. */
export function undoLast(typed: string): string {
  let end = typed.length - 1;
  while (end > 0 && typed[end - 1] === SKIPPED_CHAR) end--;
  return typed.slice(0, Math.max(0, end));
}
