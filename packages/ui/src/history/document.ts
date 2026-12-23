// document.ts — is this text a document Rafale can use? Checked before a stored file is trusted
// and before an import replaces the history.
import { normalizeHistory } from '@rafale/core';

function parse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

/** Any JSON object or array: the shape every stored document has. */
export function isJsonDocument(json: string): boolean {
  const value = parse(json);
  return typeof value === 'object' && value !== null;
}

/** A history document of this version (it may be empty). */
export function isHistoryDocument(json: string): boolean {
  const value = parse(json) as { version?: unknown; sessions?: unknown } | null | undefined;
  return value?.version === 1 && Array.isArray(value.sessions);
}

/** A history worth importing: at least one session survives normalization. */
export function isHistoryExport(json: string): boolean {
  return isHistoryDocument(json) && normalizeHistory(parse(json)).sessions.length > 0;
}
