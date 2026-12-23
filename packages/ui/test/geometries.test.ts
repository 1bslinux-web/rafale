import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GEOMETRY,
  buildGeometry,
  type EnterStyle,
  type FormFactor,
  type GeometryOptions,
  type PlatformStyle,
  type ZoneId,
} from '../src/keyboards/geometries';
import { zoneToTip } from '../src/keyboards/highlight';

const ZONES: ReadonlySet<ZoneId> = new Set([
  '5L', '4L', '3L', '2L', '1L', '5R', '4R', '3R', '2R', '1R',
]);
const ENTERS: EnterStyle[] = ['ansi', 'iso'];
const FORM_FACTORS: FormFactor[] = ['laptop', 'tkl', 'full'];
const PLATFORMS: PlatformStyle[] = ['windows', 'mac'];

function allGeometries() {
  const out: GeometryOptions[] = [];
  for (const enter of ENTERS)
    for (const formFactor of FORM_FACTORS)
      for (const platform of PLATFORMS) out.push({ enter, formFactor, platform });
  return out;
}

describe('buildGeometry', () => {
  it('produces 12 unique option combinations with stable ids', () => {
    const ids = allGeometries().map((o) => buildGeometry(o).id);
    expect(ids).toHaveLength(12);
    expect(new Set(ids).size).toBe(12);
    expect(DEFAULT_GEOMETRY).toEqual({ enter: 'iso', formFactor: 'laptop', platform: 'windows' });
  });

  it('places ANSI and ISO Enter and the ISO-only key correctly', () => {
    const ansi = buildGeometry({ enter: 'ansi', formFactor: 'tkl', platform: 'windows' });
    const iso = buildGeometry({ enter: 'iso', formFactor: 'tkl', platform: 'windows' });
    const ansiEnter = ansi.keys.find((k) => k.code === 'Enter');
    const isoEnter = iso.keys.find((k) => k.code === 'Enter');
    expect(ansiEnter).toMatchObject({ width: 2.25, height: 1 });
    expect(isoEnter).toMatchObject({ width: 1.5, height: 2 });
    expect(iso.keys.some((k) => k.code === 'IntlBackslash')).toBe(true);
    expect(ansi.keys.some((k) => k.code === 'IntlBackslash')).toBe(false);
    expect(iso.keys.some((k) => k.code === 'Backslash')).toBe(true);
    expect(iso.keys.find((k) => k.code === 'Backslash')?.y).toBe(iso.keys.find((k) => k.code === 'Quote')?.y);
    expect(iso.keys.find((k) => k.code === 'ShiftRight')?.width).toBe(2.75);
    // Every ISO main-block row spans the full 15u width.
    for (const rowY of [1.25, 2.25, 3.25, 4.25, 5.25]) {
      const rowKeys = iso.keys.filter((k) => k.x < 15 && k.y <= rowY && k.y + k.height > rowY);
      const maxX = Math.max(...rowKeys.map((k) => k.x + k.width));
      expect(maxX, `ISO row y=${rowY}`).toBeCloseTo(15, 5);
    }
  });

  it('includes navigation and arrows on TKL, only compact arrows on laptop, and numpad only on full', () => {
    const laptop = buildGeometry({ enter: 'iso', formFactor: 'laptop', platform: 'windows' });
    const tkl = buildGeometry({ enter: 'iso', formFactor: 'tkl', platform: 'windows' });
    const full = buildGeometry({ enter: 'iso', formFactor: 'full', platform: 'windows' });
    for (const geo of [laptop, tkl, full]) {
      expect(geo.keys.some((k) => k.code === 'ArrowUp')).toBe(true);
      expect(geo.keys.some((k) => k.code === 'KeyA')).toBe(true);
    }
    expect(tkl.keys.some((k) => k.code === 'Insert')).toBe(true);
    expect(laptop.keys.some((k) => k.code === 'Insert')).toBe(false);
    expect(full.keys.some((k) => k.code === 'NumPad0' || k.code === 'Numpad0')).toBe(true);
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      expect(full.keys.some((k) => k.code === `Numpad${n}`), `Numpad${n}`).toBe(true);
    }
    expect(full.keys.find((k) => k.code === 'NumpadEnter')?.height).toBe(2);
    expect(tkl.keys.some((k) => k.code === 'Numpad0')).toBe(false);
    expect(laptop.keys.some((k) => k.code === 'Numpad0')).toBe(false);
    expect(full.width).toBeGreaterThan(tkl.width);
    expect(tkl.width).toBeGreaterThanOrEqual(laptop.width);
  });

  it('changes bottom-row labels between Windows and Mac without changing physical codes', () => {
    const win = buildGeometry({ enter: 'ansi', formFactor: 'tkl', platform: 'windows' });
    const mac = buildGeometry({ enter: 'ansi', formFactor: 'tkl', platform: 'mac' });
    const label = (geo: typeof win, code: string) => geo.keys.find((k) => k.code === code)?.label;
    expect(label(win, 'MetaLeft')).toBe('Win');
    expect(label(mac, 'MetaLeft')).toBe('⌘');
    expect(label(win, 'AltLeft')).toBe('Alt');
    expect(label(mac, 'AltLeft')).toBe('Option');
    expect(win.keys.map((k) => k.code)).toEqual(mac.keys.map((k) => k.code));
  });

  it('assigns a valid finger zone to every key and has unique codes inside bounds', () => {
    for (const options of allGeometries()) {
      const geo = buildGeometry(options);
      const codes = new Set<string>();
      for (const key of geo.keys) {
        expect(codes.has(key.code), `${geo.id}: duplicate ${key.code}`).toBe(false);
        codes.add(key.code);
        expect(ZONES.has(key.finger as ZoneId), `${geo.id}: ${key.code} finger`).toBe(true);
        expect(key.width).toBeGreaterThan(0);
        expect(key.height).toBeGreaterThan(0);
        expect(key.x).toBeGreaterThanOrEqual(0);
        expect(key.y).toBeGreaterThanOrEqual(0);
        expect(key.x + key.width).toBeLessThanOrEqual(geo.width + 1e-6);
        expect(key.y + key.height).toBeLessThanOrEqual(geo.height + 1e-6);
      }
    }
  });

  it('uses standard touch-typing finger zones and maps Space to a thumb', () => {
    const geo = buildGeometry({ enter: 'iso', formFactor: 'laptop', platform: 'windows' });
    const f = (code: string) => geo.keys.find((k) => k.code === code)?.finger;
    expect(f('Space')).toBe('1L');
    expect(f('AltRight')).toBe('1R');
    expect(f('KeyF')).toBe('2L');
    expect(f('KeyG')).toBe('2L');
    expect(f('KeyH')).toBe('2R');
    expect(f('KeyJ')).toBe('2R');
    expect(f('KeyB')).toBe('2L');
    expect(f('KeyN')).toBe('2R');
    expect(f('Digit4')).toBe('2L');
    expect(f('Digit7')).toBe('2R');
    expect(f('ShiftLeft')).toBe('5L');
    expect(f('ShiftRight')).toBe('5R');
    expect(f('Enter')).toBe('5R');
    for (const code of ['KeyF', 'KeyJ', 'Space', 'AltRight']) {
      const finger = f(code)!;
      const tip = zoneToTip(finger as ZoneId);
      if (code === 'Space') expect(tip).toEqual({ hand: 'L', finger: 4 });
      if (code === 'AltRight') expect(tip).toEqual({ hand: 'R', finger: 4 });
      if (code === 'KeyF') expect(tip).toEqual({ hand: 'L', finger: 3 });
      if (code === 'KeyJ') expect(tip).toEqual({ hand: 'R', finger: 3 });
    }
  });

  it('does not overlap keys', () => {
    for (const options of allGeometries()) {
      const geo = buildGeometry(options);
      for (let i = 0; i < geo.keys.length; i++) {
        for (let j = i + 1; j < geo.keys.length; j++) {
          const a = geo.keys[i];
          const b = geo.keys[j];
          const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
          const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
          expect(ox > 0.001 && oy > 0.001, `${geo.id}: ${a.code} overlaps ${b.code}`).toBe(false);
        }
      }
    }
  });
});
