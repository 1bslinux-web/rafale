// textDecode.ts — decode dropped text files: UTF-8 (with or without BOM), UTF-16 with a
// byte-order mark, and Windows-1252 as a fallback for legacy .txt files.

/**
 * Decodes a text file's bytes. A UTF-16 BOM selects UTF-16; otherwise valid UTF-8 is used
 * (TextDecoder strips a UTF-8 BOM); invalid UTF-8 falls back to Windows-1252.
 */
export function decodeTextBytes(bytes: Uint8Array): string {
  if (bytes.length >= 2) {
    const first = bytes[0]!;
    const second = bytes[1]!;
    if (first === 0xff && second === 0xfe) {
      return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    }
    if (first === 0xfe && second === 0xff) {
      return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
