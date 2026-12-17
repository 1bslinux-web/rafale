// geometries.ts — physical keyboard geometry builder (ISO/ANSI × laptop/TKL/full × Windows/Mac).
// Coordinates are in key units (1u); SmartKeyboard turns them into CSS pixels.
import type { KeyCode } from '@rafale/core';
import type {
  EnterStyle,
  FormFactor,
  GeometryKey,
  GeometryOptions,
  PhysicalGeometry,
  PlatformStyle,
  ZoneId,
} from './types';
import { DEFAULT_GEOMETRY } from './types';
import { msg } from '../i18n/i18n';

export type {
  EnterStyle,
  FormFactor,
  GeometryKey,
  GeometryOptions,
  PhysicalGeometry,
  PlatformStyle,
  ZoneId,
};
export { DEFAULT_GEOMETRY };

const ROW_FN = 0;
const ROW_NUMBER = 1.25;
const ROW_QWERTY = 2.25;
const ROW_HOME = 3.25;
const ROW_Z = 4.25;
const ROW_BOTTOM = 5.25;

/** Touch typing finger zone of every physical key. */
const FINGER: Readonly<Record<string, ZoneId>> = {
  Escape: '5L', F1: '5L', F2: '4L', F3: '3L', F4: '2L', F5: '2L', F6: '2R', F7: '3R', F8: '4R',
  F9: '5R', F10: '5R', F11: '5R', F12: '5R',
  Backquote: '5L', Digit1: '5L', Digit2: '4L', Digit3: '3L', Digit4: '2L', Digit5: '2L',
  Digit6: '2R', Digit7: '2R', Digit8: '3R', Digit9: '4R', Digit0: '5R', Minus: '5R', Equal: '5R',
  Backspace: '5R',
  Tab: '5L', KeyQ: '5L', KeyW: '4L', KeyE: '3L', KeyR: '2L', KeyT: '2L', KeyY: '2R', KeyU: '2R',
  KeyI: '3R', KeyO: '4R', KeyP: '5R', BracketLeft: '5R', BracketRight: '5R', Backslash: '5R',
  IntlBackslash: '5L',
  CapsLock: '5L', KeyA: '5L', KeyS: '4L', KeyD: '3L', KeyF: '2L', KeyG: '2L', KeyH: '2R',
  KeyJ: '2R', KeyK: '3R', KeyL: '4R', Semicolon: '5R', Quote: '5R', Enter: '5R',
  ShiftLeft: '5L', KeyZ: '5L', KeyX: '4L', KeyC: '3L', KeyV: '2L', KeyB: '2L', KeyN: '2R',
  KeyM: '2R', Comma: '3R', Period: '4R', Slash: '5R', ShiftRight: '5R',
  ControlLeft: '5L', MetaLeft: '5L', AltLeft: '1L', Space: '1L', AltRight: '1R', MetaRight: '5R',
  ContextMenu: '5R', ControlRight: '5R',
  PrintScreen: '5R', ScrollLock: '5R', Pause: '5R',
  Insert: '5R', Home: '5R', PageUp: '5R', Delete: '5R', End: '5R', PageDown: '5R',
  ArrowUp: '5R', ArrowLeft: '5R', ArrowDown: '5R', ArrowRight: '5R',
  NumLock: '5R', NumpadDivide: '5R', NumpadMultiply: '5R', NumpadSubtract: '5R', NumpadAdd: '5R',
  NumpadEnter: '5R', NumpadDecimal: '5R', Numpad0: '5R', Numpad1: '5R', Numpad2: '5R', Numpad3: '5R',
  Numpad4: '5R', Numpad5: '5R', Numpad6: '5R', Numpad7: '5R', Numpad8: '5R', Numpad9: '5R',
};

const LABELS: Readonly<Record<string, string>> = {
  Escape: 'Esc', F1: 'F1', F2: 'F2', F3: 'F3', F4: 'F4', F5: 'F5', F6: 'F6', F7: 'F7', F8: 'F8',
  F9: 'F9', F10: 'F10', F11: 'F11', F12: 'F12', Backspace: '⌫', Tab: 'Tab', CapsLock: 'Caps',
  Enter: 'Enter', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
  MetaLeft: 'Win', MetaRight: 'Win', AltLeft: 'Alt', AltRight: 'Alt', ContextMenu: 'Menu', Space: 'Space',
  PrintScreen: 'PrtSc', ScrollLock: 'ScrLk', Pause: 'Pause', Insert: 'Ins', Home: 'Home', PageUp: 'PgUp',
  Delete: 'Del', End: 'End', PageDown: 'PgDn', ArrowUp: '↑', ArrowLeft: '←', ArrowDown: '↓',
  ArrowRight: '→', NumLock: 'Num', NumpadDivide: '/', NumpadMultiply: '*', NumpadSubtract: '-',
  NumpadAdd: '+', NumpadEnter: 'Enter', NumpadDecimal: '.', Numpad0: '0', Numpad1: '1', Numpad2: '2',
  Numpad3: '3', Numpad4: '4', Numpad5: '5', Numpad6: '6', Numpad7: '7', Numpad8: '8', Numpad9: '9',
};

