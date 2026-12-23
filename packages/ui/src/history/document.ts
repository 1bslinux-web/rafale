// document.ts — is this text a document Rafale can use? Checked before a stored file is trusted
// and before an import replaces the history.
import { normalizeHistory } from '@rafale/core';
import { normalizeTexts } from './texts';

function parse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

/** A settings or Arcade document: a plain object that no other version has marked as its own. */
export function isRecordDocument(json: string): boolean {
  const value = parse(json);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const { version } = value as { version?: unknown };
  return version === undefined || version === 1;
}

/** A list of saved texts: empty, or with at least one text this version can read. */
export function isTextsDocument(json: string): boolean {
  const value = parse(json);
  return Array.isArray(value) && (value.length === 0 || normalizeTexts(value).length > 0);
}

/** A history document of this version: empty, or with at least one session it can read. */
export function isHistoryDocument(json: string): boolean {
  const value = parse(json) as { version?: unknown; sessions?: unknown } | null | undefined;
  if (value?.version !== 1 || !Array.isArray(value.sessions)) return false;
  return value.sessions.length === 0 || normalizeHistory(value).sessions.length > 0;
}

/** A history worth importing: at least one session survives normalization. */
export function isHistoryExport(json: string): boolean {
  return isHistoryDocument(json) && normalizeHistory(parse(json)).sessions.length > 0;
}
