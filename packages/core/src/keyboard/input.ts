import { layerFor } from './layers';
import type { LogicalLayout, PhysicalInput, ResolvedInput } from './types';

/**
 * Resolves a physical key plus modifier state on the selected logical layout.
 * A dead key layer comes back as 'dead'; modifier-only or unknown keys as 'none'.
 */
export function layoutCharFor(layout: LogicalLayout, input: PhysicalInput): ResolvedInput {
  const cap = layout.keys[input.code];
  if (!cap) return { type: 'none' };
  const layer = layerFor(input.shift, input.altGr);
  const value = cap[layer];
  if (value === undefined) return { type: 'none' };
  if (cap.dead?.includes(layer)) return { type: 'dead', dead: value };
  return { type: 'char', char: value };
}
