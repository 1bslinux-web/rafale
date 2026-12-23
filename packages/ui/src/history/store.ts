// store.ts — the session history kept in the application storage (localStorage in the browser,
// a file in the app config folder on the desktop), with a tiny subscription API for React.
import { useSyncExternalStore } from 'react';
import { addSession, emptyHistory, normalizeHistory } from '@rafale/core';
import type { AddSessionExtras, AddSessionResult, HistoryData, SessionRecord } from '@rafale/core';
import { appStorage } from '../storage';
import { reportStorageError } from '../storage/errors';
import type { KeyValueStorage } from '../storage';

export const HISTORY_KEY = 'rafale:history:v1';
/** Copy of a history document that could not be parsed, kept before the next save. */
export const HISTORY_BACKUP_KEY = 'rafale:history:v1.corrupt';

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

export function createHistoryStore(storage: KeyValueStorage | null = appStorage()): HistoryStore {
  let data: HistoryData | null = null;
  const listeners = new Set<() => void>();

  const load = (): HistoryData => {
    if (data !== null) return data;
    let raw: string | null = null;
    try {
      raw = storage?.getItem(HISTORY_KEY) ?? null;
    } catch {
      raw = null;
    }
    if (raw === null) {
      data = emptyHistory();
      return data;
    }
    try {
      data = normalizeHistory(JSON.parse(raw));
    } catch {
      // The document is unreadable: keep a copy for manual recovery; the next save replaces
      // the history key with a fresh document.
      try {
        storage?.setItem(HISTORY_BACKUP_KEY, raw);
      } catch {
        // Storage full or unavailable: the backup is best-effort, like every other write.
      }
      data = emptyHistory();
    }
    return data;
  };

  const save = (next: HistoryData) => {
    data = next;
    try {
      storage?.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch (error) {
      // Keep the history in memory for this session and let the app warn the user.
      reportStorageError(error);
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
let sharedBackend: KeyValueStorage | null = null;

/** The application-wide history store. */
export function historyStore(): HistoryStore {
  const current = appStorage();
  if (shared === null || sharedBackend !== current) {
    sharedBackend = current;
    shared = createHistoryStore(current);
  }
  return shared;
}

/** Current history; re-renders when a session is added. */
export function useHistory(store: HistoryStore = historyStore()): HistoryData {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/** A new, unique session id (timestamp prefix plus CSPRNG entropy). */
export function sessionId(now = Date.now()): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (typeof uuid === 'string' && uuid.length > 0) return `${now.toString(36)}-${uuid}`;
  return `${now.toString(36)}-${Math.floor(Math.random() * 0x100000).toString(36)}`;
}
