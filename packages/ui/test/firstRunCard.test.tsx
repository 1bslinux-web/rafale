import { describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { FirstRunCard } from '../src/components/FirstRunCard';
import { identityTranslator } from '../src/i18n/i18n';

function setup(overrides: Partial<ComponentProps<typeof FirstRunCard>> = {}) {
  const props: ComponentProps<typeof FirstRunCard> = {
    open: true,
    keyboardLabel: 'Français (Suisse - QWERTZ)',
    mode: 'training',
    onModeChange: vi.fn(),
    onChooseKeyboard: vi.fn(),
    onFinish: vi.fn(),
    onClose: vi.fn(),
    t: identityTranslator,
    ...overrides,
  };
  return { props, ...render(<FirstRunCard {...props} />) };
}

describe('FirstRunCard', () => {
  it('3 steps: keyboard layout → mode → start; moves forward and back', () => {
    const { props } = setup();
    expect(screen.getByRole('dialog', { name: 'Welcome to Rafale' })).toBeTruthy();
    expect(screen.getByText('Keyboard layout')).toBeTruthy();
    expect(screen.getByText('Français (Suisse - QWERTZ)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Select keyboard' }));
    expect(props.onChooseKeyboard).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Choose a mode')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Mode' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Flow' }));
    expect(props.onModeChange).toHaveBeenCalledWith('flow');

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Ready to type')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('Choose a mode')).toBeTruthy();
  });

  it('checkbox persistence signal: checked → onFinish(true); unchecked → onFinish(false)', () => {
    const first = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const cb = screen.getByRole('checkbox', { name: "Don't show again" }) as HTMLInputElement;
    expect(cb.checked).toBe(false);
    fireEvent.click(cb);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(first.props.onFinish).toHaveBeenCalledWith(true);
    first.unmount();

    const second = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(second.props.onFinish).toHaveBeenCalledWith(false);
  });
});
