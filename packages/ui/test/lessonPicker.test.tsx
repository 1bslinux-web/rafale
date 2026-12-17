import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Curriculum, CurriculumLesson } from '@rafale/core';
import { LessonPicker } from '../src/components/LessonPicker';
import { identityTranslator, translatorFor } from '../src/i18n/i18n';
import { courseLabel, lessonLabel, nextLessonRef, resolveLessonRef } from '../src/utils/lessons';

const goals = { accuracy: 92, wpm: 10 };

function lesson(id: number, kind: CurriculumLesson['kind'], newKeys: string[] = []): CurriculumLesson {
  return { id, kind, newKeys, text: `text of lesson ${id}` };
}

const curriculum: Curriculum = {
  layoutId: 'en-US',
  courses: [
    { id: 'home', goals, lessons: [lesson(1, 'keys', ['f', 'j']), lesson(2, 'keys', ['d', 'k']), lesson(3, 'review')] },
    { id: 'top', goals, lessons: [lesson(4, 'keys', ['r', 'u']), lesson(5, 'words')] },
    { id: 'words', goals, lessons: [lesson(6, 'sentences')] },
  ],
};

describe('lesson helpers', () => {
  it('labels courses and lessons', () => {
    expect(courseLabel(curriculum.courses[0]!, 0, identityTranslator)).toBe('1. Home row');
    expect(courseLabel(curriculum.courses[1]!, 1, translatorFor('fr'))).toBe('2. Rangée du haut');
    expect(lessonLabel(lesson(1, 'keys', ['f', 'j']), identityTranslator)).toBe('1 · New keys: f j');
    expect(lessonLabel(lesson(3, 'review'), translatorFor('tr'))).toBe('3 · Tekrar');
    expect(lessonLabel(lesson(2, 'keys', ['d', 'k']), translatorFor('fr'))).toBe('2 · Nouvelles touches\u00A0: d k');
    expect(lessonLabel(lesson(6, 'sentences'), identityTranslator)).toBe('6 · Sentences');
  });

  it('resolves a saved selection and falls back to the first lesson', () => {
    expect(resolveLessonRef(curriculum, 'top', 5)).toEqual({ courseId: 'top', lessonId: 5 });
    expect(resolveLessonRef(curriculum, 'top', 99)).toEqual({ courseId: 'top', lessonId: 4 });
    expect(resolveLessonRef(curriculum, 'missing', 5)).toEqual({ courseId: 'home', lessonId: 1 });
    expect(resolveLessonRef({ layoutId: 'x', courses: [] }, 'home', 1)).toBeNull();
  });

  it('finds the next lesson across courses and stops after the last one', () => {
    expect(nextLessonRef(curriculum, { courseId: 'home', lessonId: 2 })).toEqual({ courseId: 'home', lessonId: 3 });
    expect(nextLessonRef(curriculum, { courseId: 'home', lessonId: 3 })).toEqual({ courseId: 'top', lessonId: 4 });
    expect(nextLessonRef(curriculum, { courseId: 'words', lessonId: 6 })).toBeNull();
  });
});

describe('LessonPicker', () => {
  it('lists courses with lesson counts and the lessons of the selected course', () => {
    render(<LessonPicker curriculum={curriculum} courseId="home" lessonId={2} onSelect={() => {}} t={identityTranslator} />);
    const courseSelect = screen.getByRole('combobox', { name: 'Course' }) as HTMLSelectElement;
    const lessonSelect = screen.getByRole('combobox', { name: 'Lesson' }) as HTMLSelectElement;
    expect([...courseSelect.options].map((o) => o.textContent)).toEqual([
      '1. Home row (3)',
      '2. Top row (2)',
      '3. Words and sentences (1)',
    ]);
    expect([...lessonSelect.options].map((o) => o.textContent)).toEqual([
      '1 · New keys: f j',
      '2 · New keys: d k',
      '3 · Review',
    ]);
    expect(lessonSelect.value).toBe('2');
    expect(lessonSelect.options[0]!.title).toBe('text of lesson 1');
  });

  it('selecting a course selects its first lesson; selecting a lesson keeps the course', () => {
    const onSelect = vi.fn();
    render(<LessonPicker curriculum={curriculum} courseId="home" lessonId={1} onSelect={onSelect} t={identityTranslator} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Course' }), { target: { value: 'top' } });
    expect(onSelect).toHaveBeenLastCalledWith({ courseId: 'top', lessonId: 4 });
    fireEvent.change(screen.getByRole('combobox', { name: 'Lesson' }), { target: { value: '3' } });
    expect(onSelect).toHaveBeenLastCalledWith({ courseId: 'home', lessonId: 3 });
  });
});
