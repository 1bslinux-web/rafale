// curriculum/generate.ts — builds a complete touch typing course from a keyboard layout.
//
// Lessons follow the physical keys, not a fixed alphabet: the home row first (index fingers
// outward), then the top and bottom rows, capitals, punctuation, numbers and finally real
// words and sentences. Every character comes from the selected layout, so QWERTY, QWERTZ,
// AZERTY or Turkish F layouts each get lessons that match the keys under the fingers.
import { resolveCharacter } from '../keyboard/resolve';
import type { KeyCode, LogicalLayout } from '../keyboard/types';
import type { LessonGoals } from '../lesson/types';
import { hashString, seededRng } from './rng';
import type { Rng } from './rng';
import {
  capitalize,
  fillToLength,
  introPatterns,
  letterGroup,
  sentence,
  wordPicker,
  wordsUsing,
} from './text';
import type {
  CourseKind,
  Curriculum,
  CurriculumCourse,
  CurriculumLesson,
  CurriculumOptions,
  LessonKind,
} from './types';

export const DEFAULT_LESSON_LENGTH = 150;

/** Key pairs per row, ordered from the index fingers outward. */
const ROW_GROUPS: Readonly<Record<'home' | 'top' | 'bottom', readonly (readonly KeyCode[])[]>> = {
  home: [['KeyF', 'KeyJ'], ['KeyD', 'KeyK'], ['KeyS', 'KeyL'], ['KeyA', 'Semicolon'], ['KeyG', 'KeyH'], ['Quote', 'Backslash']],
  top: [['KeyR', 'KeyU'], ['KeyE', 'KeyI'], ['KeyW', 'KeyO'], ['KeyQ', 'KeyP'], ['KeyT', 'KeyY'], ['BracketLeft', 'BracketRight']],
  bottom: [['KeyV', 'KeyM'], ['KeyC', 'Comma'], ['KeyX', 'Period'], ['KeyZ', 'Slash'], ['KeyB', 'KeyN'], ['IntlBackslash']],
};

const NUMBER_ROW_CODES: readonly KeyCode[] = [
  'Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6',
  'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal',
];

const PUNCTUATION_GROUPS: readonly (readonly string[])[] = [
  ['.', ','],
  ['?', '!'],
  [';', ':'],
  ["'", '"'],
  ['-', '(', ')'],
];

const DIGIT_GROUPS: readonly (readonly string[])[] = [
  ['4', '7'],
  ['3', '8'],
  ['2', '9'],
  ['1', '0'],
  ['5', '6'],
];

export const COURSE_GOALS: Readonly<Record<CourseKind, LessonGoals>> = {
  home: { wpm: 10, accuracy: 92 },
  top: { wpm: 12, accuracy: 92 },
  bottom: { wpm: 12, accuracy: 92 },
  capitals: { wpm: 14, accuracy: 92 },
  accents: { wpm: 14, accuracy: 90 },
  punctuation: { wpm: 12, accuracy: 90 },
  numbers: { wpm: 10, accuracy: 90 },
  words: { wpm: 20, accuracy: 94 },
};

/** Minimum number of distinct real words before a word lesson is offered. */
const MIN_WORD_POOL = 6;

const LETTER_RE = /^\p{L}$/u;

function isLetter(ch: string | undefined): ch is string {
  return ch !== undefined && LETTER_RE.test(ch);
}

/** Letter on the unshifted layer of `code`, unless it is a dead key. */
function baseLetter(layout: LogicalLayout, code: KeyCode): string | null {
  const cap = layout.keys[code];
  if (cap === undefined || cap.dead?.includes('normal')) return null;
  return isLetter(cap.normal) ? cap.normal : null;
}

/**
 * Lowercase → uppercase pairs taken from the shift layer of the layout. Only real case pairs
 * count: on Swiss layouts Shift+é gives ö, which is not a capital É.
 */
function upperMap(layout: LogicalLayout): Map<string, string> {
  const map = new Map<string, string>();
  for (const cap of Object.values(layout.keys)) {
    if (cap.dead?.includes('normal') || cap.dead?.includes('shift')) continue;
    if (!isLetter(cap.normal) || !isLetter(cap.shift)) continue;
    if (cap.shift !== cap.normal && cap.shift === toUpper(cap.normal, layout.language)) {
      map.set(cap.normal, cap.shift);
    }
  }
  return map;
}

