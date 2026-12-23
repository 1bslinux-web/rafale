// texts.ts — texts brought to the copy desk, kept for later (the last 12, newest first).
import { useSyncExternalStore } from 'react';
import { textId } from '@rafale/core';
import type { CleanKind } from '@rafale/core';
import { appStorage } from '../storage';
import { reportStorageError } from '../storage/errors';
import type { KeyValueStorage } from '../storage';

export const TEXTS_KEY = 'rafale:texts:v1';
export const MAX_SAVED_TEXTS = 12;

export interface SavedText {
  id: string;
  title: string;
  text: string;
  kind: CleanKind;
  addedAt: number;
}

function isSavedText(v: unknown): v is SavedText {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    typeof o.title === 'string' &&
    typeof o.text === 'string' &&
    o.text.length > 0 &&
    (o.kind === 'prose' || o.kind === 'code') &&
    typeof o.addedAt === 'number'
  );
}

export function normalizeTexts(raw: unknown): SavedText[] {
  return Array.isArray(raw) ? raw.filter(isSavedText).slice(0, MAX_SAVED_TEXTS) : [];
}

export interface TextStore {
  list(): readonly SavedText[];
  /** Adds a text (or moves it to the top if the same text is already saved). */
  save(entry: { title: string; text: string; kind: CleanKind }, now?: number): SavedText;
  remove(id: string): void;
  subscribe(listener: () => void): () => void;
}

export function createTextStore(storage: KeyValueStorage | null = appStorage()): TextStore {
  let cache: SavedText[] | null = null;
  const listeners = new Set<() => void>();
  const load = (): SavedText[] => {
    if (cache !== null) return cache;
    try {
      cache = normalizeTexts(JSON.parse(storage?.getItem(TEXTS_KEY) ?? '[]'));
    } catch {
      cache = [];
    }
    return cache;
  };
  const write = (next: SavedText[]) => {
    cache = next;
    try {
      storage?.setItem(TEXTS_KEY, JSON.stringify(next));
    } catch (error) {
      // Storage full or unavailable: keep the list in memory and warn the user.
      reportStorageError(error);
    }
    listeners.forEach((l) => l());
  };
  return {
    list: load,
    save(entry, now = Date.now()) {
      const id = textId(entry.text);
      const saved: SavedText = { id, title: entry.title, text: entry.text, kind: entry.kind, addedAt: now };
      write([saved, ...load().filter((s) => s.id !== id)].slice(0, MAX_SAVED_TEXTS));
      return saved;
    },
    remove(id) {
      write(load().filter((s) => s.id !== id));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

let shared: TextStore | null = null;
let sharedBackend: KeyValueStorage | null = null;
export function textStore(): TextStore {
  const current = appStorage();
  if (shared === null || sharedBackend !== current) {
    sharedBackend = current;
    shared = createTextStore(current);
  }
  return shared;
}

export function useSavedTexts(store: TextStore = textStore()): readonly SavedText[] {
  return useSyncExternalStore(store.subscribe, store.list, store.list);
}

/** A title from a file name ("notes.md" → "notes") or the first words of the text. */
export function titleFor(text: string, fileName?: string): string {
  if (fileName !== undefined && fileName.length > 0) return fileName.replace(/\.[^.]+$/, '');
  const firstLine = text.trim().split('\n')[0] ?? '';
  const words = firstLine.split(/\s+/).slice(0, 6).join(' ');
  return words.length > 48 ? `${words.slice(0, 47)}…` : words;
}
