// best.ts — arcade best scores per game mode and difficulty, stored in localStorage.
// Damaged or hand-edited records are ignored safely; without storage it works in memory.
import type { ArcadeDifficulty, ArcadeGameMode } from '@rafale/core';

export const ARCADE_BEST_KEY = 'rafale:arcade:best:v1';

export type ArcadeBestTable = Readonly<Record<string, number>>;

const ID_PATTERN = /^(campaign|endless):(easy|normal|hard)$/;

export function arcadeBestId(mode: ArcadeGameMode, difficulty: ArcadeDifficulty): string {
  return `${mode}:${difficulty}`;
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** Reads the stored table; keeps only valid ids with finite, non-negative integer scores. */
export function loadArcadeBest(storage: Storage | null = defaultStorage()): ArcadeBestTable {
  if (storage === null) return {};
  let raw: string | null = null;
  try {
    raw = storage.getItem(ARCADE_BEST_KEY);
  } catch {
    return {};
  }
  if (raw === null) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
  const out: Record<string, number> = {};
  for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (!ID_PATTERN.test(id)) continue;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) continue;
    out[id] = Math.floor(value);
  }
  return out;
}

export function getArcadeBest(table: ArcadeBestTable, id: string): number {
  return table[id] ?? 0;
}

export interface ArcadeRecordResult {
  /** Best score after recording. */
  best: number;
  /** True when the score beat the previous best. */
  isRecord: boolean;
  table: ArcadeBestTable;
}

/** Records a final score; writes it when it beats the previous best. */
export function recordArcadeScore(
  id: string,
  score: number,
  storage: Storage | null = defaultStorage(),
): ArcadeRecordResult {
  const table = loadArcadeBest(storage);
  const previous = getArcadeBest(table, id);
  const value = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  if (!ID_PATTERN.test(id) || value <= previous) {
    return { best: previous, isRecord: false, table };
  }
  const next = { ...table, [id]: value };
  try {
    storage?.setItem(ARCADE_BEST_KEY, JSON.stringify(next));
  } catch {
    // quota or private mode: the score still counts for this session
  }
  return { best: value, isRecord: true, table: next };
}
