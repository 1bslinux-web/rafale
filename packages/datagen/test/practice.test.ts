import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMMON_SIZE, MIN_WORDS, buildPracticeBundle, findRepoRoot, parseWordList } from '../src/index';

describe('practice data generator', () => {
  it('parses word lists: lowercases, filters non-letters, dedupes, keeps order', () => {
    const words = parseWordList('One\r\n two\nTWO\n3x\nok!\na\n  trois  \năm\n');
    expect(words).toEqual(['one', 'two', 'trois', 'ăm']);
  });

  it('drops excluded contraction fragments and filler words', () => {
    expect(parseWordList('you\ndidn\nknow\nyeah\nthe\n', ['didn', 'yeah'])).toEqual(['you', 'know', 'the']);
  });

  it('uses the explicit locale for case folding (Turkish İ/I)', () => {
    expect(parseWordList('İSTANBUL\nIŞIK\n', ['ışık'], 'tr')).toEqual(['istanbul']);
  });

  it('builds the full bundle from raw sources with license and coverage guarantees', () => {
    const rawDir = join(findRepoRoot(process.cwd()), 'data', 'practice', 'raw');
    const bundle = buildPracticeBundle(rawDir);
    expect(bundle.index.version).toBe(1);
    expect(bundle.index.languages.map((l) => l.id)).toEqual(['tr', 'en', 'fr', 'de', 'es', 'it', 'pt']);
    expect(bundle.index.wordLicense).toContain('CC-BY-SA-4.0');
    expect(bundle.index.quotesLicense).toContain('Rafale');
    expect(bundle.words).toHaveLength(14);
    for (const w of bundle.words) {
      if (w.doc.set === 'common') expect(w.doc.words).toHaveLength(COMMON_SIZE);
      else expect(w.doc.words.length).toBeGreaterThanOrEqual(MIN_WORDS);
      expect(new Set(w.doc.words).size).toBe(w.doc.words.length);
      expect(w.doc.license).toContain('CC-BY-SA-4.0');
    }
    // The common set is the head of the extended set.
    const trCommon = bundle.words.find((w) => w.path === 'words/tr/200.json')!.doc.words;
    const trAll = bundle.words.find((w) => w.path === 'words/tr/1k.json')!.doc.words;
    expect(trCommon).toEqual(trAll.slice(0, COMMON_SIZE));
    // Contraction fragments never reach the bundle.
    const enAll = bundle.words.find((w) => w.path === 'words/en/1k.json')!.doc.words;
    expect(enAll).not.toContain('didn');
    expect(enAll).not.toContain('doesn');
    expect(enAll).not.toContain('shit');

    expect(bundle.quotes).toHaveLength(7);
    for (const q of bundle.quotes) {
      expect(q.doc.quotes.length).toBeGreaterThanOrEqual(20);
      expect(new Set(q.doc.quotes.map((x) => x.id)).size).toBe(q.doc.quotes.length);
      for (const quote of q.doc.quotes) {
        expect(quote.text.length).toBeGreaterThan(5);
        expect(quote.source.length).toBeGreaterThan(1);
      }
    }
    expect(bundle.code.doc.snippets.length).toBeGreaterThanOrEqual(8);
    expect(bundle.code.doc.snippets.some((s) => s.text.includes('\n'))).toBe(true);
    expect(bundle.code.doc.snippets.every((s) => typeof s.language === 'string' && s.language.length > 0)).toBe(true);
    expect(bundle.stats.quotes).toBe(140);
    expect(bundle.stats.code).toBe(26);
  });
});
