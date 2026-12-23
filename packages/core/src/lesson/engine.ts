// lesson/engine.ts — guided lesson engine: compares key presses with the lesson text,
// tracks per-character results, timing (with pause) and live statistics.
import { systemClock } from '../clock';
import type { Clock } from '../clock';
import { accuracyPercent, wordsPerMinute } from './stats';
import type {
  CharResult,
  ErrorMode,
  KeyInput,
  Keystroke,
  LessonOptions,
  LessonState,
  LessonStats,
  PressOutcome,
} from './types';

export interface LessonEngineOptions extends LessonOptions {
  clock?: Clock;
}

export class LessonEngine {
  readonly text: string;
  readonly errorMode: ErrorMode;
  readonly allowBackspace: boolean;

  private readonly clock: Clock;
  private readonly results: CharResult[];
  /** Positions that received at least one wrong key. */
  private readonly missed: boolean[];
  private pos = 0;
  private status: LessonState = 'idle';
  private startedAt = 0;
  private pausedAt = 0;
  private finishedAt = 0;
  private keystrokes = 0;
  private correctKeystrokes = 0;
  private wrongKeystrokes = 0;
  private backspaces = 0;
  private correctCharCount = 0;
  private readonly log: Keystroke[] = [];

  constructor(text: string, options: LessonEngineOptions = {}) {
    this.text = text;
    this.errorMode = options.errorMode ?? 'stop';
    this.allowBackspace = options.allowBackspace ?? true;
    this.clock = options.clock ?? systemClock;
    this.results = new Array<CharResult>(text.length).fill('pending');
    this.missed = new Array<boolean>(text.length).fill(false);
    if (text.length === 0) this.status = 'finished';
  }

  get state(): LessonState {
    return this.status;
  }

  get position(): number {
    return this.pos;
  }

  get total(): number {
    return this.text.length;
  }

  /** Character expected at the cursor, or null once finished. */
  get expectedChar(): string | null {
    return this.status === 'finished' ? null : (this.text[this.pos] ?? null);
  }

  charResults(): readonly CharResult[] {
    return this.results;
  }

  /** Every key press so far, in order (see Keystroke). */
  keyLog(): readonly Keystroke[] {
    return this.log;
  }

  press(input: KeyInput): PressOutcome {
    if (this.status === 'finished' || this.status === 'paused') return 'ignored';

    if (input.kind === 'backspace') return this.stepBack();

    const typed = input.kind === 'space' ? ' ' : input.kind === 'enter' ? '\n' : input.char;
    if (typed === undefined || [...typed].length !== 1) return 'ignored';

    const now = this.clock.now();
    if (this.status === 'idle') {
      this.status = 'active';
      this.startedAt = now;
    }

    this.keystrokes++;
    const expected = this.text[this.pos] ?? '';
    const from = this.pos;
    const t = Math.max(0, now - this.startedAt);
    if (typed === expected) {
      this.correctKeystrokes++;
      const prev = this.results[this.pos];
      if (prev !== 'correct' && prev !== 'corrected') this.correctCharCount++;
      this.results[this.pos] = this.missed[this.pos] ? 'corrected' : 'correct';
      this.advance(now);
      this.log.push({ t, i: from, to: this.pos, expected, typed, ok: true });
      return 'correct';
    }

    this.wrongKeystrokes++;
    this.missed[this.pos] = true;
    this.results[this.pos] = 'wrong';
    if (this.errorMode === 'advance') this.advance(now);
    this.log.push({ t, i: from, to: this.pos, expected, typed, ok: false });
    return 'wrong';
  }

  pause(): void {
    if (this.status !== 'active') return;
    this.status = 'paused';
    this.pausedAt = this.clock.now();
  }

  resume(): void {
    if (this.status !== 'paused') return;
    this.startedAt += Math.max(0, this.clock.now() - this.pausedAt);
    this.status = 'active';
  }

  elapsedMs(): number {
    switch (this.status) {
      case 'idle':
        return 0;
      case 'paused':
        return Math.max(0, this.pausedAt - this.startedAt);
      case 'finished':
        return Math.max(0, this.finishedAt - this.startedAt);
      default:
        return Math.max(0, this.clock.now() - this.startedAt);
    }
  }

  stats(): LessonStats {
    const elapsedMs = this.elapsedMs();
    const correctChars = this.correctCharCount;
    return {
      elapsedMs,
      keystrokes: this.keystrokes,
      correctKeystrokes: this.correctKeystrokes,
      wrongKeystrokes: this.wrongKeystrokes,
      backspaces: this.backspaces,
      correctChars,
      wpm: wordsPerMinute(correctChars, elapsedMs),
      rawWpm: wordsPerMinute(this.keystrokes, elapsedMs),
      accuracy: accuracyPercent(this.correctKeystrokes, this.keystrokes),
      progress: this.total === 0 ? 100 : (this.pos / this.total) * 100,
    };
  }

  private advance(now: number): void {
    this.pos++;
    if (this.pos >= this.text.length) {
      this.status = 'finished';
      this.finishedAt = now;
    }
  }

  private stepBack(): PressOutcome {
    if (!this.allowBackspace || this.status !== 'active') return 'ignored';
    const from = this.pos;
    // In 'stop' mode a wrong mark under the cursor is cleared first.
    if (this.results[this.pos] === 'wrong' && this.errorMode === 'stop') {
      this.results[this.pos] = 'pending';
    } else {
      if (this.pos === 0) return 'ignored';
      this.pos--;
      const prev = this.results[this.pos];
      if (prev === 'correct' || prev === 'corrected') this.correctCharCount--;
      this.results[this.pos] = 'pending';
    }
    this.backspaces++;
    const t = Math.max(0, this.clock.now() - this.startedAt);
    this.log.push({ t, i: from, to: this.pos, expected: this.text[from] ?? '', typed: '\b', ok: false });
    return 'back';
  }
}
