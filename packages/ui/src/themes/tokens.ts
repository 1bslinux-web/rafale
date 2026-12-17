// tokens.ts — the single fixed theme plus applying it to the DOM.
export const THEME_IDS = ['ultraviolet'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const THEME_LABELS: Readonly<Record<ThemeId, string>> = Object.freeze({
  ultraviolet: 'Ultraviolet',
});

export function isThemeId(x: string): x is ThemeId {
  return (THEME_IDS as readonly string[]).includes(x);
}

/** <html data-theme="..."> — the CSS tokens live in themes.css. There is one fixed theme. */
export function applyTheme(id: ThemeId = 'ultraviolet'): void {
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = id;
}

/** Reads a token value of the active theme (for SVG or canvas, where CSS classes do not apply). */
export function readToken(name: string, fallback = ''): string {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}
