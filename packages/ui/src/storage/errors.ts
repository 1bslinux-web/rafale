// errors.ts — storage failures reported by the stores, so the app can warn the user.
export type StorageErrorListener = (error: unknown) => void;

const listeners = new Set<StorageErrorListener>();
/** Failures reported while nobody listens: the files are read before the interface mounts. */
const MAX_UNHEARD = 20;
let unheard: unknown[] = [];

/** A data file could not be used: it was renamed to `keptAs` and a new one is started. */
export class StoreSetAsideError extends Error {
  constructor(
    readonly store: string,
    readonly keptAs: string,
  ) {
    super(`store ${store} could not be used and was kept as ${keptAs}`);
    this.name = 'StoreSetAsideError';
  }
}

/** A data file could not be opened or set aside: nothing is written to it in this run. */
export class StoreLockedError extends Error {
  constructor(
    readonly store: string,
    cause?: unknown,
  ) {
    super(`store ${store} is not available; changes stay in memory (${String(cause)})`);
    this.name = 'StoreLockedError';
  }
}

/** Tells the app that a storage read or write failed. */
export function reportStorageError(error: unknown): void {
  if (listeners.size === 0) {
    if (unheard.length < MAX_UNHEARD) unheard.push(error);
    return;
  }
  for (const listener of listeners) listener(error);
}

/** Subscribes to storage failures (including those nobody heard yet); returns the unsubscribe function. */
export function subscribeStorageError(listener: StorageErrorListener): () => void {
  listeners.add(listener);
  const missed = unheard;
  unheard = [];
  for (const error of missed) listener(error);
  return () => {
    listeners.delete(listener);
  };
}
