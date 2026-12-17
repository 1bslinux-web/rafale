import { describe, expect, it } from 'vitest';
import { contrastRatio, meetsContrast, parseHexColor, relativeLuminance } from '../src/utils/contrast';

describe('contrast helpers', () => {
  it('parseHexColor accepts 3/6-digit hex with or without #', () => {
    expect(parseHexColor('#fff')).toEqual([255, 255, 255]);
    expect(parseHexColor('38BDF8')).toEqual([56, 189, 248]);
    expect(parseHexColor('#111317')).toEqual([17, 19, 23]);
    expect(parseHexColor('nope')).toBeNull();
    expect(parseHexColor('#12345')).toBeNull();
  });

  it('relativeLuminance gives the black/white extremes and a known middle colour', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
    expect(relativeLuminance('#38BDF8')).toBeCloseTo(0.44, 2);
  });

  it('contrastRatio computes the WCAG ratio (order independent)', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 1);
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    // Text and surface pairs
    expect(contrastRatio('#E6EAF0', '#181B22')).toBeGreaterThan(12);
    expect(contrastRatio('#8A93A6', '#181B22')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#7A8396', '#181B22')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#5C6475', '#181B22')).toBeLessThan(3.2);
  });

  it('meetsContrast thresholds and invalid colour behaviour', () => {
    expect(meetsContrast('#8A93A6', '#181B22')).toBe(true);
    expect(meetsContrast('#8A93A6', '#181B22', 7)).toBe(false);
    expect(meetsContrast('bozuk', '#181B22')).toBe(false);
    expect(contrastRatio('bozuk', '#181B22')).toBe(0);
  });
});
