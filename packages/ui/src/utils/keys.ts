// keys.ts — DOM keyboard event → core KeyInput. The character comes from KeyboardEvent.key
// (already resolved by the OS layout); the physical key highlight uses KeyboardEvent.code.
import type { KeyInput } from '@rafale/core';

/**
 * Turns a raw keyboard event into a KeyInput; null when it should be ignored.
 * - Backspace / Enter / Space → their own kinds (Enter types '\n').
 * - A single-character key → 'char'.
 * - Ctrl/Meta/Alt combinations are ignored (AltGr is kept: e.g. '@' on many European layouts).
 * - Named keys (Shift, Arrow*, F1…) → null.
 */
export function keyInputFromEvent(e: {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  altGraphKey?: boolean;
  isComposing?: boolean;
  getModifierState?: (key: 'AltGraph') => boolean;
}): KeyInput | null {
  if (e.isComposing === true || e.key === 'Process') return null;
  const altGr = e.altGraphKey === true || e.getModifierState?.('AltGraph') === true;
  if ((e.ctrlKey && !altGr) || e.metaKey || (e.altKey && !altGr)) return null;
  if (e.key === 'Backspace') return { kind: 'backspace' };
  if (e.key === 'Enter') return { kind: 'enter', char: '\n' };
  if (e.key === ' ') return { kind: 'space', char: ' ' };
  if ([...e.key].length === 1) return { kind: 'char', char: e.key };
  return null;
}
