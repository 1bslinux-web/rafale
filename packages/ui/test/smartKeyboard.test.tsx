import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import type { LogicalLayout } from '@rafale/core';
import { SmartKeyboard } from '../src/components/SmartKeyboard';
import { buildGeometry } from '../src/keyboards/geometries';

const layout: LogicalLayout = {
  id: 'test',
  language: 'xx',
  languageLabel: 'Test',
  name: 'Test',
  fingerprint: {},
  keys: {
    Digit4: { normal: '4', shift: '+', altGr: '$', shiftAltGr: '¬' },
    KeyE: { normal: 'e', shift: 'E', altGr: '€' },
    KeyP: { normal: 'p', shift: 'P' },
    BracketLeft: { normal: '^', shift: '¨', dead: ['normal', 'shift'] },
  },
  deadKeys: { '^': { e: 'ê' } },
};

const geometry = buildGeometry({ enter: 'iso', formFactor: 'laptop', platform: 'windows' });

function key(container: HTMLElement, code: string): HTMLElement {
  const el = container.querySelector<HTMLElement>(`[data-code="${code}"]`);
  if (!el) throw new Error(`key not found: ${code}`);
  return el;
}

describe('SmartKeyboard', () => {
  it('renders the physical geometry with special-key labels and layout caps', () => {
    const { container } = render(<SmartKeyboard layout={layout} geometry={geometry} />);
    expect(container.querySelectorAll('.rf-sk-key').length).toBe(geometry.keys.length);
    expect(key(container, 'Backspace').textContent).toContain('⌫');
    expect(key(container, 'ShiftLeft').textContent).toContain('Shift');
    expect(key(container, 'IntlBackslash')).toBeTruthy();
    expect(container.querySelector('[data-code="Numpad0"]')).toBeNull();
    expect(container.querySelector('[aria-label]')).toBeTruthy();
  });

  it('shows all four cap layers and marks dead keys', () => {
    const { container } = render(<SmartKeyboard layout={layout} geometry={geometry} />);
    const d4 = key(container, 'Digit4');
    expect(d4.querySelector('.rf-k-cap-n')?.textContent).toBe('4');
    expect(d4.querySelector('.rf-k-cap-s')?.textContent).toBe('+');
    expect(d4.querySelector('.rf-k-cap-g')?.textContent).toBe('$');
    expect(d4.querySelector('.rf-k-cap-sg')?.textContent).toBe('¬');
    const dead = key(container, 'BracketLeft');
    expect(dead.className).toContain('rf-sk-key-dead');
  });

  it('highlights target + AltGr modifier keys together', () => {
    const { container } = render(
      <SmartKeyboard
        layout={layout}
        geometry={geometry}
        combo={[{ key: 'Digit4', modifiers: ['altGr'] }]}
        activeStep={0}
      />,
    );
    expect(key(container, 'Digit4').className).toContain('rf-sk-key-next');
    const altGr = key(container, 'AltRight');
    expect(altGr.className).toContain('rf-sk-key-next');
    expect(altGr.className).toContain('rf-sk-key-mod');
  });

  it('chooses the opposite-hand Shift for the target key', () => {
    const leftTarget = render(
      <SmartKeyboard layout={layout} geometry={geometry} combo={[{ key: 'KeyE', modifiers: ['shift'] }]} />,
    );
    expect(key(leftTarget.container, 'KeyE').className).toContain('rf-sk-key-next');
    expect(key(leftTarget.container, 'ShiftRight').className).toContain('rf-sk-key-next');
    expect(key(leftTarget.container, 'ShiftLeft').className).not.toContain('rf-sk-key-next');

    const rightTarget = render(
      <SmartKeyboard layout={layout} geometry={geometry} combo={[{ key: 'KeyP', modifiers: ['shift'] }]} />,
    );
    expect(key(rightTarget.container, 'ShiftLeft').className).toContain('rf-sk-key-next');
    expect(key(rightTarget.container, 'ShiftRight').className).not.toContain('rf-sk-key-next');
  });

  it('highlights only the current step of a dead-key sequence', () => {
    const steps = [
      { key: 'BracketLeft' as const, modifiers: [], dead: '^' },
      { key: 'KeyE' as const, modifiers: [] },
    ];
    const { container, rerender } = render(
      <SmartKeyboard layout={layout} geometry={geometry} combo={steps} activeStep={0} />,
    );
    expect(key(container, 'BracketLeft').className).toContain('rf-sk-key-next');
    expect(key(container, 'KeyE').className).not.toContain('rf-sk-key-next');
    rerender(<SmartKeyboard layout={layout} geometry={geometry} combo={steps} activeStep={1} />);
    expect(key(container, 'KeyE').className).toContain('rf-sk-key-next');
    expect(key(container, 'BracketLeft').className).not.toContain('rf-sk-key-next');
  });

  it('marks pressed keys, supports compact mode and shows the hand guide', () => {
    const { container, rerender } = render(
      <SmartKeyboard layout={layout} geometry={geometry} pressedKeys={new Set(['KeyE'])} compact />,
    );
    expect(key(container, 'KeyE').className).toContain('rf-sk-key-pressed');
    expect(container.querySelector('.rf-sk--compact')).toBeTruthy();
    expect(container.querySelector('.rf-hands')).toBeNull();

    rerender(
      <SmartKeyboard
        layout={layout}
        geometry={geometry}
        showHands
        activeTips={[
          { hand: 'L', finger: 3 },
          { hand: 'R', finger: 4 },
        ]}
      />,
    );
    expect(container.querySelector('.rf-hands')).toBeTruthy();
    expect(container.querySelectorAll('.rf-hand-tip-active')).toHaveLength(2);
    const labels = container.querySelector('.rf-sk-finger-labels');
    expect(labels?.textContent).toBe('Use: Left index + Right thumb');
  });

  it('names the suggested fingers in plain language', () => {
    const { container } = render(
      <SmartKeyboard layout={layout} geometry={geometry} showHands activeTips={[{ hand: 'L', finger: 4 }]} />,
    );
    expect(container.querySelector('.rf-sk-finger-labels')?.textContent).toBe('Use: Left thumb');
    const active = container.querySelector('.rf-hand-tip-active')!;
    expect(Number(active.getAttribute('cy'))).toBeGreaterThan(190);
    expect(container.querySelector('.rf-hand-thumb.is-active')).not.toBeNull();
  });

  it('toggles pressed key class directly on DOM nodes when trackPressed is enabled', () => {
    const { container } = render(<SmartKeyboard layout={layout} geometry={geometry} trackPressed />);
    const keyE = key(container, 'KeyE');
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
    expect(keyE.classList.contains('rf-sk-key-pressed')).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
    expect(keyE.classList.contains('rf-sk-key-pressed')).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
    expect(keyE.classList.contains('rf-sk-key-pressed')).toBe(true);
    window.dispatchEvent(new Event('blur'));
    expect(keyE.classList.contains('rf-sk-key-pressed')).toBe(false);
  });
});
