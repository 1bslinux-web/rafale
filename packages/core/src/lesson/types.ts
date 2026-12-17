// lesson/types.ts — data types of the guided lesson engine.

/** Lifecycle of one lesson attempt. The clock starts with the first accepted key. */
export type LessonState = 'idle' | 'active' | 'paused' | 'finished';

/** A key press already resolved to a character by the platform layer. */
export interface KeyInput {
  kind: 'char' | 'space' | 'enter' | 'backspace';
  /** Resolved character for 'char', 'space' (' ') and 'enter' ('\n'). */
  char?: string;
}

/**
 * What happens on a wrong key:
 * - 'stop':    the cursor waits until the right key is pressed (classic tutor behavior);
 * - 'advance': the mistake is recorded and the cursor moves on.
 */
export type ErrorMode = 'stop' | 'advance';

/**
 * Per-character result, used to color the lesson text.
 * - 'corrected': typed right after at least one wrong attempt at this position.
 */
export type CharResult = 'pending' | 'correct' | 'corrected' | 'wrong';

export interface LessonOptions {
  errorMode?: ErrorMode;
  /** Allow Backspace to step back and retype. */
  allowBackspace?: boolean;
}

/**
 * One recorded key press. Timestamps are measured from the first key and exclude pauses,
 * so a log can be replayed (ghost) and analysed (where the typist slowed down).
 */
export interface Keystroke {
  /** Milliseconds since the first key, pauses excluded. */
  t: number;
  /** Cursor position before the press. */
  i: number;
  /** Cursor position after the press. */
  to: number;
  /** Character expected at `i` ('' when there is none). */
  expected: string;
  /** Typed character; '\b' for Backspace. */
  typed: string;
  /** True when the typed character matched the expected one. */
  ok: boolean;
}

/** Outcome of a single key press, for sound and animation feedback. */
export type PressOutcome = 'correct' | 'wrong' | 'back' | 'ignored';

export interface LessonStats {
  elapsedMs: number;
  /** Character keys pressed (Backspace excluded). */
  keystrokes: number;
  correctKeystrokes: number;
  wrongKeystrokes: number;
  backspaces: number;
  /** Positions whose final result is 'correct' or 'corrected'. */
  correctChars: number;
  /** Net words per minute: correct characters / 5 per minute. */
  wpm: number;
  /** Gross words per minute: keystrokes / 5 per minute. */
  rawWpm: number;
  /** Keystroke accuracy in percent (100 before the first key). */
  accuracy: number;
  /** Completed share of the lesson text, 0–100. */
  progress: number;
}

/** Targets a lesson is rated against. */
export interface LessonGoals {
  wpm: number;
  accuracy: number;
}

export type StarCount = 0 | 1 | 2 | 3;

export interface LessonRating {
  stars: StarCount;
  accuracyMet: boolean;
  speedMet: boolean;
}
