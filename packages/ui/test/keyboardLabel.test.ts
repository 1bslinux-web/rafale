import { describe, expect, it } from 'vitest';
import { keyboardShortLabel } from '../src/utils/keyboardLabel';

describe('keyboardShortLabel', () => {
  it('labels known layouts as short code + family', () => {
    expect(keyboardShortLabel({ id: 'fr-CH', name: 'Français (Suisse - QWERTZ)' })).toBe('FR-CH · QWERTZ');
    expect(keyboardShortLabel({ id: 'de-CH', name: 'Deutsch (Schweiz)' })).toBe('DE-CH · QWERTZ');
    expect(keyboardShortLabel({ id: 'de-DE', name: 'Deutsch (Deutschland)' })).toBe('DE-DE · QWERTZ');
    expect(keyboardShortLabel({ id: 'fr-FR', name: 'Français (France - AZERTY)' })).toBe('FR-FR · AZERTY');
    expect(keyboardShortLabel({ id: 'fr-CA', name: 'Français (Canada)' })).toBe('FR-CA · QWERTY');
    expect(keyboardShortLabel({ id: 'tr-Q', name: 'Türkçe Q' })).toBe('TR-Q · QWERTY');
    expect(keyboardShortLabel({ id: 'tr-F', name: 'Türkçe F' })).toBe('TR-F · F');
    expect(keyboardShortLabel({ id: 'en-US', name: 'English (US)' })).toBe('EN-US · QWERTY');
  });

  it('derives the family from the name for unknown layouts, otherwise returns the code only', () => {
    expect(keyboardShortLabel({ id: 'xx-YY', name: 'Example AZERTY' })).toBe('XX-YY · AZERTY');
    expect(keyboardShortLabel({ id: 'zz-ZZ', name: 'Mystery board' })).toBe('ZZ-ZZ');
  });
});
