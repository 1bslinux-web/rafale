// practice-data.ts — lazy per-language loaders for bundled practice data (data/practice/*.json).
// Sources and licenses: data/practice/raw/README.md and THIRD-PARTY-NOTICES.md.
import { useEffect, useState } from 'react';
import type { PracticeCodeSnippet, PracticeQuote } from '@rafale/core';
import type { PracticeLanguageSource } from '@rafale/ui';
import languagesJson from '../../../data/practice/languages.json';

interface IndexJson {
  languages: Array<{ id: string; label: string }>;
}
interface WordSetJson {
  words: string[];
}
interface QuotesJson {
  quotes: PracticeQuote[];
}
interface CodeJson {
  snippets: PracticeCodeSnippet[];
}

export const practiceLanguageList: readonly { id: string; label: string }[] = (
  languagesJson as IndexJson
).languages;

const words1kLoaders: Record<string, () => Promise<WordSetJson>> = {
  tr: () => import('../../../data/practice/words/tr/1k.json') as Promise<WordSetJson>,
  en: () => import('../../../data/practice/words/en/1k.json') as Promise<WordSetJson>,
  fr: () => import('../../../data/practice/words/fr/1k.json') as Promise<WordSetJson>,
  de: () => import('../../../data/practice/words/de/1k.json') as Promise<WordSetJson>,
  es: () => import('../../../data/practice/words/es/1k.json') as Promise<WordSetJson>,
  it: () => import('../../../data/practice/words/it/1k.json') as Promise<WordSetJson>,
  pt: () => import('../../../data/practice/words/pt/1k.json') as Promise<WordSetJson>,
};

const words200Loaders: Record<string, () => Promise<WordSetJson>> = {
  tr: () => import('../../../data/practice/words/tr/200.json') as Promise<WordSetJson>,
  en: () => import('../../../data/practice/words/en/200.json') as Promise<WordSetJson>,
  fr: () => import('../../../data/practice/words/fr/200.json') as Promise<WordSetJson>,
  de: () => import('../../../data/practice/words/de/200.json') as Promise<WordSetJson>,
  es: () => import('../../../data/practice/words/es/200.json') as Promise<WordSetJson>,
  it: () => import('../../../data/practice/words/it/200.json') as Promise<WordSetJson>,
  pt: () => import('../../../data/practice/words/pt/200.json') as Promise<WordSetJson>,
};

const quotesLoaders: Record<string, () => Promise<QuotesJson>> = {
  tr: () => import('../../../data/practice/quotes/tr.json') as Promise<QuotesJson>,
  en: () => import('../../../data/practice/quotes/en.json') as Promise<QuotesJson>,
  fr: () => import('../../../data/practice/quotes/fr.json') as Promise<QuotesJson>,
  de: () => import('../../../data/practice/quotes/de.json') as Promise<QuotesJson>,
  es: () => import('../../../data/practice/quotes/es.json') as Promise<QuotesJson>,
  it: () => import('../../../data/practice/quotes/it.json') as Promise<QuotesJson>,
  pt: () => import('../../../data/practice/quotes/pt.json') as Promise<QuotesJson>,
};

const words1kCache = new Map<string, string[]>();
const words1kPending = new Map<string, Promise<string[]>>();
const languageCache = new Map<string, PracticeLanguageSource>();
const languagePending = new Map<string, Promise<PracticeLanguageSource>>();
let codeCache: PracticeCodeSnippet[] | null = null;
let codePending: Promise<PracticeCodeSnippet[]> | null = null;

export function getCachedWords1k(id: string): string[] | undefined {
  return words1kCache.get(id);
}

export function getCachedPracticeLanguage(id: string): PracticeLanguageSource | undefined {
  return languageCache.get(id);
}

export async function loadWords1k(id: string): Promise<string[]> {
  const cached = words1kCache.get(id);
  if (cached !== undefined) return cached;
  const loader = words1kLoaders[id];
  if (!loader) return [];
  const pending = words1kPending.get(id);
  if (pending !== undefined) return pending;
  const promise = loader()
    .then((mod) => {
      const words = mod.words ?? [];
      words1kCache.set(id, words);
      return words;
    })
    .finally(() => {
      words1kPending.delete(id);
    });
  words1kPending.set(id, promise);
  return promise;
}

async function loadWords200(id: string): Promise<string[]> {
  const loader = words200Loaders[id];
  if (!loader) return [];
  return (await loader()).words ?? [];
}

async function loadQuotes(id: string): Promise<PracticeQuote[]> {
  const loader = quotesLoaders[id];
  if (!loader) return [];
  return (await loader()).quotes ?? [];
}

export async function loadCodeSnippets(): Promise<PracticeCodeSnippet[]> {
  if (codeCache !== null) return codeCache;
  if (codePending !== null) return codePending;
  codePending = (import('../../../data/practice/code/snippets.json') as Promise<CodeJson>)
    .then((mod) => {
      codeCache = mod.snippets ?? [];
      return codeCache;
    })
    .finally(() => {
      codePending = null;
    });
  return codePending;
}

export async function loadPracticeLanguage(id: string): Promise<PracticeLanguageSource> {
  const entry = practiceLanguageList.find((l) => l.id === id) ?? practiceLanguageList[0]!;
  const resolvedId = entry.id;
  const cached = languageCache.get(resolvedId);
  if (cached !== undefined) return cached;
  const pending = languagePending.get(resolvedId);
  if (pending !== undefined) return pending;
  const promise = Promise.all([
    loadWords1k(resolvedId),
    loadWords200(resolvedId),
    loadQuotes(resolvedId),
    loadCodeSnippets(),
  ])
    .then(([extended, common, quotes, code]) => {
      const item: PracticeLanguageSource = {
        id: resolvedId,
        label: entry.label,
        source: {
          language: resolvedId,
          words: extended,
          commonWords: common,
          quotes,
          code,
        },
      };
      languageCache.set(resolvedId, item);
      return item;
    })
    .finally(() => {
      languagePending.delete(resolvedId);
    });
  languagePending.set(resolvedId, promise);
  return promise;
}

/** React hook that returns the loaded PracticeLanguageSource for `langId`, or null while loading. */
export function usePracticeLanguage(langId: string): PracticeLanguageSource | null {
  const entry = practiceLanguageList.find((l) => l.id === langId) ?? practiceLanguageList[0]!;
  const resolvedId = entry.id;
  const [source, setSource] = useState<PracticeLanguageSource | null>(
    () => languageCache.get(resolvedId) ?? null,
  );
  useEffect(() => {
    const cached = languageCache.get(resolvedId);
    if (cached !== undefined) {
      setSource(cached);
      return;
    }
    let alive = true;
    setSource(null);
    void loadPracticeLanguage(resolvedId).then((loaded) => {
      if (alive) setSource(loaded);
    });
    return () => {
      alive = false;
    };
  }, [resolvedId]);
  return source;
}
