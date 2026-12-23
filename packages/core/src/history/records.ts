// records.ts — the long-term history: finished sessions, per-key statistics, personal bests and
// the ghost of the best run of every track. Pure data in, new data out; storage lives in the UI.
import type { StarCount } from '../lesson/types';
import { mergeBigramStats, mergeKeyStats } from './analysis';
import type { KeyStat, StumbleReport } from './analysis';
import { decodeMarks, encodeMarks, isBetterGhost } from './ghost';
import type { GhostRun } from './ghost';

export type SessionMode = 'training' | 'flow' | 'survival' | 'zen' | 'arcade';
export const SESSION_MODES: readonly SessionMode[] = ['training', 'flow', 'survival', 'zen', 'arcade'];

export interface SessionRecord {
  id: string;
  mode: SessionMode;
  /**
   * What the session can be compared with: the same lesson, the same test settings and so on,
   * e.g. "training:tr-Q:home:3" or "flow:en:time:30". Bests and ghosts are kept per track.
   */
  track: string;
  layoutId: string;
  /** Epoch milliseconds. */
  startedAt: number;
  durationMs: number;
  wpm: number;
  accuracy: number;
  /** Characters typed correctly. */
  chars: number;
  errors: number;
  /** Training lessons. */
  stars?: StarCount;
  /** Survival (words) and Arcade (points). */
  score?: number;
  /** Training lessons. */
  lesson?: { courseId: string; lessonId: number };
}

export interface PersonalBest {
  wpm: number;
  accuracy: number;
  score?: number;
  stars?: StarCount;
  at: number;
}

export interface StoredGhost {
  /** Delta-encoded marks (see encodeMarks). */
  d: number[];
  wpm: number;
  accuracy: number;
  at: number;
  /** Last time this ghost was updated or raced (for LRU eviction). */
  usedAt?: number;
}

export interface HistoryData {
  version: 1;
  /** Oldest first. */
  sessions: SessionRecord[];
  /** Per layout id, per character. */
  keyStats: Record<string, Record<string, KeyStat>>;
  /** Per layout id, per 2-character pair (bigram). */
  bigramStats?: Record<string, Record<string, KeyStat>>;
  bests: Record<string, PersonalBest>;
  ghosts: Record<string, StoredGhost>;
}

export const MAX_SESSIONS = 1000;
export const MAX_GHOSTS = 80;

export function emptyHistory(): HistoryData {
  return { version: 1, sessions: [], keyStats: {}, bests: {}, ghosts: {} };
}

export interface AddSessionExtras {
  /** Analysis of the session's keystrokes, merged into the per-key statistics. */
  report?: StumbleReport;
  /** Ghost of this run; kept when it beats the stored one. */
  ghost?: GhostRun;
}

export interface AddSessionResult {
  data: HistoryData;
  /** Best of the track before this session (undefined for a first attempt). */
  previousBest: PersonalBest | undefined;
  /** True when this session set a new best. */
  isBest: boolean;
}

/** Is `next` a better result than `best` for this mode? */
function beats(mode: SessionMode, next: SessionRecord, best: PersonalBest | undefined): boolean {
  if (best === undefined) return true;
  if (mode === 'survival' || mode === 'arcade') return (next.score ?? 0) > (best.score ?? 0);
  if (mode === 'training' && (next.stars ?? 0) !== (best.stars ?? 0)) return (next.stars ?? 0) > (best.stars ?? 0);
  return next.wpm > best.wpm;
}

