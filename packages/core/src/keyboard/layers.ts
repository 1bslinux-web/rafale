import type { LayerName, ModifierName } from './types';

/** All layers, in the fixed order used when resolving characters. */
export const LAYER_ORDER: readonly LayerName[] = ['normal', 'shift', 'altGr', 'shiftAltGr'];

/** Layer → required modifiers (the order is fixed for shiftAltGr). */
export const LAYER_MODIFIERS: Readonly<Record<LayerName, readonly ModifierName[]>> = Object.freeze({
  normal: [],
  shift: ['shift'],
  altGr: ['altGr'],
  shiftAltGr: ['shift', 'altGr'],
});

/** Layer name from the modifier state (shift+altGr together is the top layer). */
export function layerFor(shift: boolean, altGr: boolean): LayerName {
  if (shift && altGr) return 'shiftAltGr';
  if (altGr) return 'altGr';
  if (shift) return 'shift';
  return 'normal';
}
