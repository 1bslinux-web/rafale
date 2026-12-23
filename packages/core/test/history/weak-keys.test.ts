import { describe, expect, it } from 'vitest';
import { buildWeakBigramsDrill, buildWeakKeysDrill, weakBigrams, weakCharacters } from '../../src/index';
import type { KeyStat } from '../../src/index';

function stat(hits: number, avgMs: number, misses = 0): KeyStat {
  return { hits, samples: hits, totalMs: Math.round(avgMs * hits), misses };
}

const WORDS = [
  'kale',
  'kalem',
  'elma',
  'salata',
  'masa',
  'test',
  'deneme',
  'limon',
  'portakal',
  'armut',
  'çay',
  'kahve',
  'kitap',
  'kalın',
  'selam',
];

describe('weakCharacters', () => {
  it('returns nothing without enough data', () => {
    expect(weakCharacters({})).toEqual([]);
    expect(weakCharacters({ a: stat(2, 400, 1) })).toEqual([]);
  });

  it('ranks slow and missed characters above steady ones and ignores whitespace', () => {
    const stats: Record<string, KeyStat> = {
      a: stat(40, 120),
      b: stat(40, 120),
      l: stat(40, 420),
      k: stat(40, 120, 12),
      ' ': stat(400, 900, 50),
    };
    expect(weakCharacters(stats, { keyCount: 2 })).toEqual(['l', 'k']);
    expect(weakCharacters(stats, { keyCount: 1 })).toEqual(['l']);
  });

  it('keeps steady keys out of the result', () => {
    const steady = { a: stat(30, 120), b: stat(30, 118), c: stat(30, 122), d: stat(30, 125) };
    expect(weakCharacters(steady)).toEqual([]);
    expect(weakCharacters({ ...steady, z: stat(30, 500, 10) })).toEqual(['z']);
  });

  it('counts a key that is mostly missed once it has enough presses', () => {
    const stats: Record<string, KeyStat> = { a: stat(30, 120), x: stat(6, 200, 6) };
    expect(weakCharacters(stats)).toEqual(['x']);
  });

  it('merges shifted and unshifted statistics of the same character', () => {
    const stats: Record<string, KeyStat> = {
      a: stat(40, 120),
      A: stat(20, 120, 20),
      b: stat(40, 120),
    };
    expect(weakCharacters(stats)).toEqual(['a']);
  });

  it('handles Turkish İ/i and I/ı case folding without dropping İ', () => {
    const stats: Record<string, KeyStat> = {
      a: stat(40, 120),
      b: stat(40, 120),
      İ: stat(10, 420, 4),
      I: stat(10, 120, 6),
    };
    expect(weakCharacters(stats, { locale: 'tr' })).toEqual(['i', 'ı']);
  });
});

describe('buildWeakKeysDrill', () => {
  it('returns an empty text when no word uses the weak characters', () => {
    expect(buildWeakKeysDrill(WORDS, ['w'])).toBe('');
    expect(buildWeakKeysDrill([], ['a'])).toBe('');
    expect(buildWeakKeysDrill(WORDS, [])).toBe('');
  });

  it('uses only words that contain a weak character and covers each weak character', () => {
    const text = buildWeakKeysDrill(WORDS, ['k', 'p'], { length: 60, random: () => 0.42 });
    const picked = text.split(' ');
    expect(picked.length).toBeGreaterThan(0);
    for (const word of picked) expect(/[kp]/.test(word), word).toBe(true);
    expect(picked.some((word) => word.includes('k'))).toBe(true);
    expect(picked.some((word) => word.includes('p'))).toBe(true);
    for (const word of picked) expect(WORDS).toContain(word);
  });

  it('matches case-insensitively and never repeats a word twice in a row', () => {
    const text = buildWeakKeysDrill(['Kalem', 'KALE', 'Kedi'], ['K'], { length: 120, random: () => 0.7 });
    const picked = text.split(' ');
    expect(picked.length).toBeGreaterThan(3);
    for (let i = 1; i < picked.length; i++) expect(picked[i]).not.toBe(picked[i - 1]);
    for (const word of picked) expect(word.toLowerCase()).toContain('k');
  });

  it('stays near the requested length and is deterministic for a fixed random source', () => {
    const first = buildWeakKeysDrill(WORDS, ['a'], { length: 60, random: () => 0.3 });
    const second = buildWeakKeysDrill(WORDS, ['a'], { length: 60, random: () => 0.3 });
    expect(first).toBe(second);
    expect(first.length).toBeGreaterThanOrEqual(60);
    expect(first.length).toBeLessThan(60 + 12);
  });

  it('keeps going with a single matching word without looping forever', () => {
    const text = buildWeakKeysDrill(['kale'], ['k'], { length: 20, random: () => 0.5 });
    expect(text.split(' ').every((word) => word === 'kale')).toBe(true);
    expect(text.length).toBeGreaterThanOrEqual(20);
  });
});

describe('weakBigrams & buildWeakBigramsDrill', () => {
  it('picks slow or missed 2-character pairs and builds a drill covering them', () => {
    const pairs = weakBigrams({
      th: stat(10, 120),
      he: stat(10, 125),
      qu: stat(6, 360, 2),
      TH: stat(4, 115),
    });
    expect(pairs).toEqual(['qu']);
    const drill = buildWeakBigramsDrill(['quick', 'queen', 'apple'], pairs, { length: 40, random: () => 0.25 });
    expect(drill.length).toBeGreaterThanOrEqual(40);
    expect(drill.split(' ').every((w) => w.includes('qu'))).toBe(true);
    expect(buildWeakBigramsDrill(['apple'], ['zz'])).toBe('');
  });
});
