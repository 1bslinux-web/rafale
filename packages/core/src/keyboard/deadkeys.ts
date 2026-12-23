import { layoutCharFor } from './input';
import type { LogicalLayout, PhysicalInput, ResolvedInput } from './types';

/**
 * Dead key state machine: while a dead key is pending, the next base character
 * is composed through the layout's deadKeys table.
 *
 * - Dead key → { type:'dead' }, pending = the dead character
 * - Base character while pending → the composed character if there is one, otherwise the
 *   base character as is; pending is cleared
 * - Another dead key while pending → pending changes (the previous dead key is dropped)
 * - Modifier-only or unknown key → none, pending is kept
 */
export class DeadKeyMachine {
  private readonly layout: LogicalLayout;
  private _pending: string | null = null;

  constructor(layout: LogicalLayout) {
    this.layout = layout;
  }

  get pending(): string | null {
    return this._pending;
  }

  reset(): void {
    this._pending = null;
  }

  handle(input: PhysicalInput): ResolvedInput {
    const resolved = layoutCharFor(this.layout, input);

    if (resolved.type === 'none') return resolved;

    if (resolved.type === 'dead') {
      if (this._pending !== null) {
        const composed = this.layout.deadKeys[this._pending]?.[resolved.dead];
        if (composed !== undefined) {
          this._pending = null;
          return { type: 'char', char: composed };
        }
      }
      this._pending = resolved.dead;
      return resolved;
    }

    if (this._pending === null) return resolved;

    const dead = this._pending;
    this._pending = null;
    const composed = this.layout.deadKeys[dead]?.[resolved.char];
    return { type: 'char', char: composed ?? resolved.char };
  }
}
