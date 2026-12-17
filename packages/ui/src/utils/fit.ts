// fit.ts — fits the virtual keyboard unit (1u → px) into the available stage area.
// Pure function, no DOM: SmartKeyboard calls it through a ResizeObserver; tests call it directly.
export const KEY_UNIT_MIN = 22;
/** Lets the keyboard grow on wide stages (no empty space at 1440×900); the 1180px stage width caps it. */
export const KEY_UNIT_MAX = 56;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * boardW/boardH: keyboard geometry (units); containerW/containerH: available px.
 * Picks the smaller of the width and height limits, clamps it to [min, max] and
 * rounds to 0.1 px. Returns the safe floor `min` for invalid sizes.
 */
export function fitKeyUnit(
  containerW: number,
  containerH: number,
  boardW: number,
  boardH: number,
  min: number = KEY_UNIT_MIN,
  max: number = KEY_UNIT_MAX,
): number {
  const lo = Number.isFinite(min) ? Math.max(1, min) : KEY_UNIT_MIN;
  const hi = Number.isFinite(max) ? Math.max(lo, max) : KEY_UNIT_MAX;
  if (
    !Number.isFinite(containerW) ||
    !Number.isFinite(containerH) ||
    !Number.isFinite(boardW) ||
    !Number.isFinite(boardH) ||
    containerW <= 0 ||
    containerH <= 0 ||
    boardW <= 0 ||
    boardH <= 0
  ) {
    return lo;
  }
  const fit = Math.min(containerW / boardW, containerH / boardH);
  return round1(Math.min(hi, Math.max(lo, fit)));
}
