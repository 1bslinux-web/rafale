// store.ts — the session history kept in local storage (inside the app's own data folder on
// the desktop), with a tiny subscription API for React.
import { useSyncExternalStore } from 'react';
import { addSession, emptyHistory, normalizeHistory } from '@rafale/core';
import type { AddSessionExtras, AddSessionResult, HistoryData, SessionRecord } from '@rafale/core';

export const HISTORY_KEY = 'rafale:history:v1';

export interface HistoryStore {
  get(): HistoryData;
  /** Adds a finished session; returns the previous best of its track. */
  record(record: SessionRecord, extras?: AddSessionExtras): AddSessionResult;
  subscribe(listener: () => void): () => void;
  /** Forgets everything. */
  clear(): void;
  /** The whole history as JSON, for a backup file. */
  exportJson(): string;
  /** Replaces the history with a backup; returns false when the file is not a Rafale history. */
  importJson(json: string): boolean;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createHistoryStore(storage: StorageLike | null = defaultStorage()): HistoryStore {
  let data: HistoryData | null = null;
  const listeners = new Set<() => void>();

  const load = (): HistoryData => {
    if (data !== null) return data;
    try {
      const raw = storage?.getItem(HISTORY_KEY);
      data = raw ? normalizeHistory(JSON.parse(raw)) : emptyHistory();
    } catch {
      data = emptyHistory();
    }
    return data;
  };

  const save = (next: HistoryData) => {
    data = next;
    try {
      storage?.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Storage full or unavailable: keep the history in memory for this session.
    }
    for (const l of listeners) l();
  };

  return {
    get: load,
    record(record, extras) {
      const result = addSession(load(), record, extras);
      save(result.data);
      return result;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    clear() {
      try {
        storage?.removeItem(HISTORY_KEY);
      } catch {
        // ignore
      }
      save(emptyHistory());
    },
    exportJson() {
      return JSON.stringify(load(), null, 1);
    },
    importJson(json) {
      try {
        const parsed: unknown = JSON.parse(json);
        if (typeof parsed !== 'object' || parsed === null || (parsed as { version?: unknown }).version !== 1) return false;
        save(normalizeHistory(parsed));
        return true;
      } catch {
        return false;
      }
    },
  };
}

let shared: HistoryStore | null = null;

/** The application-wide history store. */
export function historyStore(): HistoryStore {
  if (shared === null) shared = createHistoryStore();
  return shared;
}

/** Current history; re-renders when a session is added. */
export function useHistory(store: HistoryStore = historyStore()): HistoryData {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/** A new, unique session id. */
export function sessionId(now = Date.now()): string {
  return `${now.toString(36)}-${Math.floor(Math.random() * 0x100000).toString(36)}`;
}
