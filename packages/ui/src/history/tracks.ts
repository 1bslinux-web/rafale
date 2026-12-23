// tracks.ts — what a session is compared with. Sessions on the same track share a personal best
// and a ghost.
import { textId } from '@rafale/core';
import type { NormalizedPracticeConfig, PracticeConfig } from '@rafale/core';

export function trainingTrack(layoutId: string, courseId: string, lessonId: number): string {
  return `training:${layoutId}:${courseId}:${lessonId}`;
}

/** A custom text typed as a lesson. */
export function customLessonTrack(layoutId: string, text: string): string {
  return `training:${layoutId}:custom:${textId(text)}`;
}

export interface FlowTrackOptions {
  layoutId?: string;
  quoteId?: string;
  codeId?: string;
}

export function flowTrack(
  language: string,
  config: PracticeConfig | NormalizedPracticeConfig,
  options?: FlowTrackOptions,
): string {
  const mode = config.mode ?? 'time';
  if (mode === 'custom') {
    const parts = ['flow', 'custom', textId(config.customText ?? '')];
    if (options?.layoutId !== undefined) parts.push(options.layoutId);
    return parts.join(':');
  }
  const size = mode === 'time' ? (config.durationSec ?? 30) : mode === 'words' ? (config.wordCount ?? 25) : '';
  const extras = `${config.punctuation === true ? 'p' : ''}${config.numbers === true ? 'n' : ''}`;
  const parts: Array<string | number> = ['flow', language, mode, size, extras];
  if ((mode === 'time' || mode === 'words') && config.wordSet === 'extended') parts.push('ext');
  if (mode === 'quote') {
    const qid = options?.quoteId ?? config.quoteId;
    if (qid !== undefined) parts.push(qid);
  }
  if (mode === 'code') {
    const cid = options?.codeId ?? config.codeId;
    if (cid !== undefined) parts.push(cid);
  }
  if (options?.layoutId !== undefined) parts.push(options.layoutId);
  return parts.filter((p) => p !== '').join(':');
}

export function survivalTrack(language: string): string {
  return `survival:${language}`;
}

export interface ArcadeTrackOptions {
  language?: string;
  wordSet?: string;
  symbolWaves?: boolean;
}

export function arcadeTrack(difficulty: string, gameMode: string, options?: ArcadeTrackOptions): string {
  const parts = ['arcade', difficulty, gameMode];
  if (options?.language !== undefined) parts.push(options.language);
  if (options?.wordSet !== undefined && options.wordSet !== 'common') parts.push(options.wordSet);
  if (options?.symbolWaves === true) parts.push('sym');
  return parts.join(':');
}

export const ZEN_TRACK = 'zen';
