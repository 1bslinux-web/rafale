// highlight.ts — combination step → physical keys to light up plus hand and fingertips.
import type { ComboStep, DeadComboStep, KeyCode } from '@rafale/core';
import type { GeometryKey, PhysicalGeometry, ZoneId } from './types';
import type { HandTip } from '../components/HandGuide';

export type ComboSteps = readonly (ComboStep | DeadComboStep)[];
export type KeyMark = 'target' | 'mod';

const keyMapCache = new WeakMap<PhysicalGeometry, Map<KeyCode, GeometryKey>>();

function geometryKeyMap(geometry: PhysicalGeometry): Map<KeyCode, GeometryKey> {
  let map = keyMapCache.get(geometry);
  if (map === undefined) {
    map = new Map<KeyCode, GeometryKey>();
    for (const k of geometry.keys) map.set(k.code, k);
    keyMapCache.set(geometry, map);
  }
  return map;
}

/** The target key plus required modifier keys for the active step (opposite-hand Shift, AltRight). */
export function comboHighlightKeys(
  geometry: PhysicalGeometry,
  combo: ComboSteps | null | undefined,
  activeStep: number,
): Map<KeyCode, KeyMark> {
  const out = new Map<KeyCode, KeyMark>();
  if (!combo || combo.length === 0) return out;
  const step = combo[Math.min(Math.max(activeStep, 0), combo.length - 1)];
  if (!step) return out;
  out.set(step.key, 'target');
  const targetGeo = geometryKeyMap(geometry).get(step.key);
  for (const mod of step.modifiers) {
    if (mod === 'altGr') {
      out.set('AltRight', 'mod');
    } else if (targetGeo === undefined) {
      out.set('ShiftLeft', 'mod');
      out.set('ShiftRight', 'mod');
    } else if (targetGeo.finger.endsWith('L')) {
      out.set('ShiftRight', 'mod');
    } else {
      out.set('ShiftLeft', 'mod');
    }
  }
  return out;
}

/** ZoneId → hand and finger index (0=pinky … 4=thumb): '5L' → L/0, '1R' → R/4. */
export function zoneToTip(zone: ZoneId): HandTip {
  const hand = zone.endsWith('L') ? 'L' : 'R';
  const finger = Math.min(4, Math.max(0, 5 - Number(zone[0])));
  return { hand, finger };
}

/** Unique hand and finger hints for the given physical key codes. */
export function tipsForKeys(geometry: PhysicalGeometry, keys: Iterable<KeyCode>): HandTip[] {
  const byCode = geometryKeyMap(geometry);
  const seen = new Set<string>();
  const out: HandTip[] = [];
  for (const code of keys) {
    const geo = byCode.get(code);
    if (!geo) continue;
    const tip = zoneToTip(geo.finger);
    const key = `${tip.hand}:${tip.finger}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tip);
  }
  return out;
}
