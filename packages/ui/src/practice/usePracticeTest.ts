// usePracticeTest.ts — binds PracticeEngine to React state; manages the timer and resets.
import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { PracticeEngine } from '@rafale/core';
import type { PracticeConfig, PracticeSnapshot, PracticeSource } from '@rafale/core';

export interface UsePracticeTestOptions {
  source: PracticeSource;
  config: PracticeConfig;
  seed?: number;
}

export interface PracticeTestController {
  snapshot: PracticeSnapshot;
  pressChar(ch: string): void;
  backspace(): void;
  restart(seed?: number): void;
  finish(): void;
  /** Freezes or resumes the clock (focus-lost overlay). */
  pause(): void;
  resume(): void;
  /** Milliseconds since the first key, read live. */
  elapsed(): number;
}

export function usePracticeTest({ source, config, seed }: UsePracticeTestOptions): PracticeTestController {
  // A new engine when meaningful config fields change; the same values keep the engine.
  const engine = useMemo(
    () => new PracticeEngine(source, seed !== undefined ? { ...config, seed } : config),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      source,
      config.mode,
      config.durationSec,
      config.wordCount,
      config.punctuation,
      config.numbers,
      config.wordSet,
      config.quoteId,
      config.codeId,
      config.codeLanguage,
      config.customText,
      config.customKind,
      seed,
    ],
  );
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const snapshot = engine.snapshot();

  useEffect(() => {
    if (snapshot.status !== 'running' || snapshot.paused) return;
    const id = window.setInterval(() => {
      engine.tick();
      bump();
    }, 100);
    return () => window.clearInterval(id);
  }, [engine, snapshot.status, snapshot.paused]);

  const pressChar = useCallback(
    (ch: string) => {
      engine.pressChar(ch);
      bump();
    },
    [engine],
  );
  const backspace = useCallback(() => {
    engine.backspace();
    bump();
  }, [engine]);
  const restart = useCallback(
    (nextSeed?: number) => {
      engine.reset(nextSeed);
      bump();
    },
    [engine],
  );
  const finish = useCallback(() => {
    engine.finish();
    bump();
  }, [engine]);

  // Re-render only when the state really changed (no needless updates).
  const pause = useCallback(() => {
    if (engine.currentStatus !== 'running' || engine.isPaused) return;
    engine.pause();
    bump();
  }, [engine]);
  const resume = useCallback(() => {
    if (!engine.isPaused) return;
    engine.resume();
    bump();
  }, [engine]);

  const elapsed = useCallback(() => engine.elapsedNow(), [engine]);

  return { snapshot, pressChar, backspace, restart, finish, pause, resume, elapsed };
}
