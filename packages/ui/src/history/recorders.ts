// recorders.ts — turns a finished session into a history record: the session itself, the key
// analysis merged into the per-key statistics, and a ghost when the run was clean enough.
import { GHOST_MIN_ACCURACY, analyzeKeystrokes, ghostMarks } from '@rafale/core';
import type { AddSessionResult, Keystroke, SessionRecord, StumbleReport } from '@rafale/core';
import type { HistoryStore } from './store';
import { sessionId } from './store';

export interface FinishedSession extends Omit<SessionRecord, 'id'> {
  /** Every key press of the session, for the analysis and the ghost. */
  keystrokes?: readonly Keystroke[];
  /** Keep a ghost of this run (Training and Flow). */
  ghost?: boolean;
}

export interface RecordedSession extends AddSessionResult {
  report: StumbleReport | undefined;
}

export function recordSession(store: HistoryStore, session: FinishedSession, now = Date.now()): RecordedSession {
  const { keystrokes, ghost, ...rest } = session;
  const report = keystrokes !== undefined && keystrokes.length > 0 ? analyzeKeystrokes(keystrokes) : undefined;
  const marks = ghost === true && keystrokes !== undefined ? ghostMarks(keystrokes) : [];
  const keepGhost = marks.length > 1 && rest.accuracy >= GHOST_MIN_ACCURACY;
  const result = store.record(
    { id: sessionId(now), ...rest },
    {
      ...(report !== undefined ? { report } : {}),
      ...(keepGhost ? { ghost: { marks, wpm: rest.wpm, accuracy: rest.accuracy, recordedAt: now } } : {}),
    },
  );
  return { ...result, report };
}
