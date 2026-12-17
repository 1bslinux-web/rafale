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

export function flowTrack(language: string, config: PracticeConfig | NormalizedPracticeConfig): string {
  const mode = config.mode ?? 'time';
  if (mode === 'custom') return `flow:custom:${textId(config.customText ?? '')}`;
  const size = mode === 'time' ? (config.durationSec ?? 30) : mode === 'words' ? (config.wordCount ?? 25) : '';
  const extras = `${config.punctuation === true ? 'p' : ''}${config.numbers === true ? 'n' : ''}`;
  return ['flow', language, mode, size, extras].filter((p) => p !== '').join(':');
}

export function survivalTrack(language: string): string {
  return `survival:${language}`;
}

export function arcadeTrack(difficulty: string, gameMode: string): string {
  return `arcade:${difficulty}:${gameMode}`;
}

export const ZEN_TRACK = 'zen';
