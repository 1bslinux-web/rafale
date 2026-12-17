/**
 * Smart keyboard model types — plain data, independent of UI and OS.
 * The physical key id is KeyboardEvent.code ('KeyQ', 'Digit4', 'IntlBackslash' ...).
 */

export type KeyCode = string;
export type LayerName = 'normal' | 'shift' | 'altGr' | 'shiftAltGr';
export type ModifierName = 'shift' | 'altGr';

export interface KeyCap {
  normal?: string;
  shift?: string;
  altGr?: string;
  shiftAltGr?: string;
  /** Layers that are dead keys; the value on that layer is the dead character (e.g. '^'). */
  dead?: LayerName[];
}

export interface LogicalLayout {
  id: string;
  /** Language code: 'tr' | 'fr' | 'en' | 'de' ... */
  language: string;
  languageLabel: string;
  name: string;
  variant?: string;
  /** Windows keyboard layout id (KLID) of the layout, e.g. "0000041F" for Turkish Q. */
  windowsKlid?: string;
  /** Sample normal-layer characters by code, for automatic detection. */
  fingerprint: Partial<Record<KeyCode, string>>;
  keys: Record<KeyCode, KeyCap>;
  /** deadChar → baseChar → composed (e.g. '^' → 'e' → 'ê'). */
  deadKeys: Record<string, Record<string, string>>;
}

export interface ComboStep {
  key: KeyCode;
  modifiers: ModifierName[];
}

export interface DeadComboStep extends ComboStep {
  dead: string;
}

export interface PhysicalInput {
  code: KeyCode;
  shift: boolean;
  altGr: boolean;
}

export type ResolvedInput =
  | { type: 'char'; char: string }
  | { type: 'dead'; dead: string }
  | { type: 'none' };

export interface KeyboardLayoutsDoc {
  version: number;
  source?: string;
  layouts: LogicalLayout[];
}
