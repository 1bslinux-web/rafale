import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { KeyInput, LogicalLayout } from '@rafale/core';
import { parseKeyboardLayouts } from '../src/keyboards/catalog';
import { useSmartTypingInput } from '../src/keyboards/useSmartTypingInput';

const docPath = resolve(process.cwd(), '../../data/keyboards/layouts.json');
const layouts: LogicalLayout[] = parseKeyboardLayouts(JSON.parse(readFileSync(docPath, 'utf8')));
const trQ = layouts.find((l) => l.id === 'tr-Q')!;
const frFr = layouts.find((l) => l.id === 'fr-FR')!;

type Ev = {
  key: string;
  code: string;
  shiftKey?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  getModifierState?: (k: string) => boolean;
};

function setup(layout: LogicalLayout) {
  const out: KeyInput[] = [];
  const { result } = renderHook(() => useSmartTypingInput({ layout, onKey: (i) => out.push(i) }));
  return { out, result };
}

describe('useSmartTypingInput', () => {
  it('resolves physical keys through the selected layout layers', () => {
    const { out, result } = setup(trQ);
    let handled = false;
    act(() => {
      handled = result.current.handleKeyDown({
        key: '4',
        code: 'Digit4',
        altKey: true,
        ctrlKey: false,
        metaKey: false,
        getModifierState: (k) => k === 'AltGraph',
      });
    });
    expect(handled).toBe(true);
    expect(out).toEqual([{ kind: 'char', char: '$' }]);
  });

  it('handles dead key sequence, keeps pending state and cancels on Backspace/Escape', () => {
    const { out, result } = setup(frFr);
    act(() => {
      result.current.handleKeyDown({ key: '^', code: 'BracketLeft' });
    });
    expect(result.current.pendingDead).toBe('^');
    expect(out).toHaveLength(0);

    act(() => {
      result.current.handleKeyDown({ key: 'Dead', code: 'ShiftLeft', shiftKey: true });
    });
    expect(result.current.pendingDead).toBe('^');

    act(() => {
      result.current.handleKeyDown({ key: 'e', code: 'KeyE' });
    });
    expect(out).toEqual([{ kind: 'char', char: 'ê' }]);
    expect(result.current.pendingDead).toBeNull();

    // Backspace cancels the pending dead key and does not produce a backspace on its own
    act(() => {
      result.current.handleKeyDown({ key: '^', code: 'BracketLeft' });
    });
    act(() => {
      result.current.handleKeyDown({ key: 'Backspace', code: 'Backspace' });
    });
    expect(result.current.pendingDead).toBeNull();
    expect(out).toHaveLength(1);

    // Escape cancels the pending dead key too
    act(() => {
      result.current.handleKeyDown({ key: '^', code: 'BracketLeft' });
    });
    act(() => {
      result.current.handleKeyDown({ key: 'Escape', code: 'Escape' });
    });
    expect(result.current.pendingDead).toBeNull();
  });

  it('finishes a dead key with Space (tr-Q: ^ then Space types ^)', () => {
    const { out, result } = setup(trQ);
    act(() => {
      result.current.handleKeyDown({ key: '^', code: 'Digit3', shiftKey: true });
    });
    expect(result.current.pendingDead).toBe('^');
    act(() => {
      result.current.handleKeyDown({ key: ' ', code: 'Space' });
    });
    expect(out).toEqual([{ kind: 'char', char: '^' }]);
    expect(result.current.pendingDead).toBeNull();
  });

  it('uses the layout space composition for a pending dead key (fr-CH: ¨ then Space types ")', () => {
    const frCh = layouts.find((l) => l.id === 'fr-CH')!;
    const { out, result } = setup(frCh);
    act(() => {
      result.current.handleKeyDown({ key: '¨', code: 'BracketRight' });
    });
    expect(result.current.pendingDead).toBe('¨');
    act(() => {
      result.current.handleKeyDown({ key: ' ', code: 'Space' });
    });
    expect(out).toEqual([{ kind: 'char', char: '"' }]);
    expect(result.current.pendingDead).toBeNull();
  });

  it('passes special keys through when no dead key is pending', () => {
    const { out, result } = setup(trQ);
    act(() => {
      result.current.handleKeyDown({ key: 'Backspace', code: 'Backspace' });
      result.current.handleKeyDown({ key: 'Enter', code: 'Enter' });
      result.current.handleKeyDown({ key: ' ', code: 'Space' });
    });
    expect(out).toEqual([
      { kind: 'backspace' },
      { kind: 'enter', char: '\n' },
      { kind: 'space', char: ' ' },
    ]);
  });

  it('ignores ctrl/meta shortcuts and falls back to native key for unknown codes', () => {
    const { out, result } = setup(trQ);
    let handled = true;
    act(() => {
      handled = result.current.handleKeyDown({ key: 'c', code: 'KeyC', ctrlKey: true });
    });
    expect(handled).toBe(false);
    expect(out).toHaveLength(0);
    act(() => {
      handled = result.current.handleKeyDown({ key: 'q', code: 'UnknownKey' });
    });
    expect(handled).toBe(true);
    expect(out).toEqual([{ kind: 'char', char: 'q' }]);
  });

  it('ignores left Alt, Ctrl+Alt non-AltGr, Tab and IME composition events', () => {
    const { out, result } = setup(trQ);
    let handled = true;
    act(() => {
      handled = result.current.handleKeyDown({ key: 'a', code: 'KeyA', altKey: true, ctrlKey: false });
    });
    expect(handled).toBe(false);
    act(() => {
      handled = result.current.handleKeyDown({ key: ' ', code: 'Space', altKey: true, ctrlKey: false });
    });
    expect(handled).toBe(false);
    act(() => {
      handled = result.current.handleKeyDown({ key: 'Tab', code: 'Tab' });
    });
    expect(handled).toBe(false);
    act(() => {
      handled = result.current.handleKeyDown({ key: 'a', code: 'KeyA', isComposing: true });
    });
    expect(handled).toBe(false);
    expect(out).toHaveLength(0);
  });

  it('resets pending when the machine resets', () => {
    const { result } = setup(frFr);
    act(() => {
      result.current.handleKeyDown({ key: '^', code: 'BracketLeft' });
    });
    expect(result.current.pendingDead).toBe('^');
    act(() => {
      result.current.reset();
    });
    expect(result.current.pendingDead).toBeNull();
  });
});
