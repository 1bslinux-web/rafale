// LessonPicker.tsx — course and lesson selectors for the training mode header.
import type { Curriculum } from '@rafale/core';
import type { Translator } from '../i18n/i18n';
import { courseLabel, findCourse, lessonLabel } from '../utils/lessons';
import type { LessonRef } from '../utils/lessons';

export interface LessonPickerProps {
  curriculum: Curriculum;
  courseId: string;
  lessonId: number;
  /** Selecting a course also selects its first lesson. */
  onSelect: (ref: LessonRef) => void;
  t: Translator;
}

export function LessonPicker({ curriculum, courseId, lessonId, onSelect, t }: LessonPickerProps) {
  const course = findCourse(curriculum, courseId) ?? curriculum.courses[0];
  return (
    <div className="rf-picker">
      <label className="rf-field">
        <span>{t('Course')}</span>
        <select
          value={course?.id ?? ''}
          onChange={(e) => {
            const next = findCourse(curriculum, e.target.value);
            const first = next?.lessons[0];
            if (next !== undefined && first !== undefined) onSelect({ courseId: next.id, lessonId: first.id });
          }}
        >
          {curriculum.courses.map((c, i) => (
            <option key={c.id} value={c.id}>
              {courseLabel(c, i, t)} ({c.lessons.length})
            </option>
          ))}
        </select>
      </label>
      <label className="rf-field">
        <span>{t('Lesson')}</span>
        <select
          value={lessonId}
          onChange={(e) => {
            if (course !== undefined) onSelect({ courseId: course.id, lessonId: Number(e.target.value) });
          }}
        >
          {course?.lessons.map((l) => (
            <option key={l.id} value={l.id} title={l.text.slice(0, 80)}>
              {lessonLabel(l, t)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
