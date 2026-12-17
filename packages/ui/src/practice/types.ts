// types.ts — UI practice data tipleri.
import type { PracticeSource } from '@rafale/core';

export interface PracticeLanguageSource {
  id: string;
  label: string;
  source: PracticeSource;
}

/** Safe fallback when no data is available (short English words). */
export const EMPTY_PRACTICE_SOURCE: PracticeSource = {
  words: ['flow', 'focus', 'speed', 'accuracy', 'practice', 'rhythm', 'steady', 'progress'],
  commonWords: ['flow', 'focus', 'speed', 'accuracy', 'practice', 'rhythm', 'steady', 'progress'],
  quotes: [],
  code: [],
};
