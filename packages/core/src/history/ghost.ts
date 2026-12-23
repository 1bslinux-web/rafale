// ghost.ts — the "ghost" of a past run: when each position of the text was first reached.
// Replaying it next to a new attempt shows whether the typist is ahead of or behind their best.
import type { Keystroke } from '../lesson/types';

export interface GhostRun {
  /** marks[p] = milliseconds from the first key at which position p + 1 was first reached. */
  marks: readonly number[];
  wpm: number;
  accuracy: number;
  /** Epoch milliseconds. */
  recordedAt: number;
}

/** Positions reached over time, from a keystroke log. Backspaces never move a mark back. */
export function ghostMarks(keystrokes: readonly Keystroke[]): number[] {
  const marks: number[] = [];
  for (const k of keystrokes) {
    while (marks.length < k.to) marks.push(k.t);
  }
  return marks;
}

/** How many positions the ghost has reached after `elapsedMs` (binary search). */
export function ghostPosition(marks: readonly number[], elapsedMs: number): number {
  let lo = 0;
  let hi = marks.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if ((marks[mid] ?? Infinity) <= elapsedMs) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Lead over the ghost in milliseconds at the typist's current position: positive when the
 * typist reached `position` earlier than the ghost did, negative when later. Null when the
 * ghost never got that far or nothing has been typed yet.
 */
export function ghostLeadMs(marks: readonly number[], position: number, elapsedMs: number): number | null {
  if (position <= 0) return null;
  const ghostAt = marks[position - 1];
  if (ghostAt === undefined) return null;
  return Math.round(ghostAt - elapsedMs);
}

/** Compact form for storage: the first mark, then differences between marks. */
export function encodeMarks(marks: readonly number[]): number[] {
  const out: number[] = [];
  let prev = 0;
  for (const m of marks) {
    const v = Math.max(prev, Math.round(m));
    out.push(v - prev);
    prev = v;
  }
  return out;
}

export function decodeMarks(deltas: readonly number[]): number[] {
  const out: number[] = [];
  let acc = 0;
  for (const d of deltas) {
    acc += Number.isFinite(d) && d > 0 ? d : 0;
    out.push(acc);
  }
  return out;
}

/** A ghost worth keeping: at least 90 % accurate, so it shows a clean pace. */
export const GHOST_MIN_ACCURACY = 90;

/** True when `candidate` should replace `current` as the ghost of a track. */
export function isBetterGhost(candidate: { wpm: number; accuracy: number }, current: GhostRun | undefined): boolean {
  if (candidate.accuracy < GHOST_MIN_ACCURACY || !(candidate.wpm > 0)) return false;
  return current === undefined || candidate.wpm > current.wpm;
}
