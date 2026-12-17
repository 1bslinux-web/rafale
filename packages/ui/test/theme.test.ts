import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { THEME_IDS, THEME_LABELS, applyTheme, isThemeId } from '../src/themes/tokens';
import { contrastRatio } from '../src/utils/contrast';

const repoRoot = resolve(process.cwd(), '../..');
const themesCss = readFileSync(resolve(repoRoot, 'packages/ui/src/themes/themes.css'), 'utf8');

describe('Ultraviolet theme tokens', () => {
  it('is the only theme and rejects the retired classic theme', () => {
    expect([...THEME_IDS]).toEqual(['ultraviolet']);
    expect(THEME_LABELS.ultraviolet).toBe('Ultraviolet');
    expect(isThemeId('ultraviolet')).toBe(true);
    expect(isThemeId('classic')).toBe(false);
    expect(isThemeId('modern-dark')).toBe(false);
  });

  it('defines the fixed "Ultraviolet" palette and has no classic theme block', () => {
    // The source palette (the user's choice) is present as tokens.
    for (const [token, value] of [
      ['--p-periwinkle', '#E3D9FC'],
      ['--p-magenta', '#BF40FA'],
      ['--p-ultra', '#4928C2'],
      ['--p-velvet', '#5B2A62'],
      ['--p-black', '#040607'],
    ] as const) {
      expect(themesCss, token).toContain(`${token}: ${value};`);
    }
    for (const value of [
      '#040607', '#13101F', '#1B1630', '#E3D9FC', '#5E537E', '#BF40FA', '#8B6DFF', '#FF5CCB',
      '#FFB86B', '#5BE3A9', '#FF5D7D',
    ]) {
      expect(themesCss.toLowerCase()).toContain(value.toLowerCase());
    }
    expect(themesCss).not.toContain("[data-theme='classic']");
    expect(themesCss).not.toContain("[data-theme='modern-dark']");
  });

  it('bundles local Inter + JetBrains Mono font faces whose files exist', () => {
    expect(themesCss).toContain("font-family: 'Inter'");
    expect(themesCss).toContain("font-family: 'JetBrains Mono'");
    expect(themesCss).not.toContain('fonts.googleapis.com');
    expect(themesCss).not.toContain('fonts.gstatic.com');
    const fontFiles = [...themesCss.matchAll(/url\('\/assets\/fonts\/([^']+)'\)/g)].map((m) => m[1]);
    expect(fontFiles.length).toBeGreaterThanOrEqual(4);
    for (const file of fontFiles) {
      expect(
        existsSync(resolve(repoRoot, 'apps/desktop/public/assets/fonts', file)),
        `missing font asset: ${file}`,
      ).toBe(true);
    }
    for (const lic of ['inter-OFL.txt', 'jetbrains-mono-OFL.txt']) {
      expect(existsSync(resolve(repoRoot, 'apps/desktop/public/assets/fonts/LICENSES', lic))).toBe(true);
    }
  });

  it('applies the fixed theme on the document element', () => {
    document.documentElement.removeAttribute('data-theme');
    applyTheme();
    expect(document.documentElement.dataset.theme).toBe('ultraviolet');
  });

  it('extended token set: text/glow/type/spacing/motion/panel/arcade + reduced motion', () => {
    for (const token of [
      '--c-text-muted', '--c-surface-hover', '--glow-accent', '--glow-amber',
      '--fs-2xs', '--fs-xs', '--fs-sm', '--fs-md', '--fs-lg', '--fs-xl', '--fs-2xl', '--fs-hero',
      '--sp-4', '--sp-5', '--dur-fast', '--dur-med', '--dur-slow', '--ease-out',
      '--t-pending', '--c-text-dim', '--h1', '--h5',
      '--c-on-accent', '--panel-bg', '--panel-shadow',
      '--mode-training', '--mode-flow', '--mode-arcade', '--mode-survival', '--mode-zen',
      '--ghost', '--ghost-soft', '--rail-bg',
      '--arc-space', '--arc-laser', '--arc-drone', '--arc-scout', '--arc-zigzag', '--arc-tank',
      '--arc-splitter', '--arc-boss',
    ]) {
      expect(themesCss, token).toContain(`${token}:`);
    }
    expect(themesCss).toContain('prefers-reduced-motion: reduce');
    expect(themesCss).not.toContain('--h6:');
  });

  it('mode identity: each mode takes its accent through .rf-app[data-mode] and derived tokens are recomputed', () => {
    expect(themesCss).toContain(".rf-app[data-mode='training'] { --c-accent: var(--mode-training); }");
    expect(themesCss).toContain(".rf-app[data-mode='flow'] { --c-accent: var(--mode-flow); }");
    expect(themesCss).toContain(".rf-app[data-mode='arcade'] { --c-accent: var(--mode-arcade); }");
    expect(themesCss).toContain(".rf-app[data-mode='survival'] { --c-accent: var(--mode-survival); }");
    expect(themesCss).toContain(".rf-app[data-mode='zen'] { --c-accent: var(--mode-zen); }");
    const appBlock = /\.rf-app \{([^}]*)\}/.exec(themesCss)?.[1] ?? '';
    for (const derived of ['--c-accent-soft', '--glow-accent', '--k-next-border', '--hand-active']) {
      expect(appBlock, derived).toContain(`${derived}:`);
    }
  });

  it('mode accents and primary button text have enough contrast', () => {
    const token = (name: string): string => {
      const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(themesCss);
      if (!m) throw new Error(`token yok: ${name}`);
      return m[1]!;
    };
    const onAccent = token('--c-on-accent');
    for (const mode of ['--mode-training', '--mode-flow', '--mode-survival', '--mode-zen', '--mode-arcade', '--ghost']) {
      const accent = token(mode);
      // The accent reads as text on the background and surface (AA).
      expect(contrastRatio(accent, token('--c-bg')), `${mode} on bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(accent, token('--c-surface')), `${mode} on surface`).toBeGreaterThanOrEqual(4.5);
      // Dark text on the filled primary button (AA).
      expect(contrastRatio(onAccent, accent), `on-accent on ${mode}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('text tokens meet WCAG AA (≥4.5:1) on bg and surface', () => {
    const token = (name: string): string => {
      const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(themesCss);
      if (!m) throw new Error(`token yok: ${name}`);
      return m[1]!;
    };
    const text = token('--c-text');
    const muted = token('--c-text-muted');
    const pending = token('--t-pending');
    for (const bg of [token('--c-bg'), token('--c-surface')]) {
      for (const fg of [text, muted, pending]) {
        expect(contrastRatio(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrastRatio(token('--c-text-dim'), token('--c-surface'))).toBeLessThan(3.2);
  });
});
