import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ComboHint } from '../src/components/ComboHint';
import type { LogicalLayout } from '@rafale/core';

const layout: LogicalLayout = {
  id: 'test',
  language: 'xx',
  languageLabel: 'Test',
  name: 'Test',
  fingerprint: {},
  keys: {
    Digit4: { normal: '4', shift: '+', altGr: '$' },
    KeyE: { normal: 'e', shift: 'E', altGr: '€' },
    KeyX: { normal: 'x', shift: 'X', altGr: '…', shiftAltGr: '»' },
    BracketLeft: { normal: '^', shift: '¨', dead: ['normal', 'shift'] },
  },
  deadKeys: { '^': { e: 'ê' } },
};

describe('ComboHint', () => {
  it('renders nothing when there is no combo', () => {
    const { container } = render(<ComboHint steps={null} layout={layout} />);
    expect(container.querySelector('.rf-combo')).toBeNull();
  });

  it('shows AltGr + key label for a symbol step', () => {
    const { container } = render(
      <ComboHint steps={[{ key: 'Digit4', modifiers: ['altGr'] }]} layout={layout} />,
    );
    const hint = container.querySelector('.rf-combo')!;
    expect(hint.textContent).toContain('AltGr');
    expect(hint.textContent).toContain('4');
    expect(hint.querySelector('.rf-combo-mod')?.textContent).toBe('AltGr');
    expect(hint.querySelector('.rf-combo-key')?.textContent).toBe('4');
    expect(hint.querySelector('[data-step="0"]')?.className).toContain('rf-combo-step-active');
  });

  it('shows Shift + AltGr in order', () => {
    const { container } = render(
      <ComboHint steps={[{ key: 'KeyX', modifiers: ['shift', 'altGr'] }]} layout={layout} />,
    );
    expect(container.querySelector('.rf-combo')?.textContent).toContain('Shift+AltGr');
  });

  it('renders a dead-key sequence as steps and advances the active step', () => {
    const steps = [
      { key: 'BracketLeft' as const, modifiers: [], dead: '^' },
      { key: 'KeyE' as const, modifiers: [] },
    ];
    const { container, rerender } = render(<ComboHint steps={steps} activeStep={0} layout={layout} />);
    const hint = container.querySelector('.rf-combo')!;
    expect(hint.textContent).toContain('^');
    expect(hint.textContent).toContain('→');
    expect(hint.textContent).toContain('e');
    expect(hint.querySelector('[data-step="0"]')?.className).toContain('rf-combo-step-active');
    expect(hint.querySelector('[data-step="1"]')?.className).not.toContain('rf-combo-step-active');

    rerender(<ComboHint steps={steps} activeStep={1} layout={layout} />);
    expect(container.querySelector('[data-step="1"]')?.className).toContain('rf-combo-step-active');
    expect(container.querySelector('[data-step="0"]')?.className).not.toContain('rf-combo-step-active');
  });
});
