import { describe, expect, it } from 'vitest';
import { resolveCharacter } from '../../src/keyboard/resolve';
import { fixtureLayout } from './fixture';

describe('resolveCharacter', () => {
  it('finds a character on the AltGr layer and returns its modifier combo', () => {
    expect(resolveCharacter(fixtureLayout, '$')).toEqual([{ key: 'Digit4', modifiers: ['altGr'] }]);
    expect(resolveCharacter(fixtureLayout, '@')).toEqual([{ key: 'Digit2', modifiers: ['altGr'] }]);
  });

  it('finds normal and Shift characters', () => {
    expect(resolveCharacter(fixtureLayout, 'q')).toEqual([{ key: 'KeyQ', modifiers: [] }]);
    expect(resolveCharacter(fixtureLayout, 'Q')).toEqual([{ key: 'KeyQ', modifiers: ['shift'] }]);
  });

  it('finds Shift+AltGr characters with both modifiers in a stable order', () => {
    expect(resolveCharacter(fixtureLayout, '»')).toEqual([
      { key: 'KeyX', modifiers: ['shift', 'altGr'] },
    ]);
  });

  it('resolves a dead-key composition into two ordered steps', () => {
    expect(resolveCharacter(fixtureLayout, 'ê')).toEqual([
      { key: 'BracketLeft', modifiers: [], dead: '^' },
      { key: 'KeyE', modifiers: [] },
    ]);
    expect(resolveCharacter(fixtureLayout, 'Ê')).toEqual([
      { key: 'BracketLeft', modifiers: [], dead: '^' },
      { key: 'KeyE', modifiers: ['shift'] },
    ]);
    expect(resolveCharacter(fixtureLayout, 'ä')).toEqual([
      { key: 'BracketLeft', modifiers: ['shift'], dead: '¨' },
      { key: 'KeyA', modifiers: [] },
    ]);
  });

  it('resolves a literal dead-key character as the dead key and then Space', () => {
    expect(resolveCharacter(fixtureLayout, '^')).toEqual([
      { key: 'BracketLeft', modifiers: [], dead: '^' },
      { key: 'Space', modifiers: [] },
    ]);
  });

  it('returns null for a dead key whose space combination is a different character', () => {
    // fixture: '¨' + ' ' → '"' (like fr-CH), so the literal '¨' cannot be typed.
    expect(resolveCharacter(fixtureLayout, '¨')).toBeNull();
  });

  it('continues past an untypeable dead-key path to find a valid composition', () => {
    const multi = {
      ...fixtureLayout,
      keys: {
        ...fixtureLayout.keys,
        KeyC: { normal: 'ç', shift: 'Ç' },
        Equal: { normal: '´', dead: ['normal' as const] },
      },
      deadKeys: {
        '¨': { ć: 'ḉ' },
        '´': { ç: 'ḉ' },
      },
    };
    expect(resolveCharacter(multi, 'ḉ')).toEqual([
      { key: 'Equal', modifiers: [], dead: '´' },
      { key: 'KeyC', modifiers: [] },
    ]);
  });

  it('returns null for unknown or empty characters', () => {
    expect(resolveCharacter(fixtureLayout, 'z')).toBeNull();
    expect(resolveCharacter(fixtureLayout, '')).toBeNull();
  });
});
