import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { THEME_IDS, THEME_LABELS, applyTheme, isThemeId } from '../src/themes/tokens';
import { contrastRatio } from '../src/utils/contrast';

const repoRoot = resolve(process.cwd(), '../..');
const themesCss = readFileSync(resolve(repoRoot, 'packages/ui/src/themes/themes.css'), 'utf8');

const blockFor = (theme: (typeof THEME_IDS)[number]): string => {
  if (theme === 'ultraviolet') {
    const m = /:root\s*\{([^}]*)\}/.exec(themesCss);
    if (!m) throw new Error('missing :root block');
    return m[1]!;
  }
  const m = new RegExp(`:root\\[data-theme='${theme}'\\]\\s*\\{([^}]*)\\}`).exec(themesCss);
  if (!m) throw new Error(`missing block for theme ${theme}`);
  return m[1]!;
};
const tokenIn = (block: string, name: string): string => {
  const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block);
  if (!m) throw new Error(`missing token ${name}`);
  return m[1]!;
};

describe('Themes', () => {
  it('exposes Ultraviolet, Daylight and High contrast and rejects retired themes', () => {
    expect([...THEME_IDS]).toEqual(['ultraviolet', 'daylight', 'high-contrast']);
    expect(THEME_LABELS.ultraviolet).toBe('Ultraviolet');
    expect(THEME_LABELS.daylight).toBe('Daylight');
    expect(THEME_LABELS['high-contrast']).toBe('High contrast');
    expect(isThemeId('ultraviolet')).toBe(true);
    expect(isThemeId('daylight')).toBe(true);
    expect(isThemeId('high-contrast')).toBe(true);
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

  it('applies each theme on the document element and defaults to ultraviolet', () => {
    document.documentElement.removeAttribute('data-theme');
    applyTheme();
    expect(document.documentElement.dataset.theme).toBe('ultraviolet');
    applyTheme('daylight');
    expect(document.documentElement.dataset.theme).toBe('daylight');
    applyTheme('high-contrast');
    expect(document.documentElement.dataset.theme).toBe('high-contrast');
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

  it('all three themes meet WCAG AA contrast (≥4.5:1) for text, mode accents and primary buttons', () => {
    for (const theme of THEME_IDS) {
      const block = blockFor(theme);
      const bg = tokenIn(block, '--c-bg');
      const surface = tokenIn(block, '--c-surface');
      const onAccent = tokenIn(block, '--c-on-accent');
      for (const fgToken of ['--c-text', '--c-text-muted', '--t-pending']) {
        const fg = tokenIn(block, fgToken);
        expect(contrastRatio(fg, bg), `${theme} ${fgToken} on bg`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(fg, surface), `${theme} ${fgToken} on surface`).toBeGreaterThanOrEqual(4.5);
      }
      for (const mode of ['--mode-training', '--mode-flow', '--mode-survival', '--mode-zen', '--mode-arcade', '--ghost']) {
        const accent = tokenIn(block, mode);
        expect(contrastRatio(accent, bg), `${theme} ${mode} on bg`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(accent, surface), `${theme} ${mode} on surface`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(onAccent, accent), `${theme} on-accent on ${mode}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    const uv = blockFor('ultraviolet');
    expect(contrastRatio(tokenIn(uv, '--c-text-dim'), tokenIn(uv, '--c-surface'))).toBeLessThan(3.2);
  });

  it('the arcade arena keeps light text on its dark ground in Daylight', () => {
    const arena = /:root\[data-theme='daylight'\] \.rf-arcade-canvas-wrap\s*\{([^}]*)\}/.exec(themesCss)?.[1];
    expect(arena).toBeDefined();
    const ground = tokenIn(blockFor('daylight'), '--arc-space');
    for (const token of [
      '--c-text', '--c-text-muted', '--c-accent', '--mode-arcade', '--c-ok', '--c-err', '--c-amber', '--c-violet',
    ]) {
      expect(contrastRatio(tokenIn(arena!, token), ground), token).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(tokenIn(arena!, '--c-on-accent'), tokenIn(arena!, '--c-accent'))).toBeGreaterThanOrEqual(4.5);
  });

  it('arcade selects do not reset the arrow of .rf-select', () => {
    const css = readFileSync(resolve(repoRoot, 'packages/ui/src/styles/arcade.css'), 'utf8');
    const rule = /\.rf-arcade-config select \{([^}]*)\}/.exec(css)![1]!;
    expect(rule).not.toMatch(/background\s*:/);
    expect(rule).toContain('background-color:');
  });
});
