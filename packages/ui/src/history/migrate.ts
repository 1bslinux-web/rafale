// migrate.ts — carries v0.4 records over to the tracks v0.5 looks them up by. v0.5.0 added the
// keyboard layout to Flow tracks and widened the id of custom texts, so older bests and ghosts
// were still stored but never found. The document stays at version 1: v0.5.0 replaces a history
// with a version it does not know, so a newer number would cost anyone who goes back everything.
import { legacyTextId, splitTextParts, textId } from '@rafale/core';
import type { HistoryData, PersonalBest, SessionRecord, StoredGhost } from '@rafale/core';

const OLD_TEST = /^flow:(?!custom:)[^:]+:(?:time|words):\d+(?::(?:pn|p|n))?$/;
const OLD_CUSTOM = /^flow:custom:([0-9a-z]+)$/;
const CUSTOM_LESSON = /^(training:[^:]+:custom:)([0-9a-z]+)$/;

function betterBest(next: PersonalBest, current: PersonalBest | undefined): boolean {
  if (current === undefined) return true;
  if ((next.stars ?? 0) !== (current.stars ?? 0)) return (next.stars ?? 0) > (current.stars ?? 0);
  return next.wpm > current.wpm;
}

function bestOf(session: SessionRecord): PersonalBest {
  const best: PersonalBest = { wpm: session.wpm, accuracy: session.accuracy, at: session.startedAt };
  if (session.stars !== undefined) best.stars = session.stars;
  return best;
}

/**
 * Renames old tracks and keeps the better record when the new track already has one. Records that
 * cannot be placed (their layout or their text is unknown) stay where they are. Returns the same
 * object when there is nothing to do.
 */
export function migrateTracks(data: HistoryData, texts: readonly string[]): HistoryData {
  const ids = new Map<string, string>();
  for (const text of texts) {
    // Flow types the split parts, which are trimmed. Longer texts are tracked part by part since
    // v0.5; the old record covers the whole text.
    const parts = splitTextParts(text);
    if (parts.length === 1) ids.set(legacyTextId(text), textId(parts[0]!));
  }

  const isOld = (track: string): boolean =>
    OLD_TEST.test(track) ||
    ids.has(OLD_CUSTOM.exec(track)?.[1] ?? '') ||
    ids.has(CUSTOM_LESSON.exec(track)?.[2] ?? '');
  const renamed = (track: string, layoutId: string): string => {
    const custom = OLD_CUSTOM.exec(track);
    if (custom !== null) return `flow:custom:${ids.get(custom[1]!)!}:${layoutId}`;
    const lesson = CUSTOM_LESSON.exec(track);
    if (lesson !== null) return `${lesson[1]!}${ids.get(lesson[2]!)!}`;
    return `${track}:${layoutId}`;
  };

  const old = new Map<string, SessionRecord[]>();
  for (const s of data.sessions) {
    if (isOld(s.track)) old.set(s.track, [...(old.get(s.track) ?? []), s]);
  }
  /** The new track of a record: through its own session, or the only layout ever used. */
  const place = (track: string, isRun: (s: SessionRecord) => boolean): string | null => {
    if (!isOld(track)) return null;
    if (CUSTOM_LESSON.test(track)) return renamed(track, '');
    const sessions = old.get(track) ?? [];
    const layouts = new Set(sessions.map((s) => s.layoutId));
    const layoutId = sessions.find(isRun)?.layoutId ?? (layouts.size === 1 ? [...layouts][0] : undefined);
    return layoutId === undefined ? null : renamed(track, layoutId);
  };

  let changed = old.size > 0;
  const bests: Record<string, PersonalBest> = { ...data.bests };
  const offer = (track: string, best: PersonalBest) => {
    if (betterBest(best, bests[track])) bests[track] = best;
  };
  for (const [track, best] of Object.entries(data.bests)) {
    const target = place(track, (s) => s.startedAt === best.at);
    if (target === null) continue;
    delete bests[track];
    offer(target, best);
    changed = true;
  }
  // The stored best covers one layout; the sessions give every other layout its own.
  for (const s of [...old.values()].flat()) offer(renamed(s.track, s.layoutId), bestOf(s));

  const ghosts: Record<string, StoredGhost> = { ...data.ghosts };
  for (const [track, ghost] of Object.entries(data.ghosts)) {
    const target = place(track, (s) => s.wpm === ghost.wpm && s.accuracy === ghost.accuracy);
    if (target === null) continue;
    delete ghosts[track];
    if (ghost.wpm > (ghosts[target]?.wpm ?? 0)) ghosts[target] = ghost;
    changed = true;
  }

  if (!changed) return data;
  const sessions = data.sessions.map((s) => (isOld(s.track) ? { ...s, track: renamed(s.track, s.layoutId) } : s));
  return { ...data, sessions, bests, ghosts };
}
