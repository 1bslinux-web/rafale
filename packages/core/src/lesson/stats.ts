// lesson/stats.ts — speed, accuracy and the 0–3 star rating of a finished lesson.
import type { LessonGoals, LessonRating, StarCount } from './types';

/** Below this accuracy a lesson earns no star, whatever the speed. */
export const MIN_ACCURACY_FOR_STAR = 80;

/** Words per minute for `chars` characters typed in `elapsedMs` (one word = 5 characters). */
export function wordsPerMinute(chars: number, elapsedMs: number): number {
  if (elapsedMs <= 0 || chars <= 0) return 0;
  return chars / 5 / (elapsedMs / 60000);
}

/** Keystroke accuracy in percent; 100 when nothing has been typed yet. */
export function accuracyPercent(correct: number, total: number): number {
  if (total <= 0) return 100;
  return Math.min(100, (Math.max(0, correct) / total) * 100);
}

/**
 * Accuracy comes first, as in any touch typing method:
 * - 0 stars: accuracy under 80 %;
 * - 1 star:  lesson finished;
 * - 2 stars: accuracy goal met;
 * - 3 stars: accuracy and speed goals met.
 */
export function rateLesson(result: { wpm: number; accuracy: number }, goals: LessonGoals): LessonRating {
  const accuracyMet = result.accuracy >= goals.accuracy;
  const speedMet = result.wpm >= goals.wpm;
  let stars: StarCount = 0;
  if (result.accuracy >= MIN_ACCURACY_FOR_STAR) {
    stars = 1;
    if (accuracyMet) stars = speedMet ? 3 : 2;
  }
  return { stars, accuracyMet, speedMet };
}
