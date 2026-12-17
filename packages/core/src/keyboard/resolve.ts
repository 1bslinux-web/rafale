import { LAYER_MODIFIERS, LAYER_ORDER } from './layers';
import type {
  ComboStep,
  DeadComboStep,
  KeyCap,
  KeyCode,
  LayerName,
  LogicalLayout,
  ModifierName,
} from './types';

export { layoutCharFor } from './input';

interface DirectHit {
  key: KeyCode;
  layer: LayerName;
  dead: boolean;
}

function isDeadLayer(cap: KeyCap, layer: LayerName): boolean {
  return cap.dead?.includes(layer) ?? false;
}

/** Finds a character on the layout keys: non-dead matches first, then dead key matches. */
function findCharHit(layout: LogicalLayout, ch: string, deadOnly: boolean): DirectHit | null {
  for (const deadPass of deadOnly ? [true] : [false, true]) {
    for (const layer of LAYER_ORDER) {
      for (const [key, cap] of Object.entries(layout.keys)) {
        if (cap[layer] !== ch) continue;
        const dead = isDeadLayer(cap, layer);
        if (deadPass && !dead) continue;
        if (!deadPass && dead) continue;
        return { key, layer, dead };
      }
    }
  }
  return null;
}

function modifiersOf(layer: LayerName): ModifierName[] {
  return [...LAYER_MODIFIERS[layer]];
}

function stepOf(hit: DirectHit, ch: string): ComboStep | DeadComboStep {
  const base: ComboStep = { key: hit.key, modifiers: modifiersOf(hit.layer) };
  return hit.dead ? { ...base, dead: ch } : base;
}

/**
 * Returns the steps needed to type a character:
 * - one step: target key plus modifiers (e.g. TR-Q '$' → Digit4 + altGr)
 * - dead key: [dead key step, base character step] (e.g. 'ê' → '^' then KeyE)
 * Bulunamazsa null.
 */
export function resolveCharacter(
  layout: LogicalLayout,
  ch: string,
): (ComboStep | DeadComboStep)[] | null {
  if (!ch) return null;

  // 1) Direct (non-dead) key match.
  const direct = findCharHit(layout, ch, false);
  if (direct) return [stepOf(direct, ch)];

  // 2) The target itself is a dead character (e.g. '^').
  const deadLiteral = findCharHit(layout, ch, true);
  if (deadLiteral) return [stepOf(deadLiteral, ch)];

  // 3) Dead key composition: deadChar + baseChar → ch.
  for (const [deadChar, table] of Object.entries(layout.deadKeys)) {
    for (const [baseChar, composed] of Object.entries(table)) {
      if (composed !== ch) continue;
      const deadHit = findCharHit(layout, deadChar, true) ?? findCharHit(layout, deadChar, false);
      const baseHit = findCharHit(layout, baseChar, false);
      if (!deadHit || !baseHit) return null;
      const deadStep: DeadComboStep = {
        key: deadHit.key,
        modifiers: modifiersOf(deadHit.layer),
        dead: deadChar,
      };
      const baseStep: ComboStep = { key: baseHit.key, modifiers: modifiersOf(baseHit.layer) };
      return [deadStep, baseStep];
    }
  }
  return null;
}