export function addSession(data: HistoryData, record: SessionRecord, extras: AddSessionExtras = {}): AddSessionResult {
  const previousBest = data.bests[record.track];
  const isBest = record.mode !== 'zen' && beats(record.mode, record, previousBest);

  const sessions = [...data.sessions, record];
  if (sessions.length > MAX_SESSIONS) sessions.splice(0, sessions.length - MAX_SESSIONS);

  const bests = { ...data.bests };
  if (isBest) {
    const best: PersonalBest = { wpm: record.wpm, accuracy: record.accuracy, at: record.startedAt };
    if (record.score !== undefined) best.score = record.score;
    // A lesson keeps its highest star count even when a later, faster run earned fewer.
    const stars = Math.max(record.stars ?? 0, previousBest?.stars ?? 0) as StarCount;
    if (record.stars !== undefined || previousBest?.stars !== undefined) best.stars = stars;
    bests[record.track] = best;
  }

  let keyStats = data.keyStats;
  let bigramStats = data.bigramStats;
  if (extras.report !== undefined) {
    keyStats = {
      ...data.keyStats,
      [record.layoutId]: mergeKeyStats(data.keyStats[record.layoutId] ?? {}, extras.report),
    };
    if (extras.report.perBigram !== undefined && Object.keys(extras.report.perBigram).length > 0) {
      bigramStats = {
        ...(data.bigramStats ?? {}),
        [record.layoutId]: mergeBigramStats(data.bigramStats?.[record.layoutId] ?? {}, extras.report),
      };
    }
  }

  let ghosts = data.ghosts;
  if (extras.ghost !== undefined && extras.ghost.marks.length > 0) {
    const current = readGhost(data, record.track);
    if (isBetterGhost(extras.ghost, current)) {
      ghosts = {
        ...data.ghosts,
        [record.track]: {
          d: encodeMarks(extras.ghost.marks),
          wpm: extras.ghost.wpm,
          accuracy: extras.ghost.accuracy,
          at: extras.ghost.recordedAt,
          usedAt: extras.ghost.recordedAt,
        },
      };
      const tracks = Object.keys(ghosts);
      if (tracks.length > MAX_GHOSTS) {
        // Forget the least recently used ghosts first.
        const sorted = tracks.sort(
          (a, b) => (ghosts[a]?.usedAt ?? ghosts[a]?.at ?? 0) - (ghosts[b]?.usedAt ?? ghosts[b]?.at ?? 0),
        );
        ghosts = { ...ghosts };
        for (const t of sorted.slice(0, tracks.length - MAX_GHOSTS)) delete ghosts[t];
      }
    }
  }

  return {
    data: {
      version: 1,
      sessions,
      keyStats,
      ...(bigramStats !== undefined ? { bigramStats } : {}),
      bests,
      ghosts,
    },
    previousBest,
    isBest,
  };
}

export function readGhost(data: HistoryData, track: string): GhostRun | undefined {
  const g = data.ghosts[track];
  if (g === undefined) return undefined;
  return { marks: decodeMarks(g.d), wpm: g.wpm, accuracy: g.accuracy, recordedAt: g.at };
}

/** Best star count of every lesson typed on a layout, keyed "courseId:lessonId". */
export function lessonStars(data: HistoryData, layoutId: string): Map<string, StarCount> {
  const out = new Map<string, StarCount>();
  const prefix = `training:${layoutId}:`;
  for (const [track, best] of Object.entries(data.bests)) {
    if (!track.startsWith(prefix) || best.stars === undefined) continue;
    out.set(track.slice(prefix.length), best.stars);
  }
  return out;
}

export interface HistorySummary {
  sessions: number;
  totalMs: number;
  bestWpm: number;
  /** Average accuracy of the sessions in the period (100 without sessions). */
  accuracy: number;
  /** Consecutive days with practice, ending today or yesterday. */
  streakDays: number;
}

const DAY_MS = 86_400_000;

/** Local calendar day number, so a streak follows the typist's own midnight. */
export function dayNumber(epochMs: number, offsetMinutes?: number): number {
  if (offsetMinutes !== undefined) return Math.floor((epochMs - offsetMinutes * 60_000) / DAY_MS);
  const d = new Date(epochMs);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}

/** Total practice time (ms) recorded on the same local calendar day as `now`. */
export function todayPracticeMs(data: HistoryData, now: number): number {
  const today = dayNumber(now);
  let total = 0;
  for (const s of data.sessions) {
    if (dayNumber(s.startedAt) === today) total += s.durationMs;
  }
  return total;
}

export function summarize(data: HistoryData, now: number, sinceMs = 0): HistorySummary {
  let sessions = 0;
  let totalMs = 0;
  let bestWpm = 0;
  let accSum = 0;
  let accCount = 0;
  const days = new Set<number>();
  for (const s of data.sessions) {
    days.add(dayNumber(s.startedAt));
    if (s.startedAt < sinceMs) continue;
    sessions++;
    totalMs += s.durationMs;
    if (s.mode !== 'zen' && s.mode !== 'arcade') {
      if (s.wpm > bestWpm) bestWpm = s.wpm;
      accSum += s.accuracy;
      accCount++;
    }
  }
  let streak = 0;
  let day = dayNumber(now);
  if (!days.has(day)) day--;
  while (days.has(day)) {
    streak++;
    day--;
  }
  return {
    sessions,
    totalMs,
    bestWpm,
    accuracy: accCount > 0 ? accSum / accCount : 100,
    streakDays: streak,
  };
}

// ---- Validation of stored data ----

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function finite(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}

