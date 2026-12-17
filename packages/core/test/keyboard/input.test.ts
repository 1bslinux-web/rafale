import { describe, expect, it } from 'vitest';
import { layoutCharFor } from '../../src/keyboard/resolve';
import { fixtureLayout } from './fixture';

describe('layoutCharFor', () => {
  it('resolves characters by physical code and modifier state', () => {
    expect(layoutCharFor(fixtureLayout, { code: 'Digit4', shift: false, altGr: true })).toEqual({
      type: 'char',
      char: '$',
    });
    expect(layoutCharFor(fixtureLayout, { code: 'KeyQ', shift: true, altGr: false })).toEqual({
      type: 'char',
      char: 'Q',
    });
    expect(layoutCharFor(fixtureLayout, { code: 'KeyX', shift: true, altGr: true })).toEqual({
      type: 'char',
      char: '»',
    });
  });

  it('reports dead-key caps as dead instead of a char', () => {
    expect(layoutCharFor(fixtureLayout, { code: 'BracketLeft', shift: false, altGr: false })).toEqual({
      type: 'dead',
      dead: '^',
    });
  });

  it('returns none for modifier-only and unknown keys', () => {
    expect(layoutCharFor(fixtureLayout, { code: 'ShiftLeft', shift: false, altGr: false })).toEqual({
      type: 'none',
    });
    expect(layoutCharFor(fixtureLayout, { code: 'NoSuchKey', shift: false, altGr: false })).toEqual({
      type: 'none',
    });
  });
});