function key(
  code: KeyCode,
  x: number,
  y: number,
  width: number,
  height: number,
  platform: PlatformStyle,
): GeometryKey {
  let label = LABELS[code];
  if (platform === 'mac') {
    if (code === 'MetaLeft' || code === 'MetaRight') label = '⌘';
    if (code === 'AltLeft' || code === 'AltRight') label = 'Option';
  }
  return {
    code,
    x,
    y,
    width,
    height,
    finger: FINGER[code] ?? '5R',
    ...(label !== undefined ? { label } : {}),
  };
}

/** Lays out equal-width keys from left to right; optional first width and labels. */
function placeRow(
  out: GeometryKey[],
  y: number,
  platform: PlatformStyle,
  entries: Array<[KeyCode, number?]>,
  startX = 0,
): void {
  let x = startX;
  for (const [code, width = 1] of entries) {
    out.push(key(code, x, y, width, 1, platform));
    x += width;
  }
}

function letters(prefix: string, chars: string): Array<[KeyCode, number?]> {
  return [...chars].map((ch) => [`${prefix}${ch}` as KeyCode]);
}

function buildMainBlock(out: GeometryKey[], options: GeometryOptions): void {
  const { enter, platform, formFactor } = options;

  // Function row
  out.push(key('Escape', 0, ROW_FN, 1, 1, platform));
  const fRow: Array<[KeyCode, number]> = [
    ['F1', 1], ['F2', 1], ['F3', 1], ['F4', 1],
  ];
  placeRow(out, ROW_FN, platform, fRow, 2);
  placeRow(out, ROW_FN, platform, [['F5', 1], ['F6', 1], ['F7', 1], ['F8', 1]], 6.5);
  placeRow(out, ROW_FN, platform, [['F9', 1], ['F10', 1], ['F11', 1], ['F12', 1]], 11);

  // Number row
  const numberRow: Array<[KeyCode, number?]> = [['Backquote', 1]];
  for (let i = 1; i <= 9; i++) numberRow.push([`Digit${i}`, 1]);
  numberRow.push(['Digit0', 1], ['Minus', 1], ['Equal', 1], ['Backspace', 2]);
  placeRow(out, ROW_NUMBER, platform, numberRow);

  // QWERTY row
  const qRow: Array<[KeyCode, number?]> = [['Tab', 1.5]];
  for (const ch of 'QWERTYUIOP') qRow.push([`Key${ch}`, 1]);
  qRow.push(['BracketLeft', 1], ['BracketRight', 1]);
  if (enter === 'ansi') {
    qRow.push(['Backslash', 1.5]);
    placeRow(out, ROW_QWERTY, platform, qRow);
  } else {
    placeRow(out, ROW_QWERTY, platform, qRow); // ends at 13.5u; the tall Enter sits to the right
    out.push(key('Enter', 13.5, ROW_QWERTY, 1.5, 2, platform));
  }

  // Home row
  const homeRow: Array<[KeyCode, number?]> = [['CapsLock', 1.75]];
  for (const ch of 'ASDFGHJKL') homeRow.push([`Key${ch}`, 1]);
  if (enter === 'ansi') {
    homeRow.push(['Semicolon', 1], ['Quote', 1], ['Enter', 2.25]);
    placeRow(out, ROW_HOME, platform, homeRow);
  } else {
    homeRow.push(['Semicolon', 1.375], ['Quote', 1.375]);
    placeRow(out, ROW_HOME, platform, homeRow); // ends at 13.5u; ISO Enter to the right
  }

  // Bottom letter row
  const zRow: Array<[KeyCode, number?]> = [];
  if (enter === 'ansi') {
    zRow.push(['ShiftLeft', 2.25]);
  } else {
    zRow.push(['ShiftLeft', 1.25], ['IntlBackslash', 1]);
  }
  for (const ch of 'ZXCVBNM') zRow.push([`Key${ch}`, 1]);
  zRow.push(['Comma', 1], ['Period', 1], ['Slash', 1]);
  zRow.push(['ShiftRight', enter === 'ansi' ? 2.75 : 1.25]);
  placeRow(out, ROW_Z, platform, zRow);

  // Bottom row
  placeRow(out, ROW_BOTTOM, platform, [
    ['ControlLeft', 1.25],
    ['MetaLeft', 1.25],
    ['AltLeft', 1.25],
    ['Space', 6.25],
    ['AltRight', 1.25],
    ['MetaRight', 1.25],
    ['ContextMenu', 1.25],
    ['ControlRight', 1.25],
  ]);

  // Arrow keys (every form factor); 0.25u tighter on laptops.
  const arrowX = formFactor === 'laptop' ? 15.25 : 15.5;
  out.push(key('ArrowUp', arrowX + 1, ROW_Z, 1, 1, platform));
  out.push(key('ArrowLeft', arrowX, ROW_BOTTOM, 1, 1, platform));
  out.push(key('ArrowDown', arrowX + 1, ROW_BOTTOM, 1, 1, platform));
  out.push(key('ArrowRight', arrowX + 2, ROW_BOTTOM, 1, 1, platform));
}

