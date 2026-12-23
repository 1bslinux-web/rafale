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

interface LayoutResolveIndex {
  directHits: Map<string, DirectHit>;
  deadHits: Map<string, DirectHit>;
  composed: Map<string, { deadChar: string; baseChar: string }>;
  spaceHit: DirectHit | null;
}

const resolveIndexCache = new WeakMap<LogicalLayout, LayoutResolveIndex>();

function isDeadLayer(cap: KeyCap, layer: LayerName): boolean {
  return cap.dead?.includes(layer) ?? false;
}

function buildResolveIndex(layout: LogicalLayout): LayoutResolveIndex {
  const directHits = new Map<string, DirectHit>();
  const deadHits = new Map<string, DirectHit>();
  const entries = Object.entries(layout.keys);

  for (const layer of LAYER_ORDER) {
    for (const [key, cap] of entries) {
      const ch = cap[layer];
      if (ch === undefined) continue;
      if (isDeadLayer(cap, layer)) {
        if (!deadHits.has(ch)) deadHits.set(ch, { key, layer, dead: true });
      } else if (!directHits.has(ch)) {
        directHits.set(ch, { key, layer, dead: false });
      }
    }
  }

  const composed = new Map<string, { deadChar: string; baseChar: string }>();
  for (const [deadChar, table] of Object.entries(layout.deadKeys)) {
    if (!deadHits.has(deadChar)) continue;
    for (const [baseChar, out] of Object.entries(table)) {
      if (composed.has(out) || !directHits.has(baseChar)) continue;
      composed.set(out, { deadChar, baseChar });
    }
  }

  return {
    directHits,
    deadHits,
    composed,
    spaceHit: directHits.get(' ') ?? null,
  };
}

function getResolveIndex(layout: LogicalLayout): LayoutResolveIndex {
  let index = resolveIndexCache.get(layout);
  if (index === undefined) {
    index = buildResolveIndex(layout);
    resolveIndexCache.set(layout, index);
  }
  return index;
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
 * - dead key composition: [dead key step, base character step] (e.g. 'ê' → '^' then KeyE)
 * - literal dead key: [dead key step, Space] (e.g. '^' → '^' then Space)
 * Returns null when the character cannot be typed on the layout.
 */
export function resolveCharacter(
  layout: LogicalLayout,
  ch: string,
): (ComboStep | DeadComboStep)[] | null {
  if (!ch) return null;

  const index = getResolveIndex(layout);

  // 1) Direct (non-dead) key match.
  const direct = index.directHits.get(ch);
  if (direct !== undefined) return [stepOf(direct, ch)];

  // 2) The target itself is a dead character: type the dead key and then Space. Only when
  //    the layout's space combination yields that character (fr-CH '¨' + ' ' → '"').
  const dead = index.deadHits.get(ch);
  if (dead !== undefined && index.spaceHit !== null && layout.deadKeys[ch]?.[' '] === ch) {
    return [stepOf(dead, ch), { key: index.spaceHit.key, modifiers: modifiersOf(index.spaceHit.layer) }];
  }

  // 3) Dead key composition: deadChar + baseChar → ch.
  const pair = index.composed.get(ch);
  if (pair !== undefined) {
    const deadHit = index.deadHits.get(pair.deadChar);
    const baseHit = index.directHits.get(pair.baseChar);
    if (deadHit !== undefined && baseHit !== undefined) {
      const deadStep: DeadComboStep = {
        key: deadHit.key,
        modifiers: modifiersOf(deadHit.layer),
        dead: pair.deadChar,
      };
      const baseStep: ComboStep = { key: baseHit.key, modifiers: modifiersOf(baseHit.layer) };
      return [deadStep, baseStep];
    }
  }
  return null;
}
