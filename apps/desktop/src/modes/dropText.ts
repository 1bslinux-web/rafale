// dropText.ts — reads a file dropped on the window as text, refusing what is not text.
import { decodeTextBytes, msg } from '@rafale/ui';

/** Larger files are not typing material (and would freeze the preview). */
export const MAX_DROP_BYTES = 2 * 1024 * 1024;

export type DropResult = { ok: true; text: string } | { ok: false; reason: string };

export const DROP_TOO_LARGE = msg('That file is too large. Drop a text file under 2 MB.');
export const DROP_NOT_TEXT = msg('That file is not text. Drop a .txt, .md or code file.');

export async function readDroppedText(file: Blob & { name?: string }): Promise<DropResult> {
  if (file.size > MAX_DROP_BYTES) return { ok: false, reason: DROP_TOO_LARGE };
  const text = decodeTextBytes(new Uint8Array(await file.arrayBuffer()));
  // A NUL character, other C0 control characters, or many replacement characters mean
  // binary data (a Windows-1252 text file decodes as text, not as U+FFFD).
  const bad = (text.match(/\uFFFD/g) ?? []).length;
  const controls = (text.match(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g) ?? []).length;
  if (controls > 0 || bad > Math.max(4, text.length / 200)) return { ok: false, reason: DROP_NOT_TEXT };
  return { ok: true, text };
}