function buildNavigation(out: GeometryKey[], platform: PlatformStyle): void {
  const x = 15.5;
  placeRow(out, ROW_NUMBER, platform, [['Insert', 1], ['Home', 1], ['PageUp', 1]], x);
  placeRow(out, ROW_QWERTY, platform, [['Delete', 1], ['End', 1], ['PageDown', 1]], x);
  placeRow(out, ROW_FN, platform, [['PrintScreen', 1], ['ScrollLock', 1], ['Pause', 1]], x);
}

function buildNumpad(out: GeometryKey[], platform: PlatformStyle): void {
  const x = 19.25;
  placeRow(out, ROW_NUMBER, platform, [
    ['NumLock', 1], ['NumpadDivide', 1], ['NumpadMultiply', 1], ['NumpadSubtract', 1],
  ], x);
  placeRow(out, ROW_QWERTY, platform, [['Numpad7', 1], ['Numpad8', 1], ['Numpad9', 1]], x);
  out.push(key('NumpadAdd', x + 3, ROW_QWERTY, 1, 2, platform));
  placeRow(out, ROW_HOME, platform, [['Numpad4', 1], ['Numpad5', 1], ['Numpad6', 1]], x);
  placeRow(out, ROW_BOTTOM, platform, [['Numpad0', 2], ['NumpadDecimal', 1], ['NumpadEnter', 1]], x);
}

const ENTER_LABEL: Readonly<Record<EnterStyle, string>> = { ansi: 'ANSI', iso: 'ISO' };
const FORM_LABEL: Readonly<Record<FormFactor, string>> = {
  laptop: 'Laptop 75%',
  tkl: 'TKL 80%',
  full: 'Full 100%',
};
const PLATFORM_LABEL: Readonly<Record<PlatformStyle, string>> = { windows: 'Windows', mac: 'Mac' };

/** Builds one of the 12 physical variants. */
export function buildGeometry(options: GeometryOptions): PhysicalGeometry {
  const keys: GeometryKey[] = [];
  buildMainBlock(keys, options);
  if (options.formFactor !== 'laptop') buildNavigation(keys, options.platform);
  if (options.formFactor === 'full') buildNumpad(keys, options.platform);
  const width = Math.max(...keys.map((k) => k.x + k.width));
  const height = Math.max(...keys.map((k) => k.y + k.height));
  return {
    id: `${options.enter}-${options.formFactor}-${options.platform}`,
    label: `${ENTER_LABEL[options.enter]} · ${FORM_LABEL[options.formFactor]} · ${PLATFORM_LABEL[options.platform]}`,
    options: { ...options },
    width,
    height,
    keys,
  };
}

export const ENTER_OPTIONS: Array<{ value: EnterStyle; label: string }> = [
  { value: 'iso', label: msg('ISO (tall Enter)') },
  { value: 'ansi', label: msg('ANSI (wide Enter)') },
];
export const FORM_FACTOR_OPTIONS: Array<{ value: FormFactor; label: string }> = [
  { value: 'laptop', label: msg('Laptop (75%)') },
  { value: 'tkl', label: msg('Tenkeyless (80%)') },
  { value: 'full', label: msg('Full-size (100%)') },
];
export const PLATFORM_OPTIONS: Array<{ value: PlatformStyle; label: string }> = [
  { value: 'windows', label: 'Windows' },
  { value: 'mac', label: 'Mac' },
];
