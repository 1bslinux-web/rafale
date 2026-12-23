import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveCharacter } from '@rafale/core';
import type { LogicalLayout } from '@rafale/core';
import { layoutsForLanguage, parseKeyboardLayouts } from '../src/keyboards/catalog';

const dataDir = resolve(process.cwd(), '../../data/practice');
const layouts = parseKeyboardLayouts(
  JSON.parse(readFileSync(resolve(process.cwd(), '../../data/keyboards/layouts.json'), 'utf8')),
);
const languages = ['tr', 'en', 'fr', 'de', 'es', 'it', 'pt'] as const;

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function missing(layout: LogicalLayout, text: string): string[] {
  return [
    ...new Set(
      [...text].filter((ch) => ch !== '\n' && ch !== '\r' && resolveCharacter(layout, ch) === null),
    ),
  ];
}

describe('bundled practice data is typeable on the layouts of its language', () => {
  for (const lang of languages) {
    const languageLayouts = layoutsForLanguage(layouts, lang);
    const words = ['200', '1k'].flatMap(
      (set) => readJson<{ words: string[] }>(resolve(dataDir, 'words', lang, `${set}.json`)).words,
    );
    const quotes = readJson<{ quotes: Array<{ id: string; text: string }> }>(
      resolve(dataDir, 'quotes', `${lang}.json`),
    ).quotes;

    it(`${lang}: words`, () => {
      for (const layout of languageLayouts) {
        const bad = words.filter((word) => missing(layout, word).length > 0);
        expect(bad, `${layout.id}: ${bad.slice(0, 6).join(', ')}`).toEqual([]);
      }
    });

    it(`${lang}: quotes`, () => {
      for (const layout of languageLayouts) {
        const bad = quotes.filter((q) => missing(layout, q.text).length > 0).map((q) => q.id);
        expect(bad, `${layout.id}: ${bad.join(', ')}`).toEqual([]);
      }
    });
  }

  it('code snippets carry language metadata and are typeable on en-US', () => {
    const enUs = layouts.find((l) => l.id === 'en-US')!;
    const { snippets } = readJson<{ snippets: Array<{ id: string; title: string; language?: string; text: string }> }>(
      resolve(dataDir, 'code/snippets.json'),
    );
    expect(snippets.length).toBeGreaterThanOrEqual(20);
    const ids = new Set<string>();
    for (const s of snippets) {
      expect(s.id.length).toBeGreaterThan(0);
      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);
      expect(s.title.length).toBeGreaterThan(0);
      expect(typeof s.language).toBe('string');
      expect(s.language!.length).toBeGreaterThan(0);
      expect(missing(enUs, s.text), `${s.id}: ${missing(enUs, s.text).join(' ')}`).toEqual([]);
    }
  });
});
