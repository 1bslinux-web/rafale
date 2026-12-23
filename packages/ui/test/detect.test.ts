import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { LogicalLayout } from '@rafale/core';
import {
  detectLayoutFromMap,
  detectWebKeyboard,
  layoutIdForKlid,
  subscribeWebLayoutChange,
  type LayoutMapLike,
} from '../src/keyboards/detect';
import { parseKeyboardLayouts } from '../src/keyboards/catalog';

const docPath = resolve(process.cwd(), '../../data/keyboards/layouts.json');
const layouts: LogicalLayout[] = parseKeyboardLayouts(JSON.parse(readFileSync(docPath, 'utf8')));

function mapFromLayout(layout: LogicalLayout): LayoutMapLike {
  return {
    forEach(cb) {
      for (const [code, cap] of Object.entries(layout.keys)) {
        if (cap.normal !== undefined) cb(cap.normal, code);
      }
    },
  };
}

describe('detectLayoutFromMap', () => {
  it('recognizes every catalog layout from its own normal layer', () => {
    for (const layout of layouts) {
      const hit = detectLayoutFromMap(layouts, mapFromLayout(layout));
      expect(hit?.layoutId, layout.id).toBe(layout.id);
      expect(hit?.language).toBe(layout.language);
    }
  });

  it('returns null for an empty or unrelated map', () => {
    const empty: LayoutMapLike = { forEach() {} };
    expect(detectLayoutFromMap(layouts, empty)).toBeNull();
    const junk: LayoutMapLike = {
      forEach(cb) {
        cb('?', 'KeyQ');
        cb('?', 'KeyW');
        cb('?', 'KeyY');
        cb('?', 'Semicolon');
      },
    };
    expect(detectLayoutFromMap(layouts, junk)).toBeNull();
  });
});

describe('layoutIdForKlid', () => {
  it('maps the Windows layout ids (KLID) to the catalog layouts', () => {
    expect(layoutIdForKlid(layouts, '0000041F')).toBe('tr-Q');
    expect(layoutIdForKlid(layouts, '0001041f')).toBe('tr-F');
    expect(layoutIdForKlid(layouts, '00000409')).toBe('en-US');
    expect(layoutIdForKlid(layouts, '0000040C')).toBe('fr-FR');
    expect(layoutIdForKlid(layouts, '00001009')).toBe('fr-CA');
    expect(layoutIdForKlid(layouts, '0000100C')).toBe('fr-CH');
    expect(layoutIdForKlid(layouts, '00000407')).toBe('de-DE');
    expect(layoutIdForKlid(layouts, '00000807')).toBe('de-CH');
    expect(layoutIdForKlid(layouts, '0000040A')).toBe('es-ES');
    expect(layoutIdForKlid(layouts, '00000410')).toBe('it-IT');
    expect(layoutIdForKlid(layouts, '00000816')).toBe('pt-PT');
    expect(layoutIdForKlid(layouts, '00010409')).toBe('en-DV');
    expect(layoutIdForKlid(layouts, '00060409')).toBe('en-CO');
    expect(layoutIdForKlid(layouts, '00000809')).toBe('en-GB');
  });

  it('accepts the short form and rejects unknown or malformed ids', () => {
    expect(layoutIdForKlid(layouts, '041F')).toBe('tr-Q');
    expect(layoutIdForKlid(layouts, '00000419')).toBeNull();
    expect(layoutIdForKlid(layouts, 'not-a-klid')).toBeNull();
    expect(layoutIdForKlid(layouts, '')).toBeNull();
  });
});

describe('detectWebKeyboard', () => {
  it('uses navigator.keyboard.getLayoutMap when available', async () => {
    const trQ = layouts.find((l) => l.id === 'tr-Q')!;
    const nav = {
      keyboard: { getLayoutMap: vi.fn().mockResolvedValue(mapFromLayout(trQ)) },
    } as unknown as Navigator;
    await expect(detectWebKeyboard(layouts, nav)).resolves.toMatchObject({ layoutId: 'tr-Q', language: 'tr' });
  });

  it('returns null when the API is missing or rejects', async () => {
    await expect(detectWebKeyboard(layouts, {} as Navigator)).resolves.toBeNull();
    const rejecting = {
      keyboard: { getLayoutMap: vi.fn().mockRejectedValue(new Error('denied')) },
    } as unknown as Navigator;
    await expect(detectWebKeyboard(layouts, rejecting)).resolves.toBeNull();
  });
});

describe('subscribeWebLayoutChange', () => {
  it('subscribes and unsubscribes when the keyboard API supports events', () => {
    const listeners = new Set<() => void>();
    const kb = {
      addEventListener: vi.fn((_name: string, cb: () => void) => listeners.add(cb)),
      removeEventListener: vi.fn((_name: string, cb: () => void) => listeners.delete(cb)),
    };
    const nav = { keyboard: kb } as unknown as Navigator;
    const cb = vi.fn();
    const unsubscribe = subscribeWebLayoutChange(cb, nav);
    [...listeners].forEach((l) => l());
    expect(cb).toHaveBeenCalledTimes(1);
    unsubscribe();
    expect(kb.removeEventListener).toHaveBeenCalledTimes(1);
    expect(listeners.size).toBe(0);
  });

  it('returns a no-op unsubscribe when unsupported', () => {
    const unsubscribe = subscribeWebLayoutChange(vi.fn(), {} as Navigator);
    expect(() => unsubscribe()).not.toThrow();
  });
});
