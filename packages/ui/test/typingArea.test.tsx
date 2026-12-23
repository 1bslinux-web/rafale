import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { TypingArea } from '../src/components/TypingArea';

describe('TypingArea custom key handler', () => {
  const baseProps = {
    text: 'abc',
    results: ['pending', 'pending', 'pending'] as const,
    position: 0,
    fontScale: 1,
    onKey: vi.fn(),
  };

  it('uses onKeyEvent instead of the default mapper when provided', () => {
    const onKey = vi.fn();
    const onKeyEvent = vi.fn().mockReturnValue(true);
    render(<TypingArea {...baseProps} onKey={onKey} onKeyEvent={onKeyEvent} />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'a', code: 'KeyA' });
    expect(onKeyEvent).toHaveBeenCalledTimes(1);
    expect(onKey).not.toHaveBeenCalled();
  });

  it('keeps the default key mapper when onKeyEvent is absent', () => {
    const onKey = vi.fn();
    render(<TypingArea {...baseProps} onKey={onKey} />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'a', code: 'KeyA' });
    expect(onKey).toHaveBeenCalledWith({ kind: 'char', char: 'a' });
  });

  it('does not swallow Ctrl+K or Tab while focus is lost', () => {
    render(<TypingArea {...baseProps} />);
    const box = screen.getByRole('textbox');
    fireEvent.blur(box);
    const ctrlK = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true });
    window.dispatchEvent(ctrlK);
    expect(ctrlK.defaultPrevented).toBe(false);
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    window.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
  });
});
