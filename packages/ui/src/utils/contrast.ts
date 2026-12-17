// contrast.ts — WCAG 2.1 relative luminance and contrast ratio helpers (to test colour choices).
export type Rgb = [number, number, number];

/** '#RGB', '#RRGGBB' or bare 'RRGGBB' → [r,g,b]; null when invalid. */
export function parseHexColor(input: string): Rgb | null {
  const raw = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return [
      Number.parseInt(raw[0]! + raw[0]!, 16),
      Number.parseInt(raw[1]! + raw[1]!, 16),
      Number.parseInt(raw[2]! + raw[2]!, 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return [
      Number.parseInt(raw.slice(0, 2), 16),
      Number.parseInt(raw.slice(2, 4), 16),
      Number.parseInt(raw.slice(4, 6), 16),
    ];
  }
  return null;
}

function channelToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance (0..1); 0 for an invalid colour (contrastRatio then yields 0). */
export function relativeLuminance(hex: string): number {
  const rgb = parseHexColor(hex);
  if (rgb === null) return 0;
  const [r, g, b] = rgb;
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

/** WCAG contrast ratio of two hex colours (1..21); 0 for invalid input. */
export function contrastRatio(foreground: string, background: string): number {
  if (parseHexColor(foreground) === null || parseHexColor(background) === null) return 0;
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

/** WCAG AA/AAA thresholds (AA 4.5 for normal text, 3 for large text and UI, AAA 7). */
export function meetsContrast(foreground: string, background: string, minimum = 4.5): boolean {
  const ratio = contrastRatio(foreground, background);
  return ratio > 0 && ratio >= minimum;
}
