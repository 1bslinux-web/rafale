// stats.ts — WPM, raw WPM, accuracy, consistency and character states.
import { SKIPPED_CHAR } from './align';
import type { PracticeCharState, PracticeStats } from './types';

export interface ComputeStatsInput {
  targetText: string;
  typed: string;
  elapsedMs: number;
  correctKeystrokes: number;
  totalKeystrokes: number;
  /** Extra letters left at spaces; 0 when omitted. */
  extraChars?: number;
  /** Raw characters per second (zeros included). */
  secondSamples?: readonly number[];
}

export interface CharComparison {
  states: PracticeCharState[];
  correctChars: number;
  wrongChars: number;
}

/** Compares the typed text with the target; untyped characters are `pending`. */
export function compareChars(targetText: string, typed: string): CharComparison {
  const states: PracticeCharState[] = [];
  let correctChars = 0;
  let wrongChars = 0;
  for (let i = 0; i < targetText.length; i++) {
    if (i >= typed.length) {
      states.push('pending');
    } else if (typed[i] === targetText[i]) {
      states.push('correct');
      correctChars++;
    } else {
      states.push('wrong');
      wrongChars++;
    }
  }
  return { states, correctChars, wrongChars };
}

/** Counts correct and wrong characters without allocating a states array. */
export function countChars(targetText: string, typed: string): { correctChars: number; wrongChars: number } {
  const len = Math.min(targetText.length, typed.length);
  let correctChars = 0;
  let wrongChars = 0;
  for (let i = 0; i < len; i++) {
    if (typed[i] === targetText[i]) correctChars++;
    else wrongChars++;
  }
  return { correctChars, wrongChars };
}

/**
 * Consistency from the coefficient of variation of the per-second raw WPM samples:
 * `100 * (1 - std/mean)`, clamped to [0,100]. 0 without samples.
 */
export function computeConsistency(secondSamples: readonly number[]): number {
  if (secondSamples.length === 0) return 0;
  const wpms = secondSamples.map((chars) => Math.max(0, chars) * 12); // chars/s → WPM
  const mean = wpms.reduce((a, b) => a + b, 0) / wpms.length;
  if (mean <= 0) return 0;
  const variance = wpms.reduce((a, b) => a + (b - mean) ** 2, 0) / wpms.length;
  const std = Math.sqrt(variance);
  const value = 100 * (1 - std / mean);
  return Math.min(100, Math.max(0, value));
}

export function computeStats(input: ComputeStatsInput): PracticeStats {
  const elapsedMs = Math.max(0, input.elapsedMs);
  const minutes = elapsedMs / 60000;
  const { correctChars, wrongChars } = countChars(input.targetText, input.typed);
  let typedChars = 0;
  for (const ch of input.typed) if (ch !== SKIPPED_CHAR) typedChars++;
  const wpm = minutes > 0 ? correctChars / 5 / minutes : 0;
  const rawWpm = minutes > 0 ? typedChars / 5 / minutes : 0;
  const total = Math.max(0, input.totalKeystrokes);
  const accuracy = total > 0 ? (Math.max(0, input.correctKeystrokes) / total) * 100 : 100;
  const consistency = computeConsistency(input.secondSamples ?? []);
  return {
    wpm,
    rawWpm,
    accuracy,
    consistency,
    correctChars,
    wrongChars,
    extraChars: Math.max(0, input.extraChars ?? 0),
    typedChars,
    correctKeystrokes: Math.max(0, input.correctKeystrokes),
    totalKeystrokes: total,
    elapsedMs,
  };
}
