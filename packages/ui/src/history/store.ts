// store.ts — the session history kept in the application storage (localStorage in the browser,
// a file in the app config folder on the desktop), with a tiny subscription API for React.
import { useSyncExternalStore } from 'react';
import { addSession, emptyHistory, normalizeHistory } from '@rafale/core';
import type { AddSessionExtras, AddSessionResult, HistoryData, SessionRecord } from '@rafale/core';
import { appStorage } from '../storage';
import { StoreLockedError, StoreSetAsideError, reportStorageError } from '../storage/errors';
import type { KeyValueStorage } from '../storage';
import { isHistoryDocument, isHistoryExport } from './document';
import { migrateTracks } from './migrate';
import { createTextStore } from './texts';

export const HISTORY_KEY = 'rafale:history:v1';
/** Copy of a history document this version cannot use, kept before the next save. */
export const HISTORY_BACKUP_KEY = 'rafale:history:v1.corrupt';

/** Earlier copies are never replaced: a second one goes to `<key>.2`, and so on. */
const MAX_BACKUPS = 9;

/** Copies an unusable document to the first free backup key; returns that key, or null. */
function keepCopy(storage: KeyValueStorage, raw: string): string | null {
  try {
    for (let n = 1; n <= MAX_BACKUPS; n++) {
      const key = n === 1 ? HISTORY_BACKUP_KEY : `${HISTORY_BACKUP_KEY}.${n}`;
      const existing = storage.getItem(key);
      if (existing === raw) return key;
      if (existing !== null) continue;
      storage.setItem(key, raw);
      return key;
    }
  } catch {
    // Storage full or unavailable: there is no copy.
  }
  return null;
}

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
  /** True when the stored document is unusable and could not be copied: it is never replaced. */
  let locked = false;
  const listeners = new Set<() => void>();

  /** Parses a checked document and brings its records up to date. */
  const read = (json: string): HistoryData =>
    migrateTracks(
      normalizeHistory(JSON.parse(json)),
      createTextStore(storage).list().map((saved) => saved.text),
    );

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
    if (isHistoryDocument(raw)) {
      data = read(raw);
      return data;
    }
    // Damaged, or written by another version: keep a copy; the next save starts a new document.
    const keptAs = storage === null ? null : keepCopy(storage, raw);
    locked = keptAs === null;
    const notice = keptAs === null ? new StoreLockedError('history') : new StoreSetAsideError('history', keptAs);
    // The first read may happen while a component renders, so the warning waits for the next task.
    queueMicrotask(() => reportStorageError(notice));
    data = emptyHistory();
    return data;
  };

  const save = (next: HistoryData) => {
    data = next;
    try {
      if (!locked) storage?.setItem(HISTORY_KEY, JSON.stringify(next));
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
      load();
      try {
        if (!locked) storage?.removeItem(HISTORY_KEY);
      } catch {
        // ignore
      }
      save(emptyHistory());
    },
    exportJson() {
      return JSON.stringify(load(), null, 1);
    },
    importJson(json) {
      if (!isHistoryExport(json)) return false;
      load();
      save(read(json));
      return true;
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
