// best.ts — arcade best scores per game mode and difficulty, in the application storage.
// Damaged or hand-edited records are ignored safely; without storage it works in memory.
import type { ArcadeDifficulty, ArcadeGameMode } from '@rafale/core';
import { appStorage } from '../storage';
import { reportStorageError } from '../storage/errors';
import type { KeyValueStorage } from '../storage';

export const ARCADE_BEST_KEY = 'rafale:arcade:best:v1';

export type ArcadeBestTable = Readonly<Record<string, number>>;

const ID_PATTERN = /^(campaign|endless):(easy|normal|hard)$/;

export function arcadeBestId(mode: ArcadeGameMode, difficulty: ArcadeDifficulty): string {
  return `${mode}:${difficulty}`;
}

/** Validates an untrusted arcade best table, keeping only known mode/difficulty keys. */
export function normalizeArcadeBest(raw: unknown): ArcadeBestTable {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!ID_PATTERN.test(id)) continue;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) continue;
    out[id] = Math.floor(value);
  }
  return out;
}

/** Reads the stored table; keeps only valid ids with finite, non-negative integer scores. */
export function loadArcadeBest(storage: KeyValueStorage | null = appStorage()): ArcadeBestTable {
  if (storage === null) return {};
  let raw: string | null = null;
  try {
    raw = storage.getItem(ARCADE_BEST_KEY);
  } catch {
    return {};
  }
  if (raw === null) return {};
  try {
    return normalizeArcadeBest(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveArcadeBest(table: ArcadeBestTable, storage: KeyValueStorage | null = appStorage()): void {
  const clean = normalizeArcadeBest(table);
  try {
    storage?.setItem(ARCADE_BEST_KEY, JSON.stringify(clean));
  } catch (error) {
    reportStorageError(error);
  }
}

export function clearArcadeBest(storage: KeyValueStorage | null = appStorage()): void {
  try {
    storage?.removeItem(ARCADE_BEST_KEY);
  } catch (error) {
    reportStorageError(error);
  }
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
  storage: KeyValueStorage | null = appStorage(),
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
  } catch (error) {
    reportStorageError(error);
  }
  return { best: value, isRecord: true, table: next };
}
