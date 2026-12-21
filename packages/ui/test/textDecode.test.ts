import { describe, expect, it } from 'vitest';
import { decodeTextBytes } from '../src/utils/textDecode';

describe('decodeTextBytes', () => {
  it('decodes UTF-8 and strips a UTF-8 BOM', () => {
    expect(decodeTextBytes(new TextEncoder().encode('héllo'))).toBe('héllo');
    expect(decodeTextBytes(new Uint8Array([0xef, 0xbb, 0xbf, 0x68, 0x69]))).toBe('hi');
  });

  it('falls back to Windows-1252 for legacy files', () => {
    // "café" in Windows-1252: 63 61 66 e9
    expect(decodeTextBytes(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toBe('café');
  });

  it('decodes UTF-16 with a byte-order mark', () => {
    expect(decodeTextBytes(new Uint8Array([0xff, 0xfe, 0x68, 0x00, 0x69, 0x00]))).toBe('hi');
    expect(decodeTextBytes(new Uint8Array([0xfe, 0xff, 0x00, 0x68, 0x00, 0x69]))).toBe('hi');
  });
});
