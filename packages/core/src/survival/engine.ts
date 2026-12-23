// survival/engine.ts — "Buy time": the clock starts with a few seconds, every clean word buys
// more, every mistake costs some. Word bonuses shrink as the round goes on, so a round lasts
// about 30 to 60 seconds for most typists. Momentum (speed and clean streak) drives the effects.
import { systemClock } from '../clock';
import type { Clock } from '../clock';
import { accuracyPercent, wordsPerMinute } from '../lesson/stats';
import type { Keystroke } from '../lesson/types';

export type SurvivalStatus = 'idle' | 'running' | 'over';

export interface SurvivalOptions {
  /** Time on the clock at the start. */
  startMs?: number;
  /** Time bought by a clean word at the start of the round. */
  bonusMs?: number;
  /** Smallest word bonus, reached after `rampMs`. */
  minBonusMs?: number;
  /** How long the bonus takes to shrink from `bonusMs` to `minBonusMs`. */
  rampMs?: number;
  /** Time taken by every wrong key. */
  penaltyMs?: number;
  /** The clock never holds more than this. */
  maxBankMs?: number;
}

export const SURVIVAL_DEFAULTS: Required<SurvivalOptions> = {
  startMs: 6000,
  bonusMs: 1500,
  minBonusMs: 850,
  rampMs: 240_000,
  penaltyMs: 1000,
  maxBankMs: 12_000,
};

export interface SurvivalEvent {
  kind: 'bonus' | 'penalty';
  /** Signed change of the clock in milliseconds. */
  deltaMs: number;
  /** Increments with every event, so the interface can animate each one. */
  id: number;
}

export interface SurvivalSnapshot {
  status: SurvivalStatus;
  paused: boolean;
  target: string;
  position: number;
  remainingMs: number;
  elapsedMs: number;
  /** Words finished without a mistake: the score. */
  cleanWords: number;
  words: number;
  errors: number;
  /** Clean words in a row. */
  streak: number;
  bestStreak: number;
  /** 0..1: how fast and how clean the typing is right now. */
  momentum: number;
  wpm: number;
  accuracy: number;
  /** Bonus a clean word buys at this point of the round. */
  currentBonusMs: number;
  lastEvent: SurvivalEvent | null;
  keystrokes: readonly Keystroke[];
}

/** Window over which the current speed is measured for momentum. */
const MOMENTUM_WINDOW_MS = 3000;

export class SurvivalEngine {
  private readonly nextWord: () => string;
  private readonly opts: Required<SurvivalOptions>;
  private readonly clock: Clock;
  private status: SurvivalStatus = 'idle';
  private target = '';
  private pos = 0;
  private startedAt = 0;
  private deadline = 0;
  private pausedAt: number | null = null;
  private endedAt = 0;
  private cleanWords = 0;
  private words = 0;
  private wordErrors = 0;
  private errors = 0;
  private keystrokes = 0;
  private correct = 0;
  private streak = 0;
  private bestStreak = 0;
  private lastEvent: SurvivalEvent | null = null;
  private eventId = 0;
  private log: Keystroke[] = [];

  constructor(nextWord: () => string, options: SurvivalOptions = {}, clock: Clock = systemClock) {
    this.nextWord = nextWord;
    this.opts = { ...SURVIVAL_DEFAULTS, ...options };
    this.clock = clock;
    this.extend();
  }

  get state(): SurvivalStatus {
    return this.status;
  }

  private extend(): void {
    while (this.target.length - this.pos < 160) {
      const word = this.nextWord();
      if (word.length === 0) break;
      this.target = this.target.length === 0 ? word : `${this.target} ${word}`;
    }
    // Keep target bounded during long runs by dropping characters well behind the caret.
    if (this.pos > 1200) {
      const drop = this.target.indexOf(' ', this.pos - 80);
      if (drop >= 0) {
        const cut = drop + 1;
        this.target = this.target.slice(cut);
        this.pos -= cut;
      }
    }
  }

  private now(): number {
    return this.pausedAt ?? this.clock.now();
  }

  private elapsed(now: number): number {
    if (this.status === 'idle') return 0;
    const end = this.status === 'over' ? this.endedAt : now;
    return Math.max(0, end - this.startedAt);
  }

  /** Bonus of a clean word after `elapsedMs` of play. */
  bonusAt(elapsedMs: number): number {
    const { bonusMs, minBonusMs, rampMs } = this.opts;
    const k = rampMs > 0 ? Math.min(1, Math.max(0, elapsedMs / rampMs)) : 1;
    return Math.round(bonusMs - (bonusMs - minBonusMs) * k);
  }

  private check(now: number): void {
    if (this.status === 'running' && this.pausedAt === null && now >= this.deadline) {
      this.status = 'over';
      this.endedAt = this.deadline;
    }
  }

  private event(kind: SurvivalEvent['kind'], deltaMs: number): void {
    this.lastEvent = { kind, deltaMs, id: ++this.eventId };
  }

