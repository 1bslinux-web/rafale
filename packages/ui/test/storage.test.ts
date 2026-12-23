import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_BEST_KEY } from '../src/arcade/best';
import { HISTORY_KEY, createHistoryStore } from '../src/history/store';
import { STORAGE_KEY, defaultSettings, loadSettings, saveSettings } from '../src/settings';
import { StoreLockedError, StoreSetAsideError } from '../src/storage/errors';
import { appStorage, createMemoryStorage, flushAppStorage, openFileBackedStorage, setAppStorage } from '../src/storage';

const FILES = [
  { key: STORAGE_KEY, name: 'settings' },
  { key: HISTORY_KEY, name: 'history' },
];

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function memoryIO(initial: Record<string, string> = {}) {
  const files = new Map<string, string>(Object.entries(initial));
  const writes: { name: string; contents: string }[] = [];
  return {
    files,
    writes,
    io: {
      read: async (name: string) => files.get(name) ?? null,
      write: async (name: string, contents: string) => {
        writes.push({ name, contents });
        files.set(name, contents);
      },
    },
  };
}

function legacyStorage(initial: Record<string, string> = {}): KeyValueStorageLike {
  return createMemoryStorage(initial);
}

interface KeyValueStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

afterEach(() => {
  setAppStorage(null);
  localStorage.clear();
});

describe('appStorage', () => {
  it('uses the browser storage until a backend is installed', () => {
    localStorage.setItem(STORAGE_KEY, '{"from":"local"}');
    expect(appStorage()?.getItem(STORAGE_KEY)).toBe('{"from":"local"}');

    setAppStorage(createMemoryStorage({ [STORAGE_KEY]: '{"from":"file"}' }));
    expect(appStorage()?.getItem(STORAGE_KEY)).toBe('{"from":"file"}');

    setAppStorage(null);
    expect(appStorage()?.getItem(STORAGE_KEY)).toBe('{"from":"local"}');
  });
});

describe('createMemoryStorage', () => {
  it('reads, writes and removes keys without mutating the seed', () => {
    const seed = { a: '1' };
    const storage = createMemoryStorage(seed);
    expect(storage.getItem('a')).toBe('1');
    expect(storage.getItem('missing')).toBeNull();

    storage.setItem('b', '2');
    expect(storage.getItem('b')).toBe('2');
    storage.removeItem('a');
    expect(storage.getItem('a')).toBeNull();
    expect(seed).toEqual({ a: '1' });
  });
});

