// LessonPicker.tsx — course and lesson selectors for the training context bar. With a star map
// from the history, each lesson shows its best stars and each course how many lessons are passed.
import type { Curriculum, StarCount } from '@rafale/core';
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
  /** Best stars per lesson, keyed "courseId:lessonId". */
  stars?: ReadonlyMap<string, StarCount>;
}

/** "★★☆" for a lesson typed before; empty otherwise. */
export function starText(stars: StarCount | undefined): string {
  if (stars === undefined) return '';
  return '\u2605'.repeat(stars) + '\u2606'.repeat(3 - stars);
}

export function LessonPicker({ curriculum, courseId, lessonId, onSelect, t, stars }: LessonPickerProps) {
  const course = findCourse(curriculum, courseId) ?? curriculum.courses[0];
  return (
    <div className="rf-picker">
      <select
        className="rf-select rf-picker-course"
        aria-label={t('Course')}
        value={course?.id ?? ''}
        onChange={(e) => {
          const next = findCourse(curriculum, e.target.value);
          const first = next?.lessons[0];
          if (next !== undefined && first !== undefined) onSelect({ courseId: next.id, lessonId: first.id });
        }}
      >
        {curriculum.courses.map((c, i) => {
          const passed = stars === undefined ? -1 : c.lessons.filter((l) => (stars.get(`${c.id}:${l.id}`) ?? 0) >= 2).length;
          return (
            <option key={c.id} value={c.id}>
              {courseLabel(c, i, t)} ({passed >= 0 ? `${passed}/${c.lessons.length}` : c.lessons.length})
            </option>
          );
        })}
      </select>
      <select
        className="rf-select rf-picker-lesson"
        aria-label={t('Lesson')}
        value={lessonId}
        onChange={(e) => {
          if (course !== undefined) onSelect({ courseId: course.id, lessonId: Number(e.target.value) });
        }}
      >
        {course?.lessons.map((l) => {
          const mark = starText(stars?.get(`${course.id}:${l.id}`));
          return (
            <option key={l.id} value={l.id} title={l.text.slice(0, 80)}>
              {lessonLabel(l, t)}
              {mark.length > 0 ? `  ${mark}` : ''}
            </option>
          );
        })}
      </select>
    </div>
  );
}