  pressChar(ch: string): 'correct' | 'wrong' | 'ignored' {
    if (this.status === 'over' || ch.length !== 1) return 'ignored';
    if (this.pos >= this.target.length) return 'ignored';
    if (this.pausedAt !== null) this.resume();
    const now = this.clock.now();
    if (this.status === 'idle') {
      this.status = 'running';
      this.startedAt = now;
      this.deadline = now + this.opts.startMs;
    }
    this.check(now);
    if (this.status !== 'running') return 'ignored';

    const expected = this.target[this.pos] ?? '';
    const t = Math.max(0, now - this.startedAt);
    this.keystrokes++;
    if (ch === expected) {
      this.correct++;
      const from = this.pos;
      this.pos++;
      this.log.push({ t, i: from, to: this.pos, expected, typed: ch, ok: true });
      if (ch === ' ') this.finishWord(now);
      this.extend();
      return 'correct';
    }
    this.errors++;
    this.wordErrors++;
    this.streak = 0;
    this.deadline -= this.opts.penaltyMs;
    this.event('penalty', -this.opts.penaltyMs);
    this.log.push({ t, i: this.pos, to: this.pos, expected, typed: ch, ok: false });
    this.check(now);
    return 'wrong';
  }

  private finishWord(now: number): void {
    this.words++;
    if (this.wordErrors === 0) {
      this.cleanWords++;
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      // Longer words buy more time: the bonus is set for an average word of five letters.
      const end = this.pos - 1;
      const startOfWord = this.target.lastIndexOf(' ', end - 1) + 1;
      const letters = Math.max(1, end - startOfWord);
      const bonus = Math.round(this.bonusAt(now - this.startedAt) * Math.min(2, Math.max(0.6, (letters + 1) / 6)));
      const before = this.deadline;
      this.deadline = Math.max(before, Math.min(this.deadline + bonus, now + this.opts.maxBankMs));
      const gained = this.deadline - before;
      if (gained > 0) this.event('bonus', gained);
    }
    this.wordErrors = 0;
  }

  /** Freezes the clock (focus lost). */
  pause(): void {
    if (this.status !== 'running' || this.pausedAt !== null) return;
    const now = this.clock.now();
    this.check(now);
    if (this.status !== 'running') return;
    this.pausedAt = now;
  }

  resume(): void {
    if (this.pausedAt === null) return;
    const away = Math.max(0, this.clock.now() - this.pausedAt);
    this.startedAt += away;
    this.deadline += away;
    this.pausedAt = null;
  }

  /** Ends the round when the time is up; call it from a timer. */
  tick(): void {
    this.check(this.clock.now());
  }

  /** Lightweight per-frame state for animation loops without allocating a full snapshot. */
  frameState(): { status: SurvivalStatus; remainingMs: number; momentum: number } {
    const now = this.now();
    this.check(now);
    const elapsedMs = this.elapsed(now);
    const remainingMs =
      this.status === 'idle' ? this.opts.startMs : this.status === 'over' ? 0 : Math.max(0, this.deadline - now);
    return {
      status: this.status,
      remainingMs,
      momentum: this.momentum(elapsedMs),
    };
  }

  private momentum(elapsed: number): number {
    if (this.status !== 'running') return 0;
    const t = elapsed;
    const from = Math.max(0, t - MOMENTUM_WINDOW_MS);
    let chars = 0;
    for (let n = this.log.length - 1; n >= 0; n--) {
      const k = this.log[n]!;
      if (k.t < from) break;
      if (k.ok) chars++;
    }
    const span = Math.max(1000, Math.min(MOMENTUM_WINDOW_MS, t));
    const wpm = wordsPerMinute(chars, span);
    const speed = Math.min(1, Math.max(0, (wpm - 20) / 50));
    // A mistake resets the streak, and with it almost all of the momentum.
    const clean = Math.min(1, this.streak / 6);
    return speed * (0.1 + 0.9 * clean);
  }

  snapshot(): SurvivalSnapshot {
    const now = this.now();
    this.check(now);
    const elapsedMs = this.elapsed(now);
    const remainingMs =
      this.status === 'idle' ? this.opts.startMs : this.status === 'over' ? 0 : Math.max(0, this.deadline - now);
    return {
      status: this.status,
      paused: this.pausedAt !== null,
      target: this.target,
      position: this.pos,
      remainingMs,
      elapsedMs,
      cleanWords: this.cleanWords,
      words: this.words,
      errors: this.errors,
      streak: this.streak,
      bestStreak: this.bestStreak,
      momentum: this.momentum(elapsedMs),
      wpm: wordsPerMinute(this.correct, elapsedMs),
      accuracy: accuracyPercent(this.correct, this.keystrokes),
      currentBonusMs: this.bonusAt(elapsedMs),
      lastEvent: this.lastEvent,
      keystrokes: this.log,
    };
  }
}
