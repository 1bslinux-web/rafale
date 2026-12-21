import type { LogicalLayout } from '../../src/keyboard/types';

/** Small fictional layout shared by the tests. */
export const fixtureLayout: LogicalLayout = {
  id: 'test',
  language: 'xx',
  languageLabel: 'Test',
  name: 'Test layout',
  fingerprint: {},
  keys: {
    Digit2: { normal: '2', shift: '"', altGr: '@' },
    Digit4: { normal: '4', shift: '+', altGr: '$' },
    KeyQ: { normal: 'q', shift: 'Q' },
    KeyE: { normal: 'e', shift: 'E' },
    KeyA: { normal: 'a', shift: 'A' },
    KeyX: { normal: 'x', shift: 'X', altGr: '…', shiftAltGr: '»' },
    BracketLeft: { normal: '^', shift: '¨', altGr: '[', dead: ['normal', 'shift'] },
    Space: { normal: ' ' },
  },
  deadKeys: {
    '^': { a: 'â', e: 'ê', E: 'Ê', i: 'î', ' ': '^' },
    '¨': { a: 'ä', e: 'ë', ' ': '"' },
  },
};
