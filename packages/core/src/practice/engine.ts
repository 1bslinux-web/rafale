// engine.ts — Flow engine: word stream, time/words/quote/code modes and live
// WPM/raw/accuracy/consistency samples. Pure TypeScript with an injectable clock.
import { mulberry32, randomSeed } from './rng';
import { createWordGenerator } from './words';
import type { WordGenOptions } from './words';
import { computeStats } from './stats';
import { SKIPPED_CHAR, alignProse, undoLast } from './align';
import type { ProseMove } from './align';
import { systemClock } from '../clock';
import type { Clock } from '../clock';
import type { Keystroke } from '../lesson/types';
import type {
  NormalizedPracticeConfig,
  PracticeCodeSnippet,
  PracticeConfig,
  PracticeQuote,
  PracticeSnapshot,
  PracticeSource,
  PracticeStats,
  PracticeStatus,
} from './types';

const DEFAULT_DURATION_SEC = 30;
const DEFAULT_WORD_COUNT = 25;

function positiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Fills missing or invalid fields with defaults; picks a random seed when none is given. */
export function normalizePracticeConfig(config: PracticeConfig = {}): NormalizedPracticeConfig {
  const seed =
    typeof config.seed === 'number' && Number.isFinite(config.seed)
      ? Math.floor(config.seed) >>> 0
      : randomSeed();
  return {
    mode: config.mode ?? 'time',
    durationSec: positiveNumber(config.durationSec, DEFAULT_DURATION_SEC),
    wordCount: Math.max(1, Math.floor(positiveNumber(config.wordCount, DEFAULT_WORD_COUNT))),
    punctuation: config.punctuation === true,
    numbers: config.numbers === true,
    wordSet: config.wordSet === 'extended' ? 'extended' : 'common',
    seed,
    ...(typeof config.quoteId === 'string' ? { quoteId: config.quoteId } : {}),
    ...(typeof config.codeId === 'string' ? { codeId: config.codeId } : {}),
    ...(typeof config.codeLanguage === 'string' && config.codeLanguage.length > 0
      ? { codeLanguage: config.codeLanguage }
      : {}),
    ...(typeof config.customText === 'string' && config.customText.length > 0 ? { customText: config.customText } : {}),
    ...(config.customKind === 'code' || config.customKind === 'prose' ? { customKind: config.customKind } : {}),
  };
}

export class PracticeEngine {
  readonly source: PracticeSource;
  private config: NormalizedPracticeConfig;
  private clock: Clock;
  private rng: () => number;
  private wordGenerator: (() => string) | null = null;
  private status: PracticeStatus = 'idle';
  private targetText = '';
  private typedText = '';
  /** Wrong keys typed while the caret waits at a space. */
  private extra = 0;
  /** Extra keys left behind at earlier spaces. */
  private leftExtra = 0;
  private startedAt: number | null = null;
  private endedAt: number | null = null;
  /** When the test was paused (focus lost); null while running. */
  private pausedAt: number | null = null;
  private correctKeystrokes = 0;
  private totalKeystrokes = 0;
  private secondBuckets = new Map<number, number>();
  private log: Keystroke[] = [];
  private quote: PracticeQuote | undefined;
  private code: PracticeCodeSnippet | undefined;

  constructor(source: PracticeSource, config: PracticeConfig = {}, clock: Clock = systemClock) {
    this.source = source;
    this.clock = clock;
    this.config = normalizePracticeConfig(config);
    this.rng = mulberry32(this.config.seed);
    this.reset(this.config.seed);
  }

  get mode() {
    return this.config.mode;
  }

  get currentConfig(): NormalizedPracticeConfig {
    return { ...this.config };
  }

  get currentStatus(): PracticeStatus {
    return this.status;
  }

  get target(): string {
    return this.targetText;
  }

  get typed(): string {
    return this.typedText;
  }

  get isPaused(): boolean {
    return this.pausedAt !== null;
  }

  /** Freezes the clock (e.g. focus lost). Only affects a running test. */
  pause(now: number = this.clock.now()): void {
    if (this.status !== 'running' || this.pausedAt !== null) return;
    this.checkTime(now);
    if (this.status !== 'running') return;
    this.pausedAt = now;
  }

  /** Resumes the clock; the start time moves forward by the paused duration. */
  resume(now: number = this.clock.now()): void {
    if (this.pausedAt === null) return;
    if (this.startedAt !== null) this.startedAt += Math.max(0, now - this.pausedAt);
    this.pausedAt = null;
  }

  /** When paused, the clock stays at the moment of the pause. */
  private effectiveNow(now: number): number {
    return this.pausedAt ?? now;
  }

