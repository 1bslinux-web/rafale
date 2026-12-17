import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  LOCALE_IDS,
  colon,
  detectLocale,
  identityTranslator,
  isLocaleId,
  localeLabel,
  msg,
  translatorFor,
} from '../src/i18n/i18n';
import { FR } from '../src/i18n/fr';
import { TR } from '../src/i18n/tr';

/** Every string the interface passes through the translator, collected from the sources. */
function collectKeys(): Set<string> {
  const dirs = [resolve(process.cwd(), 'src'), resolve(process.cwd(), '../../apps/desktop/src')];
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const p = resolve(dir, entry.name);
      if (entry.isDirectory()) return walk(p);
      return /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts') ? [p] : [];
    });
  const keys = new Set<string>();
  const patterns = [
    /\b(?:t|tr|msg)\(\s*'((?:[^'\\]|\\.)+)'\s*\)/g,
    /\b(?:t|tr|msg)\(\s*"((?:[^"\\]|\\.)+)"\s*\)/g,
  ];
  for (const dir of dirs) {
    for (const file of walk(dir)) {
      // The dictionaries themselves are not sources of keys.
      if (/[\\/]i18n[\\/](tr|fr)\.ts$/.test(file)) continue;
      const src = readFileSync(file, 'utf8');
      for (const re of patterns) for (const m of src.matchAll(re)) keys.add(m[1]!.replace(/\\'/g, "'"));
    }
  }
  return keys;
}

describe('i18n', () => {
  it('offers English, Turkish and French with their own names', () => {
    expect(LOCALE_IDS).toEqual(['en', 'tr', 'fr']);
    expect(LOCALE_IDS.map(localeLabel)).toEqual(['English', 'Türkçe', 'Français']);
    expect(isLocaleId('fr')).toBe(true);
    expect(isLocaleId('de')).toBe(false);
  });

  it('detects the interface language from a system language tag', () => {
    expect(detectLocale('tr-TR')).toBe('tr');
    expect(detectLocale('fr-CH')).toBe('fr');
    expect(detectLocale('FR')).toBe('fr');
    expect(detectLocale('en-GB')).toBe('en');
    expect(detectLocale('de-DE')).toBe('en');
    expect(detectLocale(undefined)).toBe('en');
  });

  it('translates known strings and falls back to English', () => {
    expect(translatorFor('en')).toBe(identityTranslator);
    expect(translatorFor('tr')('Accuracy')).toBe('Doğruluk');
    expect(translatorFor('fr')('Accuracy')).toBe('Précision');
    expect(translatorFor('fr')('Not a known string')).toBe('Not a known string');
    expect(msg('Home row')).toBe('Home row');
  });

  it('uses the French no-break space before a colon', () => {
    expect(colon(translatorFor('en'))).toBe(': ');
    expect(colon(translatorFor('tr'))).toBe(': ');
    expect(colon(translatorFor('fr'))).toBe('\u00A0: ');
  });

  it('every interface string has a Turkish and a French translation', () => {
    const keys = collectKeys();
    expect(keys.size).toBeGreaterThan(150);
    expect([...keys].filter((k) => TR[k] === undefined)).toEqual([]);
    expect([...keys].filter((k) => FR[k] === undefined)).toEqual([]);
  });

  it('the dictionaries carry no unused entries and the same keys', () => {
    const keys = collectKeys();
    expect(Object.keys(TR).filter((k) => !keys.has(k))).toEqual([]);
    expect(Object.keys(FR).sort()).toEqual(Object.keys(TR).sort());
  });
});
