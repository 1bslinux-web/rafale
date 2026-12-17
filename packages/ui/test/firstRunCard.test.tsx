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
    locale: 'en',
    onLocaleChange: vi.fn(),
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
  it('opens with the interface language question in English and lists every language', () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'Welcome to Rafale' })).toBeTruthy();
    expect(screen.getByText('Choose your language')).toBeTruthy();
    const group = screen.getByRole('group', { name: 'Language' });
    expect(group.textContent).toContain('English');
    expect(group.textContent).toContain('Türkçe');
    expect(group.textContent).toContain('Français');
  });

  it('marks the current language and reports a new choice', () => {
    const { props, rerender } = setup();
    expect(screen.getByRole('button', { name: 'English' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Türkçe' }).getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: 'Türkçe' }));
    expect(props.onLocaleChange).toHaveBeenCalledWith('tr');

    rerender(<FirstRunCard {...props} locale="tr" />);
    expect(screen.getByRole('button', { name: 'Türkçe' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'English' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('4 steps: language → keyboard layout → mode → start; moves forward and back', () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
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
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(second.props.onFinish).toHaveBeenCalledWith(false);
  });
});