function toUpper(ch: string, language: string): string {
  try {
    return ch.toLocaleUpperCase(language);
  } catch {
    return ch.toUpperCase();
  }
}

function toLower(ch: string, language: string): string {
  try {
    return ch.toLocaleLowerCase(language);
  } catch {
    return ch.toLowerCase();
  }
}

/** Collects extra lowercase/non-case-pair letters (number row, Shift, dead-key accents). */
function extraAccentLetters(
  layout: LogicalLayout,
  learnedSet: ReadonlySet<string>,
  upperValues: ReadonlySet<string>,
  allWords: readonly string[],
): string[] {
  const extras: string[] = [];
  const extrasSet = new Set<string>();
  const wordChars = new Set<string>();
  const freq = new Map<string, number>();
  for (const word of allWords) {
    for (const ch of word) {
      wordChars.add(ch);
      if (learnedSet.has(ch) || upperValues.has(ch)) continue;
      if (!isLetter(ch) || ch !== toLower(ch, layout.language)) continue;
      freq.set(ch, (freq.get(ch) ?? 0) + 1);
    }
  }
  const add = (ch: string) => {
    if (learnedSet.has(ch) || upperValues.has(ch) || extrasSet.has(ch)) return;
    if (resolveCharacter(layout, ch) === null) return;
    extrasSet.add(ch);
    extras.push(ch);
  };

  // 1) Number-row unshifted non-dead letters (e.g. fr-FR é/è/ç/à, de-DE ß, it-IT ì).
  // Skip Backquote ordinal indicators (e.g. es-ES º) unless they appear in the word list.
  for (const code of NUMBER_ROW_CODES) {
    const ch = baseLetter(layout, code);
    if (ch === null || ch !== toLower(ch, layout.language)) continue;
    if (code === 'Backquote' && allWords.length > 0 && !wordChars.has(ch)) continue;
    add(ch);
  }

  // 2) Non-case-pair Shift letters (e.g. fr-CH ö/ä/ü, de-CH é/à/è).
  for (const cap of Object.values(layout.keys)) {
    if (cap.dead?.includes('shift') || !isLetter(cap.shift)) continue;
    if (cap.shift !== toLower(cap.shift, layout.language)) continue;
    if (allWords.length > 0 && !wordChars.has(cap.shift)) continue;
    add(cap.shift);
  }

  // 3) Up to 6 most frequent dead-key composed lowercase letters appearing in the word list.
  const ranked = [...freq.entries()]
    .filter(([ch]) => !extrasSet.has(ch))
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([ch]) => ch);
  let deadAdded = 0;
  for (const ch of ranked) {
    if (deadAdded >= 6) break;
    const steps = resolveCharacter(layout, ch);
    if (steps !== null && steps.length > 1) {
      add(ch);
      deadAdded++;
    }
  }
  return extras;
}

/** True when `ch` can be typed with one key press (modifiers allowed, no dead key). */
function singleStroke(layout: LogicalLayout, ch: string): boolean {
  const steps = resolveCharacter(layout, ch);
  return steps !== null && steps.length === 1 && !('dead' in steps[0]!);
}

function typeable(layout: LogicalLayout, ch: string): boolean {
  return resolveCharacter(layout, ch) !== null;
}

class CourseBuilder {
  readonly lessons: CurriculumLesson[] = [];

  constructor(
    private readonly layoutId: string,
    readonly id: CourseKind,
  ) {}

  rng(): Rng {
    return seededRng(hashString(`${this.layoutId}:${this.id}:${this.lessons.length + 1}`));
  }

  add(kind: LessonKind, newKeys: readonly string[], text: string): void {
    if (text.trim() === '') return;
    this.lessons.push({ id: this.lessons.length + 1, kind, newKeys: [...newKeys], text });
  }

  build(): CurriculumCourse {
    return { id: this.id, goals: COURSE_GOALS[this.id], lessons: this.lessons };
  }
}

