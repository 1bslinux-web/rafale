// catalog.ts — helpers for the logical keyboard layout catalogue.
// The data comes from static JSON through apps/desktop/src/keyboard-data.ts; this module
// only validates it and groups layouts by language (the UI package does not import the data file).
import type { KeyCap, KeyboardLayoutsDoc, LogicalLayout } from '@rafale/core';

/** Supported layout ids in the data catalogue (a fixed list for settings validation). */
export const KNOWN_LAYOUT_LANGUAGES: Readonly<Record<string, string>> = Object.freeze({
  'fr-CH': 'fr',
  'de-CH': 'de',
  'tr-Q': 'tr',
  'tr-F': 'tr',
  'fr-FR': 'fr',
  'fr-CA': 'fr',
  'de-DE': 'de',
  'en-US': 'en',
  'es-ES': 'es',
  'it-IT': 'it',
  'pt-PT': 'pt',
  'en-DV': 'en',
  'en-CO': 'en',
  'en-GB': 'en',
});

export const KNOWN_LAYOUT_IDS: readonly string[] = Object.keys(KNOWN_LAYOUT_LANGUAGES);

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function assertString(value: unknown, field: string, id: string): void {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Keyboard layout ${id}: '${field}' must be a string`);
  }
}

function validateLayout(raw: unknown, index: number): LogicalLayout {
  if (!isRecord(raw)) throw new Error(`Keyboard layout #${index}: not an object`);
  const id = typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : `#${index}`;
  assertString(raw.id, 'id', id);
  assertString(raw.language, 'language', id);
  assertString(raw.languageLabel, 'languageLabel', id);
  assertString(raw.name, 'name', id);

  if (!isRecord(raw.keys) || Object.keys(raw.keys).length === 0) {
    throw new Error(`Keyboard layout ${id}: 'keys' must not be empty`);
  }
  for (const [code, cap] of Object.entries(raw.keys)) {
    if (!isRecord(cap) || typeof cap.normal !== 'string') {
      throw new Error(`Keyboard layout ${id}: the normal layer of '${code}' must be a string`);
    }
  }
  if (!isRecord(raw.deadKeys)) throw new Error(`Keyboard layout ${id}: 'deadKeys' must be an object`);
  if (!isRecord(raw.fingerprint)) throw new Error(`Keyboard layout ${id}: 'fingerprint' must be an object`);
  if (
    raw.windowsKlid !== undefined &&
    (typeof raw.windowsKlid !== 'string' || !/^[0-9A-F]{8}$/.test(raw.windowsKlid))
  ) {
    throw new Error(`Keyboard layout ${id}: 'windowsKlid' must be 8 uppercase hex digits`);
  }

  const keys: Record<string, KeyCap> = {};
  for (const [code, cap] of Object.entries(raw.keys as Record<string, KeyCap>)) {
    keys[code] = cap;
  }
  return {
    id: raw.id as string,
    language: raw.language as string,
    languageLabel: raw.languageLabel as string,
    name: raw.name as string,
    ...(typeof raw.variant === 'string' ? { variant: raw.variant } : {}),
    ...(typeof raw.windowsKlid === 'string' ? { windowsKlid: raw.windowsKlid } : {}),
    fingerprint: raw.fingerprint as LogicalLayout['fingerprint'],
    keys,
    deadKeys: raw.deadKeys as LogicalLayout['deadKeys'],
  };
}

/** Validates the data/keyboards/layouts.json document and returns its layouts. */
export function parseKeyboardLayouts(raw: unknown): LogicalLayout[] {
  if (!isRecord(raw)) throw new Error('The keyboard layouts document must be an object');
  const doc = raw as Partial<KeyboardLayoutsDoc>;
  if (!Array.isArray(doc.layouts) || doc.layouts.length === 0) {
    throw new Error("The keyboard layouts document has no 'layouts'");
  }
  const layouts = doc.layouts.map(validateLayout);
  const ids = new Set<string>();
  for (const l of layouts) {
    if (ids.has(l.id)) throw new Error(`Duplicate keyboard layout id: ${l.id}`);
    ids.add(l.id);
  }
  return layouts;
}

export function findLayout(layouts: readonly LogicalLayout[], id: string): LogicalLayout | undefined {
  return layouts.find((l) => l.id === id);
}

export interface LanguageOption {
  code: string;
  label: string;
}

/** Unique language options in order of first appearance among the layouts. */
export function languageOptions(layouts: readonly LogicalLayout[]): LanguageOption[] {
  const out: LanguageOption[] = [];
  const seen = new Set<string>();
  for (const l of layouts) {
    if (seen.has(l.language)) continue;
    seen.add(l.language);
    out.push({ code: l.language, label: l.languageLabel });
  }
  return out;
}

export function layoutsForLanguage(layouts: readonly LogicalLayout[], language: string): LogicalLayout[] {
  return layouts.filter((l) => l.language === language);
}
