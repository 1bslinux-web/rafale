import { describe, expect, it } from 'vitest';
import {
  HISTORY_BACKUP_KEY,
  HISTORY_KEY,
  createHistoryStore,
  flowTrack,
  sessionId,
  trainingTrack,
} from '../src/index';
import type { SessionRecord } from '@rafale/core';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const record: SessionRecord = {
  id: 'a',
  mode: 'flow',
  track: 'flow:en:time:30',
  layoutId: 'en-US',
  startedAt: 1,
  durationMs: 30_000,
  wpm: 42,
  accuracy: 97,
  chars: 210,
  errors: 3,
};

describe('history store', () => {
  it('persists sessions and notifies listeners', () => {
    const storage = memoryStorage();
    const store = createHistoryStore(storage);
    let calls = 0;
    store.subscribe(() => calls++);
    const res = store.record(record);
    expect(res.isBest).toBe(true);
    expect(calls).toBe(1);
    expect(JSON.parse(storage.map.get(HISTORY_KEY)!).sessions).toHaveLength(1);
    expect(createHistoryStore(storage).get().sessions[0]?.wpm).toBe(42);
  });

  it('survives damaged storage, exports, imports and clears', () => {
    const storage = memoryStorage();
    storage.setItem(HISTORY_KEY, '{not json');
    const store = createHistoryStore(storage);
    expect(store.get().sessions).toEqual([]);
    store.record(record);
    const backup = store.exportJson();
    store.clear();
    expect(store.get().sessions).toEqual([]);
    expect(store.importJson('{"version":7}')).toBe(false);
    expect(store.importJson(backup)).toBe(true);
    expect(store.get().sessions).toHaveLength(1);
  });

  it('keeps the unreadable history before a fresh save replaces it', () => {
    const storage = memoryStorage();
    storage.setItem(HISTORY_KEY, '{not json');
    const store = createHistoryStore(storage);
    expect(store.get().sessions).toEqual([]);
    expect(storage.getItem(HISTORY_BACKUP_KEY)).toBe('{not json');
    store.record(record);
    expect(storage.getItem(HISTORY_BACKUP_KEY)).toBe('{not json');
    expect(JSON.parse(storage.getItem(HISTORY_KEY)!).sessions).toHaveLength(1);
  });

  it('names tracks and session ids', () => {
    expect(trainingTrack('tr-Q', 'home', 2)).toBe('training:tr-Q:home:2');
    expect(flowTrack('en', { mode: 'time', durationSec: 60, punctuation: true })).toBe('flow:en:time:60:p');
    expect(flowTrack('fr', { mode: 'quote' })).toBe('flow:fr:quote');
    expect(flowTrack('fr', { mode: 'quote' }, { quoteId: 'fr-3', layoutId: 'fr-FR' })).toBe('flow:fr:quote:fr-3:fr-FR');
    expect(flowTrack('en', { mode: 'words', wordCount: 25, wordSet: 'extended' }, { layoutId: 'en-US' })).toBe(
      'flow:en:words:25:ext:en-US',
    );
    expect(flowTrack('fr', { mode: 'custom', customText: 'x' })).toMatch(/^flow:custom:/);
    expect(sessionId(1000)).toMatch(/^rs-/);
  });
});