describe('openFileBackedStorage', () => {
  it('loads stored documents from their files', async () => {
    const { io } = memoryIO({ settings: '{"locale":"tr"}', history: '{"version":1,"sessions":[]}' });
    const storage = await openFileBackedStorage(FILES, io, legacyStorage());
    expect(storage.getItem(STORAGE_KEY)).toBe('{"locale":"tr"}');
    expect(storage.getItem(HISTORY_KEY)).toBe('{"version":1,"sessions":[]}');
  });

  it('migrates a value that only exists in the legacy storage and persists it', async () => {
    const { io, files } = memoryIO();
    const legacy = legacyStorage({ [STORAGE_KEY]: '{"locale":"fr"}' });
    const storage = await openFileBackedStorage(FILES, io, legacy);

    expect(storage.getItem(STORAGE_KEY)).toBe('{"locale":"fr"}');
    expect(storage.getItem(HISTORY_KEY)).toBeNull();
    await storage.flush();

    expect(files.get('settings')).toBe('{"locale":"fr"}');
    expect(files.has('history')).toBe(false);
  });

  it('keeps the file value when the legacy storage also has the key', async () => {
    const { io, writes } = memoryIO({ settings: '{"from":"file"}' });
    const legacy = legacyStorage({ [STORAGE_KEY]: '{"from":"legacy"}' });
    const storage = await openFileBackedStorage(FILES, io, legacy);

    expect(storage.getItem(STORAGE_KEY)).toBe('{"from":"file"}');
    await storage.flush();
    expect(writes).toHaveLength(0);
  });

  it('writes changes to the matching file, keeping order when a write is in flight', async () => {
    const { io } = memoryIO();
    const gates: Deferred<void>[] = [];
    const written: { name: string; contents: string }[] = [];
    const gated = {
      read: io.read,
      write: (name: string, contents: string) => {
        written.push({ name, contents });
        const gate = deferred<void>();
        gates.push(gate);
        return gate.promise;
      },
    };
    const storage = await openFileBackedStorage(FILES, gated, legacyStorage());

    storage.setItem(STORAGE_KEY, 'first');
    storage.setItem(STORAGE_KEY, 'second');
    storage.setItem(HISTORY_KEY, 'history-1');
    expect(written).toEqual([{ name: 'settings', contents: 'first' }, { name: 'history', contents: 'history-1' }]);

    gates[0]!.resolve();
    gates[1]!.resolve();
    await Promise.resolve();
    await Promise.resolve();
    // The queued settings write carries the latest value, not the overwritten one.
    expect(written.slice(2)).toEqual([{ name: 'settings', contents: 'second' }]);
    gates[2]!.resolve();
    await storage.flush();
    expect(storage.getItem(STORAGE_KEY)).toBe('second');
  });

  it('reports a failed write through onError and still saves later changes', async () => {
    const errors: unknown[] = [];
    let attempts = 0;
    const saved = new Map<string, string>();
    const flaky = {
      read: async (name: string) => saved.get(name) ?? null,
      write: async (name: string, contents: string) => {
        attempts++;
        if (attempts === 1) throw new Error('disk full');
        saved.set(name, contents);
      },
    };
    const storage = await openFileBackedStorage(FILES, flaky, legacyStorage(), (error) => errors.push(error));

    storage.setItem(STORAGE_KEY, 'one');
    await storage.flush();
    expect(errors).toHaveLength(1);
    expect(saved.has('settings')).toBe(false);

    storage.setItem(STORAGE_KEY, 'two');
    await storage.flush();
    expect(saved.get('settings')).toBe('two');
    expect(errors).toHaveLength(1);
  });

  it('removes a key from memory and persists an empty document', async () => {
    const { io, files } = memoryIO({ settings: '{"locale":"tr"}' });
    const storage = await openFileBackedStorage(FILES, io, legacyStorage());

    storage.removeItem(STORAGE_KEY);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
    await storage.flush();
    expect(files.get('settings')).toBe('');
  });

  it('reports a read failure and falls back to the legacy value', async () => {
    const errors: unknown[] = [];
    const broken = {
      read: async () => {
        throw new Error('permission denied');
      },
      write: async () => {},
    };
    const legacy = legacyStorage({ [STORAGE_KEY]: '{"locale":"de"}' });
    const storage = await openFileBackedStorage(FILES, broken, legacy, (error) => errors.push(error));

    expect(storage.getItem(STORAGE_KEY)).toBe('{"locale":"de"}');
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('openFileBackedStorage with a file it cannot use', () => {
  /** A history file whose read fails (or succeeds) as told, with every file operation recorded. */
  function open(options: {
    read: () => Promise<string | null>;
    setAside?: () => Promise<string | null>;
    accepts?: (contents: string) => boolean;
  }) {
    const errors: unknown[] = [];
    const write = vi.fn(async (_name: string, _contents: string) => {});
    const remove = vi.fn(async (_name: string) => {});
    const setAside = vi.fn(options.setAside ?? (async () => 'history.unreadable-1.json'));
    const file = { key: HISTORY_KEY, name: 'history', ...(options.accepts ? { accepts: options.accepts } : {}) };
    const storage = openFileBackedStorage([file], { read: options.read, write, remove, setAside }, legacyStorage(), (e) =>
      errors.push(e),
    );
    return { storage, errors, write, remove, setAside };
  }
  const fails = (message: string) => () => Promise.reject(message);

  it('sets a permanently unreadable file aside and saves to a fresh one', async () => {
    const { storage, errors, write, setAside } = open({ read: fails('unreadable: store history is too large') });
    const opened = await storage;
    expect(setAside).toHaveBeenCalledWith('history');
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(StoreSetAsideError);
    expect(errors[0]).toMatchObject({ store: 'history', keptAs: 'history.unreadable-1.json' });
    opened.setItem(HISTORY_KEY, 'new');
    await opened.flush();
    expect(write).toHaveBeenCalledWith('history', 'new');
  });

  it('never overwrites a file that is only locked for now', async () => {
    const { storage, errors, write, remove, setAside } = open({ read: fails('could not read: sharing violation') });
    const opened = await storage;
    expect(setAside).not.toHaveBeenCalled();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(StoreLockedError);
    opened.setItem(HISTORY_KEY, 'new');
    expect(opened.getItem(HISTORY_KEY)).toBe('new');
    opened.removeItem(HISTORY_KEY);
    expect(opened.getItem(HISTORY_KEY)).toBeNull();
    await opened.flush();
    expect(write).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('never overwrites a file it could not set aside', async () => {
    const { storage, errors, write } = open({ read: fails('unreadable: not UTF-8'), setAside: fails('denied') });
    const opened = await storage;
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(StoreLockedError);
    opened.setItem(HISTORY_KEY, 'new');
    await opened.flush();
    expect(write).not.toHaveBeenCalled();
  });

  it('sets aside a file its store does not accept', async () => {
    const accepts = vi.fn(() => false);
    const { storage, errors, setAside } = open({ read: async () => '{"version":2}', accepts });
    const opened = await storage;
    expect(accepts).toHaveBeenCalledWith('{"version":2}');
    expect(setAside).toHaveBeenCalledTimes(1);
    expect(errors[0]).toBeInstanceOf(StoreSetAsideError);
    expect(opened.getItem(HISTORY_KEY)).toBeNull();
  });

  it('does not bring back a legacy value its store does not accept', async () => {
    const { io, files } = memoryIO();
    const legacy = legacyStorage({ [HISTORY_KEY]: '{not json' });
    const storage = await openFileBackedStorage([{ key: HISTORY_KEY, name: 'history', accepts: () => false }], io, legacy);
    await storage.flush();
    expect(storage.getItem(HISTORY_KEY)).toBeNull();
    expect(files.has('history')).toBe(false);
    expect(legacy.getItem(HISTORY_KEY)).toBe('{not json');
  });

  it('treats a missing or empty file as a first run', async () => {
    for (const contents of [null, '']) {
      const { storage, errors, setAside } = open({ read: async () => contents, accepts: () => false });
      await storage;
      expect(setAside).not.toHaveBeenCalled();
      expect(errors).toEqual([]);
    }
  });
});

describe('stores on an installed backend', () => {
  it('settings are saved to and loaded from the installed storage', () => {
    const memory = createMemoryStorage();
    setAppStorage(memory);
    const changed = { ...defaultSettings(), locale: 'tr' as const, speedUnit: 'cpm' as const };
    saveSettings(changed);

    expect(memory.getItem(STORAGE_KEY)).not.toBeNull();
    expect(loadSettings()).toEqual(changed);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('a new history store reads and writes the installed storage', () => {
    const memory = createMemoryStorage();
    setAppStorage(memory);
    const store = createHistoryStore();
    store.record({
      id: 's1',
      mode: 'training',
      track: 'training:en-US:home:0',
      layoutId: 'en-US',
      startedAt: 1000,
      durationMs: 20000,
      wpm: 40,
      accuracy: 97,
      chars: 66,
      errors: 1,
    });

    expect(memory.getItem(HISTORY_KEY)).not.toBeNull();
    expect(createHistoryStore().get().sessions).toHaveLength(1);
  });

  it('arcade bests use the installed storage by default', async () => {
    const { recordArcadeScore } = await import('../src/arcade/best');
    const memory = createMemoryStorage();
    setAppStorage(memory);
    const result = recordArcadeScore('endless:normal', 1200);
    expect(result.isRecord).toBe(true);
    expect(memory.getItem(ARCADE_BEST_KEY)).toContain('1200');
  });
});

describe('flushAppStorage', () => {
  it('waits for the queued writes of the installed file-backed backend', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let written = '';
    const storage = await openFileBackedStorage(FILES, {
      read: async () => null,
      write: async (_name, contents) => {
        await gate;
        written = contents;
      },
    });
    setAppStorage(storage);
    saveSettings({ ...defaultSettings(), locale: 'fr' });

    let flushed = false;
    const flushing = flushAppStorage().then(() => {
      flushed = true;
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(flushed).toBe(false);
    release();
    await flushing;
    expect(flushed).toBe(true);
    expect(JSON.parse(written).locale).toBe('fr');
  });

  it('is a no-op when no file-backed backend is installed', async () => {
    await expect(flushAppStorage()).resolves.toBeUndefined();
  });
});