  /** Starts the test over; generates a new random test when no seed is given. */
  reset(seed?: number): void {
    const nextSeed =
      typeof seed === 'number' && Number.isFinite(seed)
        ? Math.floor(seed) >>> 0
        : randomSeed();
    this.config = { ...this.config, seed: nextSeed };
    this.rng = mulberry32(nextSeed);
    this.status = 'idle';
    this.typedText = '';
    this.extra = 0;
    this.leftExtra = 0;
    this.startedAt = null;
    this.endedAt = null;
    this.pausedAt = null;
    this.correctKeystrokes = 0;
    this.totalKeystrokes = 0;
    this.secondBuckets = new Map();
    this.log = [];
    this.quote = undefined;
    this.code = undefined;
    this.wordGenerator = null;
    this.buildTarget();
  }

  /** Rebuilds from scratch with a new config. */
  configure(config: PracticeConfig): void {
    const previousSeed = typeof config.seed === 'number' ? config.seed : undefined;
    const normalized = normalizePracticeConfig({ ...config });
    this.config = normalized;
    this.reset(previousSeed ?? normalized.seed);
  }

  private buildTarget(): void {
    const { mode, wordSet, punctuation, numbers, wordCount, durationSec } = this.config;

    if (mode === 'custom' && this.config.customText !== undefined) {
      this.targetText = this.config.customText;
      return;
    }

    if (mode === 'quote') {
      const quotes = this.source.quotes ?? [];
      if (quotes.length > 0) {
        const chosen =
          this.config.quoteId !== undefined
            ? quotes.find((q) => q.id === this.config.quoteId)
            : undefined;
        const quote = chosen ?? quotes[Math.floor(this.rng() * quotes.length)]!;
        this.quote = quote;
        this.targetText = quote.text;
        return;
      }
    }

    if (mode === 'code') {
      const allSnippets = this.source.code ?? [];
      const langFilter = this.config.codeLanguage;
      const filtered =
        langFilter !== undefined && langFilter !== 'all'
          ? allSnippets.filter((c) => c.language === langFilter)
          : allSnippets;
      const snippets = filtered.length > 0 ? filtered : allSnippets;
      if (snippets.length > 0) {
        const chosen =
          this.config.codeId !== undefined
            ? allSnippets.find((c) => c.id === this.config.codeId)
            : undefined;
        const snippet = chosen ?? snippets[Math.floor(this.rng() * snippets.length)]!;
        this.code = snippet;
        this.targetText = snippet.text;
        return;
      }
    }

    const options: WordGenOptions = { wordSet, punctuation, numbers };
    const generator = createWordGenerator(this.source, this.rng, options);
    const count =
      mode === 'time'
        ? Math.max(80, Math.ceil(durationSec * 4))
        : Math.max(1, wordCount);
    const words: string[] = [];
    for (let i = 0; i < count; i++) words.push(generator());
    this.wordGenerator = generator;
    this.targetText = words.join(' ');
  }

  /** In time mode, extends the target as the typist moves forward. */
  private extendTimeStream(): void {
    if (this.wordGenerator === null) return;
    if (this.config.mode !== 'time') return;
    if (this.targetText.length - this.typedText.length > 80) return;
    const extra: string[] = [];
    for (let i = 0; i < 60; i++) extra.push(this.wordGenerator());
    this.targetText += ' ' + extra.join(' ');
  }

  private finishAt(timestamp: number): void {
    if (this.status === 'finished') return;
    const start = this.startedAt ?? timestamp;
    this.endedAt = Math.max(timestamp, start);
    this.status = 'finished';
  }

  private checkTime(now: number): void {
    if (this.status !== 'running' || this.config.mode !== 'time') return;
    if (this.startedAt === null) return;
    const durationMs = this.config.durationSec * 1000;
    if (now - this.startedAt >= durationMs) this.finishAt(this.startedAt + durationMs);
  }

  /** Code is typed position by position; everything else realigns on Space. */
  private align(at: number, ch: string): ProseMove {
    if (this.config.mode === 'code' || this.config.customKind === 'code') return { kind: 'type' };
    return alignProse(this.targetText, at, ch);
  }

