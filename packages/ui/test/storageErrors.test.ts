import { describe, expect, it } from 'vitest';
import { createHistoryStore } from '../src/history/store';
import { reportStorageError, subscribeStorageError } from '../src/storage/errors';

const record = {
  id: 'r1',
  mode: 'training' as const,
  track: 'training:test:home:1',
  layoutId: 'test',
  startedAt: 1_000,
  durationMs: 30_000,
  wpm: 40,
  accuracy: 97,
  chars: 120,
  errors: 2,
};

describe('storage error reporting', () => {
  it('notifies subscribers until they unsubscribe', () => {
    const seen: unknown[] = [];
    const unsubscribe = subscribeStorageError((error) => seen.push(error));
    reportStorageError(new Error('disk full'));
    expect(seen).toHaveLength(1);
    unsubscribe();
    reportStorageError(new Error('again'));
    expect(seen).toHaveLength(1);
  });

  it('keeps errors reported while nobody listens for the next subscriber', () => {
    subscribeStorageError(() => {})(); // forget what earlier tests left behind
    reportStorageError('one');
    reportStorageError('two');
    const first: unknown[] = [];
    const second: unknown[] = [];
    const stopFirst = subscribeStorageError((error) => first.push(error));
    const stopSecond = subscribeStorageError((error) => second.push(error));
    expect(first).toEqual(['one', 'two']);
    expect(second).toEqual([]);
    stopFirst();
    stopSecond();
  });

  it('reports a failed history save instead of swallowing it', () => {
    const seen: unknown[] = [];
    const unsubscribe = subscribeStorageError((error) => seen.push(error));
    const failing = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {},
    };
    const store = createHistoryStore(failing);
    store.record(record);
    unsubscribe();
    expect(seen).toHaveLength(1);
    expect(String((seen[0] as Error).message)).toBe('quota');
  });
});
