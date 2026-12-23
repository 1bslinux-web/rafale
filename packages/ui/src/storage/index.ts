// storage/index.ts — the single place where persisted documents reach a storage backend.
//
// In the browser (`pnpm dev:ui`) the backend is localStorage. The desktop app installs a
// file-backed store at startup (see apps/desktop/src/main.tsx) before rendering, so every
// store reads and writes its document in the app config folder instead.

import { StoreLockedError, StoreSetAsideError } from './errors';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function browserStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

let installed: KeyValueStorage | null = null;

/** The storage every store should use: the installed backend, else localStorage. */
export function appStorage(): KeyValueStorage | null {
  return installed ?? browserStorage();
}

/** Installs the application backend; `null` restores the localStorage default. */
export function setAppStorage(next: KeyValueStorage | null): void {
  installed = next;
}

/** Waits until the installed backend has written every queued document (no-op otherwise). */
export async function flushAppStorage(): Promise<void> {
  const backend = installed;
  if (backend !== null && backend instanceof Object && 'flush' in backend) {
    const flush = (backend as FileBackedStorage).flush;
    if (typeof flush === 'function') await flush.call(backend);
  }
}

/** A small in-memory storage, used as the desktop cache and in tests. */
export function createMemoryStorage(initial: Readonly<Record<string, string>> = {}): KeyValueStorage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

/** A stored document: its localStorage key and the file name it lives under on the desktop. */
export interface StoreFile {
  key: string;
  name: string;
  /** False when the contents are not a document this version knows: the file is set aside. */
  accepts?: (contents: string) => boolean;
}

/** The file operations the desktop shell provides (Tauri commands in the app). */
export interface FileStoreIO {
  read(name: string): Promise<string | null>;
  write(name: string, contents: string): Promise<void>;
  remove?(name: string): Promise<void>;
  /** Renames the file so it is kept; returns its new name, or null when there is no file. */
  setAside?(name: string): Promise<string | null>;
}

/** The shell marks files that can never be read (too large, not text) with this prefix. */
const UNREADABLE_PREFIX = 'unreadable:';

function isPermanentReadFailure(error: unknown): boolean {
  return (error instanceof Error ? error.message : String(error)).startsWith(UNREADABLE_PREFIX);
}

export interface FileBackedStorage extends KeyValueStorage {
  /** Resolves once every pending write has finished. */
  flush(): Promise<void>;
}

/**
 * Builds a synchronous cache over the desktop files. Each document is read once at startup;
 * if a file does not exist yet but localStorage has the key, that legacy value is used and
 * written to the file (migration). Writes are asynchronous, queued per file, and always carry
 * the latest value; a failed write is reported through `onError` and never thrown at callers.
 *
 * A file that can never be used (unreadable, or not accepted by its store) is set aside under
 * another name. A file that is only unavailable for now, or that cannot be set aside, is locked:
 * its document lives in memory for this run and the file is never written or removed.
 */
export async function openFileBackedStorage(
  files: readonly StoreFile[],
  io: FileStoreIO,
  legacy: KeyValueStorage | null = null,
  onError: (error: unknown) => void = () => {},
): Promise<FileBackedStorage> {
  const seed: Record<string, string> = {};
  const migrated: { name: string; key: string }[] = [];
  const locked = new Set<string>();

  const setAside = async (name: string, reason: unknown) => {
    try {
      if (io.setAside === undefined) throw reason;
      const keptAs = await io.setAside(name);
      if (keptAs !== null) onError(new StoreSetAsideError(name, keptAs));
    } catch (error) {
      locked.add(name);
      onError(new StoreLockedError(name, error));
    }
  };

  for (const file of files) {
    let fromFile: string | null = null;
    let readFailed = false;
    try {
      fromFile = await io.read(file.name);
    } catch (error) {
      readFailed = true;
      if (isPermanentReadFailure(error)) {
        await setAside(file.name, error);
      } else {
        locked.add(file.name);
        onError(new StoreLockedError(file.name, error));
      }
    }
    if (fromFile !== null && fromFile !== '' && file.accepts?.(fromFile) === false) {
      readFailed = true;
      fromFile = null;
      await setAside(file.name, new Error(`store ${file.name} is not a document of this version`));
    }
    if (fromFile !== null && fromFile !== '') {
      seed[file.key] = fromFile;
      continue;
    }
    const legacyValue = readLegacy(legacy, file.key);
    if (legacyValue === null || file.accepts?.(legacyValue) === false) continue;
    seed[file.key] = legacyValue;
    // Never migrate over a file that exists but could not be read.
    if (!readFailed) migrated.push({ name: file.name, key: file.key });
  }

  const memory = createMemoryStorage(seed);
  const names = new Map(files.map((file) => [file.key, file.name]));
  const pending = new Map<string, string | null>();
  const writing = new Set<string>();
  const idle: (() => void)[] = [];
  let active = 0;

  const schedule = (name: string, contents: string | null) => {
    if (locked.has(name)) return;
    pending.set(name, contents);
    if (writing.has(name)) return;
    writing.add(name);
    active++;
    void (async () => {
      while (pending.has(name)) {
        const next = pending.get(name)!;
        pending.delete(name);
        try {
          if (next === null) {
            if (io.remove !== undefined) await io.remove(name);
            else await io.write(name, '');
          } else {
            await io.write(name, next);
          }
        } catch (error) {
          onError(error);
        }
      }
      writing.delete(name);
      active--;
      if (active === 0) for (const resolve of idle.splice(0)) resolve();
    })();
  };

  const storage: FileBackedStorage = {
    getItem: (key) => memory.getItem(key),
    setItem: (key, value) => {
      memory.setItem(key, value);
      const name = names.get(key);
      if (name !== undefined) schedule(name, value);
    },
    removeItem: (key) => {
      memory.removeItem(key);
      const name = names.get(key);
      if (name !== undefined) schedule(name, null);
    },
    flush: async () => {
      while (active > 0) await new Promise<void>((resolve) => idle.push(resolve));
    },
  };

  for (const item of migrated) schedule(item.name, memory.getItem(item.key) ?? '');
  return storage;
}

function readLegacy(legacy: KeyValueStorage | null, key: string): string | null {
  try {
    return legacy?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
