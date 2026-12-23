import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveCharacter } from '@rafale/core';
import { findLayout, languageOptions, layoutsForLanguage, parseKeyboardLayouts } from '../src/keyboards/catalog';

const docPath = resolve(process.cwd(), '../../data/keyboards/layouts.json');
const rawDoc = JSON.parse(readFileSync(docPath, 'utf8')) as unknown;

describe('keyboard layout catalog', () => {
  const layouts = parseKeyboardLayouts(rawDoc);

  it('contains the fourteen layouts with unique ids', () => {
    expect(layouts.map((l) => l.id)).toEqual([
      'fr-CH',
      'de-CH',
      'tr-Q',
      'tr-F',
      'fr-FR',
      'fr-CA',
      'de-DE',
      'en-US',
      'es-ES',
      'it-IT',
      'pt-PT',
      'en-DV',
      'en-CO',
      'en-GB',
    ]);
    expect(new Set(layouts.map((l) => l.id)).size).toBe(14);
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

  it('resolves representative symbols on the Spanish, Italian, Portuguese and alternative layouts', () => {
    const esEs = findLayout(layouts, 'es-ES');
    const itIt = findLayout(layouts, 'it-IT');
    const ptPt = findLayout(layouts, 'pt-PT');
    const dvorak = findLayout(layouts, 'en-DV');
    const colemak = findLayout(layouts, 'en-CO');
    expect(esEs && resolveCharacter(esEs, 'ñ')).toEqual([{ key: 'Semicolon', modifiers: [] }]);
    expect(esEs && resolveCharacter(esEs, '@')).toEqual([{ key: 'Digit2', modifiers: ['altGr'] }]);
    expect(esEs && resolveCharacter(esEs, 'á')).toEqual([
      { key: 'Quote', modifiers: [], dead: '´' },
      { key: 'KeyA', modifiers: [] },
    ]);
    expect(esEs && resolveCharacter(esEs, 'Á')).toEqual([
      { key: 'Quote', modifiers: [], dead: '´' },
      { key: 'KeyA', modifiers: ['shift'] },
    ]);
    expect(itIt && resolveCharacter(itIt, 'à')).toEqual([{ key: 'Quote', modifiers: [] }]);
    expect(itIt && resolveCharacter(itIt, 'ç')).toEqual([{ key: 'Semicolon', modifiers: ['shift'] }]);
    expect(itIt && resolveCharacter(itIt, '@')).toEqual([{ key: 'Semicolon', modifiers: ['altGr'] }]);
    expect(ptPt && resolveCharacter(ptPt, 'ç')).toEqual([{ key: 'Semicolon', modifiers: [] }]);
    expect(ptPt && resolveCharacter(ptPt, 'ã')).toEqual([
      { key: 'Backslash', modifiers: [], dead: '~' },
      { key: 'KeyA', modifiers: [] },
    ]);
    expect(ptPt && resolveCharacter(ptPt, '«')).toEqual([{ key: 'Equal', modifiers: [] }]);
    expect(dvorak && resolveCharacter(dvorak, 'q')).toEqual([{ key: 'KeyX', modifiers: [] }]);
    expect(dvorak && resolveCharacter(dvorak, 's')).toEqual([{ key: 'Semicolon', modifiers: [] }]);
    expect(dvorak && resolveCharacter(dvorak, '@')).toEqual([{ key: 'Digit2', modifiers: ['shift'] }]);
    expect(colemak && resolveCharacter(colemak, 'f')).toEqual([{ key: 'KeyE', modifiers: [] }]);
    expect(colemak && resolveCharacter(colemak, ';')).toEqual([{ key: 'KeyP', modifiers: [] }]);
    expect(colemak && resolveCharacter(colemak, 'ñ')).toEqual([{ key: 'KeyJ', modifiers: ['altGr'] }]);
    const enGb = findLayout(layouts, 'en-GB');
    expect(enGb && resolveCharacter(enGb, '£')).toEqual([{ key: 'Digit3', modifiers: ['shift'] }]);
    expect(enGb && resolveCharacter(enGb, '#')).toEqual([{ key: 'Backslash', modifiers: [] }]);
    expect(enGb && resolveCharacter(enGb, '@')).toEqual([{ key: 'Quote', modifiers: ['shift'] }]);
    expect(enGb && resolveCharacter(enGb, '€')).toEqual([{ key: 'Digit4', modifiers: ['altGr'] }]);
  });

  it('keeps dead-key tables consistent with their accent keys', () => {
    for (const layout of layouts) {
      for (const deadChar of Object.keys(layout.deadKeys)) {
        const steps = resolveCharacter(layout, deadChar);
        const literal = layout.deadKeys[deadChar]?.[' '] === deadChar;
        if (literal) {
          expect(steps, `${layout.id}: literal dead char ${deadChar}`).not.toBeNull();
          if (steps !== null && 'dead' in steps[0]!) {
            expect(steps).toHaveLength(2);
            expect(steps[1]).toMatchObject({ key: 'Space', modifiers: [] });
          }
        } else {
          // Not on any non-dead key and the space combination is not the literal itself
          // (fr-CH '¨' + ' ' → '"'; fr-CA '¸' has no space combination), so it is untypeable.
          expect(
            steps,
            `${layout.id}: dead char ${deadChar} has no literal space combination`,
          ).toBeNull();
        }
      }
    }
  });

  it('groups layouts by language for the picker', () => {
    const languages = languageOptions(layouts);
    expect(languages.map((l) => l.code)).toEqual(['fr', 'de', 'tr', 'en', 'es', 'it', 'pt']);
    expect(layoutsForLanguage(layouts, 'tr').map((l) => l.id)).toEqual(['tr-Q', 'tr-F']);
    expect(layoutsForLanguage(layouts, 'fr').map((l) => l.id)).toEqual(['fr-CH', 'fr-FR', 'fr-CA']);
    expect(layoutsForLanguage(layouts, 'en').map((l) => l.id)).toEqual(['en-US', 'en-DV', 'en-CO', 'en-GB']);
    expect(layoutsForLanguage(layouts, 'es').map((l) => l.id)).toEqual(['es-ES']);
    expect(layoutsForLanguage(layouts, 'it').map((l) => l.id)).toEqual(['it-IT']);
    expect(layoutsForLanguage(layouts, 'pt').map((l) => l.id)).toEqual(['pt-PT']);
  });

  it('rejects malformed documents and unknown layout lookups safely', () => {
    expect(() => parseKeyboardLayouts(null)).toThrow();
    expect(() => parseKeyboardLayouts({ layouts: [] })).toThrow();
    expect(() => parseKeyboardLayouts({ layouts: [{ id: 'x' }] })).toThrow();
    expect(findLayout(layouts, 'does-not-exist')).toBeUndefined();
  });
});
