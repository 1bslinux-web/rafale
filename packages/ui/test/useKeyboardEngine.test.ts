import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { LogicalLayout } from '@rafale/core';
import { parseKeyboardLayouts } from '../src/keyboards/catalog';
import { useKeyboardEngine } from '../src/keyboards/useKeyboardEngine';
import { defaultSettings, type KeyboardSelection } from '../src/settings';

const DEFAULT_SETTINGS = defaultSettings();

const docPath = resolve(process.cwd(), '../../data/keyboards/layouts.json');
const layouts: LogicalLayout[] = parseKeyboardLayouts(JSON.parse(readFileSync(docPath, 'utf8')));

describe('useKeyboardEngine', () => {
  it('resolves the selected layout and geometry and gives combo hints', () => {
    const selection: KeyboardSelection = {
      language: 'tr',
      layoutId: 'tr-Q',
      geometry: { enter: 'iso', formFactor: 'laptop', platform: 'windows' },
    };
    const { result } = renderHook(() =>
      useKeyboardEngine({ layouts, selection, onChange: vi.fn() }),
    );
    expect(result.current.layout.id).toBe('tr-Q');
    expect(result.current.geometry.id).toBe('iso-laptop-windows');
    expect(result.current.comboFor('$')).toEqual([{ key: 'Digit4', modifiers: ['altGr'] }]);
    expect(result.current.comboFor(null)).toBeNull();
    expect(result.current.languages.map((l) => l.code)).toEqual(['fr', 'de', 'tr', 'en', 'es', 'it', 'pt']);
  });

  it('falls back to a valid layout when the stored selection is unknown', () => {
    const selection: KeyboardSelection = {
      language: 'xx',
      layoutId: 'missing',
      geometry: DEFAULT_SETTINGS.keyboard.geometry,
    };
    const { result } = renderHook(() =>
      useKeyboardEngine({ layouts, selection, onChange: vi.fn() }),
    );
    expect(result.current.layout.id).toBe(layouts[0].id);
  });

  it('setSelection forwards a normalized selection to onChange', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useKeyboardEngine({ layouts, selection: DEFAULT_SETTINGS.keyboard, onChange }),
    );
    result.current.setSelection({
      language: 'tr',
      layoutId: 'tr-F',
      geometry: { enter: 'ansi', formFactor: 'tkl', platform: 'mac' },
    });
    expect(onChange).toHaveBeenCalledWith({
      language: 'tr',
      layoutId: 'tr-F',
      geometry: { enter: 'ansi', formFactor: 'tkl', platform: 'mac' },
    });
  });
});
