import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveCharacter } from '@rafale/core';
import { findLayout, languageOptions, layoutsForLanguage, parseKeyboardLayouts } from '../src/keyboards/catalog';

const docPath = resolve(process.cwd(), '../../data/keyboards/layouts.json');
const rawDoc = JSON.parse(readFileSync(docPath, 'utf8')) as unknown;

describe('keyboard layout catalog', () => {
  const layouts = parseKeyboardLayouts(rawDoc);

  it('contains the eight initial layouts with unique ids', () => {
    expect(layouts.map((l) => l.id)).toEqual([
      'fr-CH',
      'de-CH',
      'tr-Q',
      'tr-F',
      'fr-FR',
      'fr-CA',
      'de-DE',
      'en-US',
    ]);
    expect(new Set(layouts.map((l) => l.id)).size).toBe(8);
  });

  it('gives every layout a normal layer on every key and a usable fingerprint', () => {
    for (const layout of layouts) {
      expect(Object.keys(layout.keys).length).toBeGreaterThanOrEqual(50);
      for (const [code, cap] of Object.entries(layout.keys)) {
        expect(cap.normal, `${layout.id} ${code} normal`).toBeTypeOf('string');
      }
      expect(Object.keys(layout.fingerprint).length).toBeGreaterThanOrEqual(4);
      for (const [code, ch] of Object.entries(layout.fingerprint)) {
        expect(layout.keys[code]?.normal).toBe(ch);
      }
    }
  });

  it('documents a unique Windows layout id (KLID) for every layout', () => {
    for (const layout of layouts) {
      expect(layout.windowsKlid, layout.id).toMatch(/^[0-9A-F]{8}$/);
    }
    expect(new Set(layouts.map((l) => l.windowsKlid)).size).toBe(layouts.length);
  });

  it('rejects a malformed Windows layout id', () => {
    const copy = JSON.parse(JSON.stringify(rawDoc)) as { layouts: { windowsKlid?: string }[] };
    copy.layouts[0]!.windowsKlid = '../klid';
    expect(() => parseKeyboardLayouts(copy)).toThrow(/windowsKlid/);
  });

  it('resolves representative symbols through the core resolver', () => {
    const trQ = findLayout(layouts, 'tr-Q');
    const frCh = findLayout(layouts, 'fr-CH');
    const frFr = findLayout(layouts, 'fr-FR');
    const deDe = findLayout(layouts, 'de-DE');
    const enUs = findLayout(layouts, 'en-US');
    expect(trQ && resolveCharacter(trQ, '$')).toEqual([{ key: 'Digit4', modifiers: ['altGr'] }]);
    expect(trQ && resolveCharacter(trQ, '€')).toEqual([{ key: 'KeyE', modifiers: ['altGr'] }]);
    expect(frCh && resolveCharacter(frCh, '@')).toEqual([{ key: 'Digit2', modifiers: ['altGr'] }]);
    expect(frCh && resolveCharacter(frCh, 'é')).toEqual([{ key: 'Semicolon', modifiers: [] }]);
    expect(deDe && resolveCharacter(deDe, 'ü')).toEqual([{ key: 'BracketLeft', modifiers: [] }]);
    expect(enUs && resolveCharacter(enUs, '@')).toEqual([{ key: 'Digit2', modifiers: ['shift'] }]);
    expect(frFr && resolveCharacter(frFr, 'ê')).toEqual([
      { key: 'BracketLeft', modifiers: [], dead: '^' },
      { key: 'KeyE', modifiers: [] },
    ]);
  });

  it('keeps dead-key tables consistent with their accent keys', () => {
    for (const layout of layouts) {
      for (const deadChar of Object.keys(layout.deadKeys)) {
        expect(
          resolveCharacter(layout, deadChar),
          `${layout.id}: literal dead char ${deadChar}`,
        ).not.toBeNull();
      }
    }
  });

  it('groups layouts by language for the picker', () => {
    const languages = languageOptions(layouts);
    expect(languages.map((l) => l.code)).toEqual(['fr', 'de', 'tr', 'en']);
    expect(layoutsForLanguage(layouts, 'tr').map((l) => l.id)).toEqual(['tr-Q', 'tr-F']);
    expect(layoutsForLanguage(layouts, 'fr').map((l) => l.id)).toEqual(['fr-CH', 'fr-FR', 'fr-CA']);
  });

  it('rejects malformed documents and unknown layout lookups safely', () => {
    expect(() => parseKeyboardLayouts(null)).toThrow();
    expect(() => parseKeyboardLayouts({ layouts: [] })).toThrow();
    expect(() => parseKeyboardLayouts({ layouts: [{ id: 'x' }] })).toThrow();
    expect(findLayout(layouts, 'does-not-exist')).toBeUndefined();
  });
});
