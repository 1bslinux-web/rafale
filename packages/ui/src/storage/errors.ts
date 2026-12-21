// errors.ts — storage failures reported by the stores, so the app can warn the user.
export type StorageErrorListener = (error: unknown) => void;

const listeners = new Set<StorageErrorListener>();

/** Tells the app that a storage read or write failed. */
export function reportStorageError(error: unknown): void {
  for (const listener of listeners) listener(error);
}

/** Subscribes to storage failures; returns the unsubscribe function. */
export function subscribeStorageError(listener: StorageErrorListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
