/**
 * Flow typing test — pure core types.
 */
import type { Keystroke } from '../lesson/types';

export type PracticeMode = 'time' | 'words' | 'quote' | 'code' | 'custom';
export type PracticeStatus = 'idle' | 'running' | 'finished';
export type PracticeWordSet = 'common' | 'extended';
export type PracticeCharState = 'pending' | 'correct' | 'wrong';

export interface PracticeQuote {
  id: string;
  text: string;
  source: string;
}

export interface PracticeCodeSnippet {
  id: string;
  title: string;
  text: string;
}

/** Word and quote pool of a language. `words` is the extended set (1k), `commonWords` the common set (200). */
export interface PracticeSource {
  words: readonly string[];
  commonWords?: readonly string[];
  quotes?: readonly PracticeQuote[];
  code?: readonly PracticeCodeSnippet[];
}

export interface PracticeConfig {
  mode?: PracticeMode;
  /** time modu: 15/30/60/120 (sn). */
  durationSec?: number;
  /** words modu: 10/25/50/100. */
  wordCount?: number;
  punctuation?: boolean;
  numbers?: boolean;
  wordSet?: PracticeWordSet;
  /** For deterministic generation; random when omitted. */
  seed?: number;
  /** Picks a fixed quote in quote mode (optional). */
  quoteId?: string;
  /** Picks a fixed snippet in code mode (optional). */
  codeId?: string;
  /** The text of custom mode (your own text). */
  customText?: string;
}

export interface NormalizedPracticeConfig {
  mode: PracticeMode;
  durationSec: number;
  wordCount: number;
  punctuation: boolean;
  numbers: boolean;
  wordSet: PracticeWordSet;
  seed: number;
  quoteId?: string;
  codeId?: string;
  customText?: string;
}

export interface PracticeStats {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  correctChars: number;
  wrongChars: number;
  typedChars: number;
  correctKeystrokes: number;
  totalKeystrokes: number;
  elapsedMs: number;
}

export interface PracticeSnapshot {
  /** Every key press so far (see Keystroke in the lesson engine). */
  keystrokes: readonly Keystroke[];
  status: PracticeStatus;
  mode: PracticeMode;
  targetText: string;
  typed: string;
  config: NormalizedPracticeConfig;
  elapsedMs: number;
  remainingMs: number | null;
  /** True when the clock was paused because focus was lost. */
  paused: boolean;
  stats: PracticeStats;
  /** Raw characters per second (for the consistency chart). */
  samples: readonly number[];
  quote?: PracticeQuote;
  code?: PracticeCodeSnippet;
}