export function buildCurriculum(layout: LogicalLayout, options: CurriculumOptions = {}): Curriculum {
  const length = Math.max(40, options.lessonLength ?? DEFAULT_LESSON_LENGTH);
  const allWords = options.words ?? [];
  const upper = upperMap(layout);
  const learned: string[] = [];
  const courses: CurriculumCourse[] = [];

  // ---- Letter rows ----
  for (const row of ['home', 'top', 'bottom'] as const) {
    const course = new CourseBuilder(layout.id, row);
    const rowLetters: string[] = [];
    for (const codes of ROW_GROUPS[row]) {
      const fresh: string[] = [];
      for (const code of codes) {
        const ch = baseLetter(layout, code);
        if (ch !== null && !learned.includes(ch) && !fresh.includes(ch)) fresh.push(ch);
      }
      if (fresh.length === 0) continue;
      learned.push(...fresh);
      rowLetters.push(...fresh);
      course.add('keys', fresh, keysLessonText(course.rng(), fresh, learned, allWords, length));
    }
    if (rowLetters.length === 0) continue;
    if (row !== 'home' || rowLetters.length > 2) {
      const rng = course.rng();
      course.add('review', [], fillToLength(() => letterGroup(rng, rowLetters, learned), length));
    }
    const pool = wordsUsing(allWords, new Set(learned));
    if (pool.length >= MIN_WORD_POOL) {
      const next = wordPicker(course.rng(), pool);
      course.add('words', [], fillToLength(next, length));
    }
    courses.push(course.build());
  }

  // ---- Capitals ----
  const learnedSet = new Set(learned);
  const baseLearnedPool = wordsUsing(allWords, learnedSet);
  const capitalPairs = learned.filter((ch) => upper.has(ch));
  if (capitalPairs.length > 0) {
    const course = new CourseBuilder(layout.id, 'capitals');
    for (const row of ['home', 'top', 'bottom'] as const) {
      const rowLower = ROW_GROUPS[row]
        .flat()
        .map((code) => baseLetter(layout, code))
        .filter((ch): ch is string => ch !== null && upper.has(ch));
      if (rowLower.length === 0) continue;
      const rowUpper = rowLower.map((ch) => upper.get(ch)!);
      const rng = course.rng();
      const pool = baseLearnedPool.filter((w) => rowLower.includes(w[0]!));
      const nextWord = wordPicker(rng, pool);
      course.add(
        'keys',
        rowUpper,
        fillToLength(() => {
          if (pool.length >= MIN_WORD_POOL && rng() < 0.5) return capitalize(nextWord(), upper);
          const i = Math.floor(rng() * rowLower.length);
          return rowUpper[i]! + letterGroup(rng, [rowLower[i]!], learned).slice(0, 3);
        }, length),
      );
    }
    if (baseLearnedPool.length >= MIN_WORD_POOL) {
      const rng = course.rng();
      const next = wordPicker(rng, baseLearnedPool);
      course.add('words', [], fillToLength(() => (rng() < 0.4 ? capitalize(next(), upper) : next()), length));
    }
    courses.push(course.build());
  }

  // ---- Accented and extra letters (number row, non-case-pair Shift, dead keys) ----
  let fullLearnedPool = baseLearnedPool;
  {
    const extraLetters = extraAccentLetters(layout, learnedSet, new Set(upper.values()), allWords);
    if (extraLetters.length > 0) {
      const course = new CourseBuilder(layout.id, 'accents');
      for (let i = 0; i < extraLetters.length; i += 2) {
        const fresh = extraLetters.slice(i, i + 2);
        learned.push(...fresh);
        for (const ch of fresh) learnedSet.add(ch);
        course.add('keys', fresh, keysLessonText(course.rng(), fresh, learned, allWords, length));
      }
      fullLearnedPool = wordsUsing(allWords, learnedSet);
      const extraSet = new Set(extraLetters);
      const pool = fullLearnedPool.filter((w) => [...w].some((ch) => extraSet.has(ch)));
      if (pool.length >= MIN_WORD_POOL) {
        const next = wordPicker(course.rng(), pool);
        course.add('words', [], fillToLength(next, length));
      }
      if (course.lessons.length > 0) courses.push(course.build());
    }
  }

  // ---- Punctuation ----
  const punctuation: string[] = [];
  {
    const course = new CourseBuilder(layout.id, 'punctuation');
    const pool = fullLearnedPool;
    for (const group of PUNCTUATION_GROUPS) {
      const fresh = group.filter((ch) => singleStroke(layout, ch) && !punctuation.includes(ch));
      if (fresh.length === 0) continue;
      punctuation.push(...fresh);
      const rng = course.rng();
      const nextWord = pool.length >= MIN_WORD_POOL ? wordPicker(rng, pool) : () => letterGroup(rng, [], learned);
      course.add('keys', fresh, fillToLength(() => punctuate(rng, nextWord(), nextWord, fresh), length));
    }
    if (punctuation.includes('.') && pool.length >= MIN_WORD_POOL) {
      const rng = course.rng();
      const next = wordPicker(rng, pool);
      const comma = punctuation.includes(',') ? ',' : null;
      course.add('sentences', [], fillToLength(() => sentence(rng, next, upper, '.', comma), length));
    }
    if (course.lessons.length > 0) courses.push(course.build());
  }

  // ---- Numbers ----
  {
    const course = new CourseBuilder(layout.id, 'numbers');
    const digits: string[] = [];
    for (const group of DIGIT_GROUPS) {
      const fresh = group.filter((ch) => singleStroke(layout, ch));
      if (fresh.length === 0) continue;
      digits.push(...fresh);
      const rng = course.rng();
      const intro = introPatterns(fresh);
      let i = 0;
      course.add(
        'keys',
        fresh,
        fillToLength(() => (i < intro.length ? intro[i++]! : letterGroup(rng, fresh, digits)), length),
      );
    }
    if (digits.length > 0) {
      const rng = course.rng();
      const nextWord = fullLearnedPool.length >= MIN_WORD_POOL ? wordPicker(rng, fullLearnedPool) : () => letterGroup(rng, [], learned);
      course.add(
        'review',
        [],
        fillToLength(() => (rng() < 0.5 ? nextWord() : letterGroup(rng, [], digits).slice(0, 4)), length),
      );
      courses.push(course.build());
    }
  }

  // ---- Real words and sentences ----
  {
    const course = new CourseBuilder(layout.id, 'words');
    const pool = allWords.filter((w) => [...w].every((ch) => typeable(layout, ch)));
    if (pool.length >= MIN_WORD_POOL) {
      const common = pool.slice(0, 100);
      const medium = pool.slice(0, 400);
      const long = pool.filter((w) => w.length >= 6);
      course.add('words', [], fillToLength(wordPicker(course.rng(), common), length));
      course.add('words', [], fillToLength(wordPicker(course.rng(), medium), length));
      if (long.length >= MIN_WORD_POOL) course.add('words', [], fillToLength(wordPicker(course.rng(), long), length));
      if (punctuation.includes('.')) {
        const comma = punctuation.includes(',') ? ',' : null;
        for (let n = 0; n < 2; n++) {
          const rng = course.rng();
          const next = wordPicker(rng, medium);
          course.add('sentences', [], fillToLength(() => sentence(rng, next, upper, '.', comma), length));
        }
      }
    } else if (learned.length > 0) {
      for (let n = 0; n < 2; n++) {
        const rng = course.rng();
        course.add('review', [], fillToLength(() => letterGroup(rng, [], learned), length));
      }
    }
    if (course.lessons.length > 0) courses.push(course.build());
  }

  return { layoutId: layout.id, courses };
}

