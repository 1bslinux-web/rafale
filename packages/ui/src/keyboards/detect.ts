// detect.ts — automatic keyboard detection on the web side (Keyboard Layout Map + fingerprint).
// navigator.keyboard.getLayoutMap() gives a code→character map (Chromium/Edge/WebView2).
import type { LogicalLayout } from '@rafale/core';

/** Structural match for KeyboardLayoutMap (independent of DOM type versions). */
export interface LayoutMapLike {
  forEach(callback: (value: string, key: string) => void): void;
}

export interface DetectedKeyboard {
  layoutId: string;
  language: string;
  source: 'web';
  score: number;
}

interface KeyboardLike {
  getLayoutMap?: () => Promise<LayoutMapLike>;
  addEventListener?: (name: string, cb: () => void) => void;
  removeEventListener?: (name: string, cb: () => void) => void;
}

function keyboardOf(nav: unknown): KeyboardLike | undefined {
  if (typeof nav !== 'object' || nav === null) return undefined;
  const keyboard = (nav as { keyboard?: unknown }).keyboard;
  return typeof keyboard === 'object' && keyboard !== null ? (keyboard as KeyboardLike) : undefined;
}

/**
 * Matches a Windows keyboard layout id (KLID) from the system with the catalogue.
 * Accepts eight hex digits or the short form ("041F" → "0000041F"); unknown or malformed
 * ids return null so the current selection stays.
 */
export function layoutIdForKlid(layouts: readonly LogicalLayout[], klid: string): string | null {
  const compact = klid.trim().replace(/^0x/i, '').toUpperCase();
  if (!/^[0-9A-F]{1,8}$/.test(compact)) return null;
  const wanted = compact.padStart(8, '0');
  return layouts.find((l) => l.windowsKlid?.toUpperCase() === wanted)?.id ?? null;
}

/**
 * Compares the observed code→char map with the layout fingerprints.
 * At least 3 fingerprint matches are required; the highest scoring layout wins.
 */
export function detectLayoutFromMap(
  layouts: readonly LogicalLayout[],
  map: LayoutMapLike,
): DetectedKeyboard | null {
  const observed = new Map<string, string>();
  map.forEach((value, key) => observed.set(key, value));

  let best: { layout: LogicalLayout; score: number } | null = null;
  for (const layout of layouts) {
    let score = 0;
    for (const [code, expected] of Object.entries(layout.fingerprint)) {
      if (observed.get(code) === expected) score++;
    }
    if (score >= 3 && (best === null || score > best.score)) {
      best = { layout, score };
    }
  }
  if (best === null) return null;
  return {
    layoutId: best.layout.id,
    language: best.layout.language,
    source: 'web',
    score: best.score,
  };
}

/** Detects the OS layout where supported; null without the API or permission. */
export async function detectWebKeyboard(
  layouts: readonly LogicalLayout[],
  nav: Navigator | undefined = typeof navigator !== 'undefined' ? navigator : undefined,
): Promise<DetectedKeyboard | null> {
  const keyboard = keyboardOf(nav);
  if (typeof keyboard?.getLayoutMap !== 'function') return null;
  try {
    const map = await keyboard.getLayoutMap();
    return detectLayoutFromMap(layouts, map);
  } catch {
    return null;
  }
}

/** Subscribes to the layoutchange event; returns a no-op when unsupported. */
export function subscribeWebLayoutChange(
  cb: () => void,
  nav: Navigator | undefined = typeof navigator !== 'undefined' ? navigator : undefined,
): () => void {
  const keyboard = keyboardOf(nav);
  if (
    typeof keyboard?.addEventListener !== 'function' ||
    typeof keyboard.removeEventListener !== 'function'
  ) {
    return () => {};
  }
  const handler = () => cb();
  keyboard.addEventListener('layoutchange', handler);
  return () => keyboard.removeEventListener?.('layoutchange', handler);
}
