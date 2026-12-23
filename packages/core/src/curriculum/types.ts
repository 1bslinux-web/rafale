// curriculum/types.ts — generated courses and lessons.
import type { LessonGoals } from '../lesson/types';

/** Course kinds, in teaching order. The interface translates their titles. */
export type CourseKind = 'home' | 'top' | 'bottom' | 'capitals' | 'accents' | 'punctuation' | 'numbers' | 'words';

/**
 * Lesson kinds:
 * - 'keys':      introduces `newKeys`, mixed with what was learned before;
 * - 'review':    drills every key of the course so far;
 * - 'words':     real words that only use learned keys (pseudo-words when no list is given);
 * - 'sentences': short sentences with capitals and punctuation.
 */
export type LessonKind = 'keys' | 'review' | 'words' | 'sentences';

export interface CurriculumLesson {
  /** 1-based, unique within its course. */
  id: number;
  kind: LessonKind;
  /** Characters introduced by this lesson (empty for review and word lessons). */
  newKeys: string[];
  text: string;
}

export interface CurriculumCourse {
  id: CourseKind;
  goals: LessonGoals;
  lessons: CurriculumLesson[];
}

export interface Curriculum {
  layoutId: string;
  courses: CurriculumCourse[];
}

export interface CurriculumOptions {
  /** Words of the layout's language, most frequent first. */
  words?: readonly string[];
  /** Approximate length of a generated lesson text, in characters. */
  lessonLength?: number;
}
