import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { LogicalLayout } from '@rafale/core';
import { KeyboardPicker } from '../src/components/KeyboardPicker';
import { parseKeyboardLayouts } from '../src/keyboards/catalog';
import { defaultSettings, type KeyboardSelection } from '../src/settings';

const DEFAULT_SETTINGS = defaultSettings();

const docPath = resolve(process.cwd(), '../../data/keyboards/layouts.json');
const layouts: LogicalLayout[] = parseKeyboardLayouts(JSON.parse(readFileSync(docPath, 'utf8')));

function drawer(overrides: Partial<Parameters<typeof KeyboardPicker>[0]> = {}) {
  const props = {
    open: true,
    onClose: vi.fn(),
    layouts,
    selection: DEFAULT_SETTINGS.keyboard as KeyboardSelection,
    onChange: vi.fn(),
    ...overrides,
  };
  const view = render(<KeyboardPicker {...props} />);
  return { ...view, props };
}

describe('KeyboardPicker', () => {
  it('renders nothing when closed and opens a dialog when open', () => {
    const { rerender, props } = drawer({ open: false });
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<KeyboardPicker {...props} open />);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByLabelText('Search languages')).toBeTruthy();
  });

  it('filters languages with the search box and does not leak typed keys outside', () => {
    const outside = vi.fn();
    window.addEventListener('keydown', outside);
    drawer();
    const search = screen.getByLabelText('Search languages');
    fireEvent.change(search, { target: { value: 'türk' } });
    expect(screen.getByRole('button', { name: 'Türkçe' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Français' })).toBeNull();
    fireEvent.keyDown(search, { key: 'a' });
    expect(outside).not.toHaveBeenCalled();
    window.removeEventListener('keydown', outside);
  });

  it('walks through language → layout → geometry and emits selections', () => {
    const { props } = drawer();
    fireEvent.click(screen.getByRole('button', { name: 'Türkçe' }));
    expect(props.onChange).toHaveBeenCalledWith({
      language: 'tr',
      layoutId: 'tr-Q',
      geometry: DEFAULT_SETTINGS.keyboard.geometry,
    });
    // Step 2: two Turkish layouts
    expect(screen.getByRole('button', { name: /Türkçe Q/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Türkçe F/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Türkçe F/ }));
    expect(props.onChange).toHaveBeenLastCalledWith({
      language: 'tr',
      layoutId: 'tr-F',
      geometry: DEFAULT_SETTINGS.keyboard.geometry,
    });
    // Step 3: geometry choices and live preview
    const formSelect = screen.getByLabelText('Keyboard type');
    expect(document.querySelector('.rf-sk--compact')).toBeTruthy();
    fireEvent.change(formSelect, { target: { value: 'full' } });
    expect(props.onChange).toHaveBeenLastCalledWith({
      language: 'tr',
      layoutId: 'tr-F',
      geometry: { ...DEFAULT_SETTINGS.keyboard.geometry, formFactor: 'full' },
    });
  });

  it('closes on Escape and on the close button', () => {
    const { props } = drawer();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(props.onClose).toHaveBeenCalledTimes(1);
    // Escape from the focused search box closes too (the real browser path)
    fireEvent.keyDown(screen.getByLabelText('Search languages'), { key: 'Escape' });
    expect(props.onClose).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(props.onClose).toHaveBeenCalledTimes(3);
  });

  it('applies the detected keyboard', async () => {
    const detect = vi.fn().mockResolvedValue({ layoutId: 'tr-Q', language: 'tr', source: 'web', score: 12 });
    const { props } = drawer({ detect });
    fireEvent.click(screen.getByRole('button', { name: 'Auto-detect keyboard' }));
    await waitFor(() => expect(detect).toHaveBeenCalled());
    await waitFor(() =>
      expect(props.onChange).toHaveBeenCalledWith({
        language: 'tr',
        layoutId: 'tr-Q',
        geometry: DEFAULT_SETTINGS.keyboard.geometry,
      }),
    );
  });
});