function normalizeSession(raw: unknown): SessionRecord | null {
  if (!isRecord(raw)) return null;
  const mode = raw.mode;
  if (typeof mode !== 'string' || !(SESSION_MODES as readonly string[]).includes(mode)) return null;
  if (typeof raw.id !== 'string' || typeof raw.track !== 'string' || typeof raw.layoutId !== 'string') return null;
  if (!finite(raw.startedAt) || !finite(raw.durationMs) || !finite(raw.wpm) || !finite(raw.accuracy)) return null;
  const out: SessionRecord = {
    id: raw.id,
    mode: mode as SessionMode,
    track: raw.track,
    layoutId: raw.layoutId,
    startedAt: raw.startedAt,
    durationMs: Math.max(0, raw.durationMs),
    wpm: Math.max(0, raw.wpm),
    accuracy: Math.min(100, Math.max(0, raw.accuracy)),
    chars: finite(raw.chars) ? Math.max(0, raw.chars) : 0,
    errors: finite(raw.errors) ? Math.max(0, raw.errors) : 0,
  };
  if (finite(raw.stars) && raw.stars >= 0 && raw.stars <= 3) out.stars = Math.trunc(raw.stars) as StarCount;
  if (finite(raw.score)) out.score = raw.score;
  if (isRecord(raw.lesson) && typeof raw.lesson.courseId === 'string' && finite(raw.lesson.lessonId)) {
    out.lesson = { courseId: raw.lesson.courseId, lessonId: raw.lesson.lessonId };
  }
  return out;
}

function normalizeKeyStat(raw: unknown): KeyStat | null {
  if (!isRecord(raw)) return null;
  const n = (v: unknown) => (finite(v) && v >= 0 ? v : 0);
  return { hits: n(raw.hits), samples: n(raw.samples), totalMs: n(raw.totalMs), misses: n(raw.misses) };
}

/** Turns stored (possibly damaged or older) data into valid history; unknown parts are dropped. */
export function normalizeHistory(raw: unknown): HistoryData {
  const data = emptyHistory();
  if (!isRecord(raw) || raw.version !== 1) return data;
  if (Array.isArray(raw.sessions)) {
    for (const s of raw.sessions) {
      const ok = normalizeSession(s);
      if (ok !== null) data.sessions.push(ok);
    }
    data.sessions.sort((a, b) => a.startedAt - b.startedAt);
    if (data.sessions.length > MAX_SESSIONS) data.sessions.splice(0, data.sessions.length - MAX_SESSIONS);
  }
  if (isRecord(raw.keyStats)) {
    for (const [layout, chars] of Object.entries(raw.keyStats)) {
      if (!isRecord(chars)) continue;
      const stats: Record<string, KeyStat> = {};
      for (const [ch, st] of Object.entries(chars)) {
        const ok = normalizeKeyStat(st);
        if (ok !== null) stats[ch] = ok;
      }
      data.keyStats[layout] = stats;
    }
  }
  if (isRecord(raw.bigramStats)) {
    const outBigrams: Record<string, Record<string, KeyStat>> = {};
    for (const [layout, pairs] of Object.entries(raw.bigramStats)) {
      if (!isRecord(pairs)) continue;
      const stats: Record<string, KeyStat> = {};
      for (const [pair, st] of Object.entries(pairs)) {
        if (pair.length !== 2 || /\s/.test(pair)) continue;
        const ok = normalizeKeyStat(st);
        if (ok !== null) stats[pair] = ok;
      }
      if (Object.keys(stats).length > 0) outBigrams[layout] = stats;
    }
    if (Object.keys(outBigrams).length > 0) data.bigramStats = outBigrams;
  }
  if (isRecord(raw.bests)) {
    for (const [track, b] of Object.entries(raw.bests)) {
      if (!isRecord(b) || !finite(b.wpm) || !finite(b.accuracy) || !finite(b.at)) continue;
      const best: PersonalBest = {
        wpm: Math.max(0, b.wpm),
        accuracy: Math.min(100, Math.max(0, b.accuracy)),
        at: b.at,
      };
      if (finite(b.score)) best.score = b.score;
      if (finite(b.stars) && b.stars >= 0 && b.stars <= 3) best.stars = Math.trunc(b.stars) as StarCount;
      data.bests[track] = best;
    }
  }
  if (isRecord(raw.ghosts)) {
    for (const [track, g] of Object.entries(raw.ghosts)) {
      if (!isRecord(g) || !Array.isArray(g.d) || !finite(g.wpm) || !finite(g.accuracy) || !finite(g.at)) continue;
      const d = g.d.filter(finite).map((v) => Math.max(0, v));
      if (d.length === 0) continue;
      data.ghosts[track] = {
        d,
        wpm: Math.max(0, g.wpm),
        accuracy: Math.min(100, Math.max(0, g.accuracy)),
        at: g.at,
        ...(finite(g.usedAt) ? { usedAt: g.usedAt } : {}),
      };
    }
    const tracks = Object.keys(data.ghosts);
    if (tracks.length > MAX_GHOSTS) {
      const sorted = tracks.sort(
        (a, b) => (data.ghosts[a]?.usedAt ?? data.ghosts[a]?.at ?? 0) - (data.ghosts[b]?.usedAt ?? data.ghosts[b]?.at ?? 0),
      );
      for (const t of sorted.slice(0, tracks.length - MAX_GHOSTS)) delete data.ghosts[t];
    }
  }
  return data;
}
