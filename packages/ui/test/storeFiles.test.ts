import { describe, expect, it } from 'vitest';
import { STORE_FILES } from '../../../apps/desktop/src/storeFiles';
import { defaultSettings } from '../src/settings';

const accepts = (name: string, value: unknown) =>
  STORE_FILES.find((file) => file.name === name)!.accepts!(typeof value === 'string' ? value : JSON.stringify(value));
const saved = { id: 'x', title: 'T', text: 'Some text', kind: 'prose', addedAt: 1 };

describe('desktop store files', () => {
  it('accepts what this version writes', () => {
    expect(accepts('settings', defaultSettings())).toBe(true);
    expect(accepts('texts', [])).toBe(true);
    expect(accepts('texts', [saved, { broken: true }])).toBe(true);
    expect(accepts('arcade-best', {})).toBe(true);
    expect(accepts('arcade-best', { 'campaign:normal': 900 })).toBe(true);
  });

  it('refuses documents of another shape or version, so they are set aside', () => {
    for (const name of ['settings', 'arcade-best']) {
      for (const other of [[], { version: 2, data: {} }, 'null', '3', '{']) expect(accepts(name, other), name).toBe(false);
    }
    for (const other of [{ version: 2, texts: [saved] }, [{ body: 'x' }], 'null', '{']) {
      expect(accepts('texts', other)).toBe(false);
    }
  });
});
