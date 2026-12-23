// lessons.ts — helpers to navigate a generated curriculum and label its parts.
import type { CourseKind, Curriculum, CurriculumCourse, CurriculumLesson } from '@rafale/core';
import { colon, msg } from '../i18n/i18n';
import type { Translator } from '../i18n/i18n';

export interface LessonRef {
  courseId: CourseKind;
  lessonId: number;
}

export const COURSE_TITLES: Readonly<Record<CourseKind, string>> = {
  home: msg('Home row'),
  top: msg('Top row'),
  bottom: msg('Bottom row'),
  capitals: msg('Capital letters'),
  accents: msg('Accented letters'),
  punctuation: msg('Punctuation'),
  numbers: msg('Numbers'),
  words: msg('Words and sentences'),
};

export function findCourse(curriculum: Curriculum, courseId: string): CurriculumCourse | undefined {
  return curriculum.courses.find((c) => c.id === courseId);
}

export function findLesson(course: CurriculumCourse | undefined, lessonId: number | null): CurriculumLesson | undefined {
  if (course === undefined) return undefined;
  return course.lessons.find((l) => l.id === lessonId);
}

/** Resolves a saved selection, falling back to the first lesson of the first course. */
export function resolveLessonRef(curriculum: Curriculum, courseId: string, lessonId: number | null): LessonRef | null {
  const course = findCourse(curriculum, courseId) ?? curriculum.courses[0];
  if (course === undefined) return null;
  const lesson = findLesson(course, lessonId) ?? course.lessons[0];
  if (lesson === undefined) return null;
  return { courseId: course.id, lessonId: lesson.id };
}

/** The lesson after `ref`, continuing into the next course; null after the very last lesson. */
export function nextLessonRef(curriculum: Curriculum, ref: LessonRef): LessonRef | null {
  const courseIndex = curriculum.courses.findIndex((c) => c.id === ref.courseId);
  if (courseIndex < 0) return null;
  const course = curriculum.courses[courseIndex]!;
  const lessonIndex = course.lessons.findIndex((l) => l.id === ref.lessonId);
  if (lessonIndex >= 0 && lessonIndex + 1 < course.lessons.length) {
    return { courseId: course.id, lessonId: course.lessons[lessonIndex + 1]!.id };
  }
  const nextCourse = curriculum.courses[courseIndex + 1];
  const first = nextCourse?.lessons[0];
  return nextCourse !== undefined && first !== undefined ? { courseId: nextCourse.id, lessonId: first.id } : null;
}

export function courseLabel(course: CurriculumCourse, index: number, t: Translator): string {
  return `${index + 1}. ${t(COURSE_TITLES[course.id])}`;
}

/** "3 · New keys: s l", "7 · Review", "8 · Words" */
export function lessonLabel(lesson: CurriculumLesson, t: Translator): string {
  switch (lesson.kind) {
    case 'keys':
      return `${lesson.id} · ${t('New keys')}${colon(t)}${lesson.newKeys.join(' ')}`;
    case 'review':
      return `${lesson.id} · ${t('Review')}`;
    case 'words':
      return `${lesson.id} · ${t('Words')}`;
    case 'sentences':
      return `${lesson.id} · ${t('Sentences')}`;
  }
}
