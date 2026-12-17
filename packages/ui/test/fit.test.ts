import { describe, expect, it } from 'vitest';
import { fitKeyUnit, KEY_UNIT_MIN, KEY_UNIT_MAX } from '../src/utils/fit';

describe('fitKeyUnit', () => {
  it('picks the smaller of width and height, within the limits', () => {
    // 15.25u × 5u keyboard; 1100×300 area → height limits: 300/5 = 60 → max 48
    expect(fitKeyUnit(1100, 300, 15.25, 5)).toBe(KEY_UNIT_MAX);
    // 500×260 → width 32.8, height 52 → 32.8
    expect(fitKeyUnit(500, 260, 15.25, 5)).toBeCloseTo(32.8, 1);
    // very narrow → min
    expect(fitKeyUnit(120, 300, 15.25, 5)).toBe(KEY_UNIT_MIN);
  });

  it('rounds to small decimal steps; applies custom min/max', () => {
    expect(fitKeyUnit(1000, 333, 15.25, 5, 22, 60)).toBe(60); // width 65.6, height 66.6 → max 60
    expect(fitKeyUnit(500, 260, 15.25, 5, 20, 40)).toBeCloseTo(32.8, 1);
    expect(fitKeyUnit(100, 100, 15.25, 5, 26, 40)).toBe(26);
    expect(fitKeyUnit(200, 100, 15.25, 5, 10)).toBeCloseTo(13.1, 1);
  });

  it('falls back to the minimum safely for invalid sizes', () => {
    expect(fitKeyUnit(0, 0, 15.25, 5)).toBe(KEY_UNIT_MIN);
    expect(fitKeyUnit(500, 300, 0, 5)).toBe(KEY_UNIT_MIN);
    expect(fitKeyUnit(500, 300, 15.25, -1)).toBe(KEY_UNIT_MIN);
    expect(fitKeyUnit(Number.NaN, 300, 15.25, 5)).toBe(KEY_UNIT_MIN);
    expect(fitKeyUnit(500, 300, 15.25, 5, 30, 20)).toBe(30);
  });

  it('1024×640 and 1440×900 stage views: hands beside the keyboard, 1u lower bounds', () => {
    // Real fr-CH ISO laptop geometry: 18.25u × 6.25u; hands (170px + 24px gap) beside it.
    const boardW = 18.25;
    const boardH = 6.25;
    const compact = fitKeyUnit(779, 248, boardW, boardH, KEY_UNIT_MIN, KEY_UNIT_MAX);
    const large = fitKeyUnit(980, 388, boardW, boardH, KEY_UNIT_MIN, KEY_UNIT_MAX);
    expect(compact).toBeGreaterThanOrEqual(30);
    expect(compact).toBeCloseTo(39.7, 1);
    // Upper bound 56 → at 1440×900 the keyboard grows with the width (980/18.25 ≈ 53.7).
    expect(large).toBeCloseTo(53.7, 1);
    expect(large).toBeGreaterThanOrEqual(48);
    expect(large).toBeLessThanOrEqual(KEY_UNIT_MAX);
    expect(large).toBeGreaterThanOrEqual(compact);
  });
});