/** Lesson for newly introduced letters: opening patterns, mixed drills, then real words. */
function keysLessonText(
  rng: Rng,
  fresh: readonly string[],
  learned: readonly string[],
  allWords: readonly string[],
  length: number,
): string {
  const intro = introPatterns(fresh);
  const withNew = wordsUsing(allWords, new Set(learned)).filter((w) => fresh.some((ch) => w.includes(ch)));
  const nextWord = wordPicker(rng, withNew);
  const drillShare = withNew.length >= MIN_WORD_POOL ? 0.6 : 1;
  let size = 0;
  let i = 0;
  return fillToLength(() => {
    let token: string;
    if (i < intro.length) token = intro[i++]!;
    else if (size < length * drillShare) token = letterGroup(rng, fresh, learned);
    else token = nextWord();
    size += token.length + 1;
    return token;
  }, length);
}

/** Adds one of `marks` to a word: trailing for . , ? ! ; :, around it for quotes and parentheses. */
function punctuate(rng: Rng, word: string, nextWord: () => string, marks: readonly string[]): string {
  const mark = marks[Math.floor(rng() * marks.length)]!;
  switch (mark) {
    case "'":
    case '"':
      return `${mark}${word}${mark}`;
    case '(':
    case ')':
      return marks.includes('(') && marks.includes(')') ? `(${word})` : `${word}${mark}`;
    case '-':
      return `${word}-${nextWord()}`;
    default:
      return `${word}${mark}`;
  }
}