  /** Handles one printable character (space and newline included). */
  pressChar(ch: string): void {
    if (this.status === 'finished' || ch.length !== 1) return;
    if (this.pausedAt !== null) this.resume();
    const now = this.clock.now();
    if (this.status === 'idle') {
      this.status = 'running';
      this.startedAt = now;
    }
    if (this.config.mode === 'time') {
      this.checkTime(now);
      if (this.currentStatus === 'finished') return;
    }
    if (this.config.mode !== 'time' && this.typedText.length >= this.targetText.length) return;

    const from = this.typedText.length;
    const move = this.align(from, ch);
    let expected = this.targetText[from] ?? '';
    if (move.kind === 'jump') {
      // Every skipped letter counts as a miss; at the end of the text there is no space to type.
      const skipped = move.separator - from;
      expected = this.targetText[move.separator] ?? '';
      this.typedText += SKIPPED_CHAR.repeat(skipped);
      this.totalKeystrokes += skipped;
    }
    const ok = expected === ch;
    if (move.kind === 'wait') this.extra++;
    else {
      this.leftExtra += this.extra;
      this.extra = 0;
      if (move.kind === 'type' || ok) this.typedText += ch;
    }
    if (move.kind !== 'jump' || ok) this.totalKeystrokes++;
    if (ok) this.correctKeystrokes++;

    const elapsed = Math.max(0, now - (this.startedAt ?? now));
    this.log.push({ t: elapsed, i: from, to: this.typedText.length, expected, typed: ch, ok });
    const second = Math.floor(elapsed / 1000);
    this.secondBuckets.set(second, (this.secondBuckets.get(second) ?? 0) + 1);

    if (this.config.mode === 'time') {
      this.extendTimeStream();
      this.checkTime(now);
    } else if (this.typedText.length >= this.targetText.length) {
      this.finishAt(now);
    }
  }

  /** Deletes the last typed character (extra keys first, a jump at once); keystroke counters are kept. */
  backspace(): void {
    if (this.status === 'finished' || this.pausedAt !== null) return;
    if (this.typedText.length === 0 && this.extra === 0) return;
    const from = this.typedText.length;
    if (this.extra > 0) this.extra--;
    else this.typedText = undoLast(this.typedText);
    const to = this.typedText.length;
    const now = this.effectiveNow(this.clock.now());
    const t = Math.max(0, now - (this.startedAt ?? now));
    this.log.push({ t, i: from, to, expected: this.targetText[to] ?? '', typed: '\b', ok: false });
  }

  /** UI timer: finishes the test when time is up. */
  tick(now: number = this.clock.now()): void {
    this.checkTime(this.effectiveNow(now));
  }

  /** Finishes the test manually. */
  finish(now: number = this.clock.now()): void {
    if (this.status === 'finished') return;
    now = this.effectiveNow(now);
    this.pausedAt = null;
    if (this.status === 'idle') {
      this.startedAt = null;
      this.endedAt = now;
      this.status = 'finished';
      return;
    }
    this.finishAt(now);
  }

  /** Milliseconds since the first key, read live (pauses excluded). */
  elapsedNow(): number {
    return this.elapsedMs(this.effectiveNow(this.clock.now()));
  }

  private elapsedMs(now: number): number {
    if (this.status === 'idle' || this.startedAt === null) return 0;
    const end = this.endedAt ?? now;
    let elapsed = Math.max(0, end - this.startedAt);
    if (this.config.mode === 'time' && this.status === 'running') {
      elapsed = Math.min(elapsed, this.config.durationSec * 1000);
    }
    return elapsed;
  }

  /** Characters typed in each whole second. The second still running (or cut short by the last key)
   *  would read as a sudden drop in speed, so it only counts while there is nothing else. */
  private buildSamples(elapsedMs: number): number[] {
    if (elapsedMs <= 0) return [];
    const seconds = Math.max(1, Math.floor(elapsedMs / 1000));
    const samples: number[] = [];
    for (let s = 0; s < seconds; s++) samples.push(this.secondBuckets.get(s) ?? 0);
    return samples;
  }

  snapshot(): PracticeSnapshot {
    const now = this.effectiveNow(this.clock.now());
    this.tick(now);
    const elapsedMs = this.elapsedMs(now);
    const samples = this.buildSamples(elapsedMs);
    const stats: PracticeStats = computeStats({
      targetText: this.targetText,
      typed: this.typedText,
      elapsedMs,
      correctKeystrokes: this.correctKeystrokes,
      totalKeystrokes: this.totalKeystrokes,
      extraChars: this.leftExtra + this.extra,
      secondSamples: samples,
    });
    const durationMs = this.config.durationSec * 1000;
    const remainingMs =
      this.config.mode === 'time'
        ? this.status === 'idle'
          ? durationMs
          : Math.max(0, durationMs - elapsedMs)
        : null;
    return {
      keystrokes: this.log,
      status: this.status,
      mode: this.config.mode,
      targetText: this.targetText,
      typed: this.typedText,
      extra: this.extra,
      config: { ...this.config },
      elapsedMs,
      remainingMs,
      paused: this.pausedAt !== null,
      stats,
      samples,
      ...(this.quote !== undefined ? { quote: this.quote } : {}),
      ...(this.code !== undefined ? { code: this.code } : {}),
    };
  }
}
