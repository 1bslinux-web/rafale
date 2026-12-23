// useLessonSession.ts — React wrapper around the core LessonEngine.
// Owns the engine lifecycle (new text or restart → new engine), re-renders on every key and
// on a 250 ms tick while active, and reports feedback for sounds and animations.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LessonEngine } from '@rafale/core';
import type {
  CharResult,
  Clock,
  ErrorMode,
  KeyInput,
  Keystroke,
  LessonState,
  LessonStats,
  PressOutcome,
} from '@rafale/core';

export interface UseLessonSessionOptions {
  text: string;
  errorMode?: ErrorMode;
  allowBackspace?: boolean;
  clock?: Clock;
  /** Called after every key press that changed something, and once when the lesson ends. */
  onFeedback?: (event: PressOutcome | 'finished') => void;
}

export interface LessonSession {
  state: LessonState;
  position: number;
  total: number;
  results: readonly CharResult[];
  stats: LessonStats;
  /** Increments on every wrong key (drives the shake animation). */
  wrongTick: number;
  /** Character under the cursor (keyboard highlight); null once finished. */
  expectedChar: string | null;
  /** Every key press of this attempt (ghost and analysis). */
  keyLog: readonly Keystroke[];
  /** Milliseconds since the first key, read live (pauses excluded). */
  elapsed: () => number;
  press(input: KeyInput): void;
  pause(): void;
  resume(): void;
  /** Starts the same lesson again from the beginning. */
  restart(): void;
}

export function useLessonSession(options: UseLessonSessionOptions): LessonSession {
  const { text, errorMode = 'stop', allowBackspace = true, clock, onFeedback } = options;
  const [epoch, setEpoch] = useState(0);
  const [, setTick] = useState(0);
  const [wrongTick, setWrongTick] = useState(0);
  const bump = useCallback(() => setTick((n) => n + 1), []);
  const onFeedbackRef = useRef(onFeedback);
  onFeedbackRef.current = onFeedback;

  const engine = useMemo(
    () => new LessonEngine(text, { errorMode, allowBackspace, clock }),
    // `epoch` forces a fresh engine on restart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text, errorMode, allowBackspace, clock, epoch],
  );

  const state = engine.state;
  useEffect(() => {
    if (state !== 'active') return;
    const id = setInterval(bump, 250);
    return () => clearInterval(id);
  }, [state, bump]);

  const press = useCallback(
    (input: KeyInput) => {
      const outcome = engine.press(input);
      if (outcome === 'ignored') return;
      if (outcome === 'wrong') setWrongTick((n) => n + 1);
      onFeedbackRef.current?.(outcome);
      if (engine.state === 'finished') onFeedbackRef.current?.('finished');
      bump();
    },
    [engine, bump],
  );
  const pause = useCallback(() => {
    engine.pause();
    bump();
  }, [engine, bump]);
  const resume = useCallback(() => {
    engine.resume();
    bump();
  }, [engine, bump]);
  const restart = useCallback(() => setEpoch((e) => e + 1), []);
  const elapsed = useCallback(() => engine.elapsedMs(), [engine]);

  return {
    state,
    position: engine.position,
    total: engine.total,
    results: engine.charResults(),
    stats: engine.stats(),
    wrongTick,
    expectedChar: engine.expectedChar,
    keyLog: engine.keyLog(),
    elapsed,
    press,
    pause,
    resume,
    restart,
  };
}
