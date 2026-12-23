// tokens.ts — curated themes (Ultraviolet, Daylight, High contrast) plus applying them to the DOM.
import { msg } from '../i18n/i18n';

export const THEME_IDS = ['ultraviolet', 'daylight', 'high-contrast'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const THEME_LABELS: Readonly<Record<ThemeId, string>> = Object.freeze({
  ultraviolet: msg('Ultraviolet'),
  daylight: msg('Daylight'),
  'high-contrast': msg('High contrast'),
});

export function isThemeId(x: string): x is ThemeId {
  return (THEME_IDS as readonly string[]).includes(x);
}

/** <html data-theme="..."> — the CSS tokens live in themes.css. */
export function applyTheme(id: ThemeId = 'ultraviolet'): void {
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = id;
}

/** Reads a token value of the active theme (for SVG or canvas, where CSS classes do not apply). */
export function readToken(name: string, fallback = ''): string {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}
