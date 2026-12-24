import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ArcadeSnapshot, LogicalLayout } from '@rafale/core';
import { ArcadeEngine } from '@rafale/core';
import { parseKeyboardLayouts } from '../src/keyboards/catalog';
import { buildGeometry } from '../src/keyboards/geometries';
import { DEFAULT_GEOMETRY } from '../src/keyboards/types';
import { MAX_PARTICLES, ParticleField } from '../src/arcade/particles';
import {
  ARCADE_PALETTE,
  computeViewport,
  createStarfield,
  muzzlePoint,
  readArcadePalette,
  renderArcadeScene,
  turretAngleTo,
  TURRET_X,
  TURRET_Y,
  variantColor,
  worldToScreen,
} from '../src/arcade/render';
import { comboPitch, createArcadeSfx } from '../src/arcade/sfx';
import {
  ARCADE_BEST_KEY,
  arcadeBestId,
  getArcadeBest,
  loadArcadeBest,
  recordArcadeScore,
} from '../src/arcade/best';
import { ArcadeGame } from '../src/arcade/ArcadeGame';

const layouts: LogicalLayout[] = parseKeyboardLayouts(
  JSON.parse(readFileSync(resolve(process.cwd(), '../../data/keyboards/layouts.json'), 'utf8')),
);
const trQ = layouts.find((l) => l.id === 'tr-Q')!;
const geometry = buildGeometry({ ...DEFAULT_GEOMETRY });

function fakeCtx() {
  const record = {
    calls: [] as string[],
    texts: [] as string[],
    props: { fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '' },
  };
  const handler: ProxyHandler<Record<string, unknown>> = {
    get(target, prop) {
      if (typeof prop === 'string' && prop in record.props) {
        return (record.props as Record<string, unknown>)[prop];
      }
      if (prop === 'measureText') return (text: string) => ({ width: String(text).length * 10 });
      if (prop === 'fillText') return (text: string) => {
        record.calls.push('fillText');
        record.texts.push(String(text));
      };
      if (typeof prop === 'string') {
        return (..._args: unknown[]) => {
          record.calls.push(prop);
        };
      }
      return undefined;
    },
    set(_target, prop, value) {
      if (typeof prop === 'string' && prop in record.props) {
        (record.props as Record<string, unknown>)[prop] = value;
      }
      return true;
    },
  };
  const ctx = new Proxy({}, handler) as unknown as CanvasRenderingContext2D;
  return { ctx, record };
}

function arcadeSnapshot(): ArcadeSnapshot {
  const engine = new ArcadeEngine({ words: ['alpha', 'bravo'] }, { seed: 42, enemiesPerWave: 2 });
  engine.start();
  engine.update(30);
  return engine.snapshot();
}

describe('Arcade particle field', () => {
  it('bursts deterministic particles and updates/removes them', () => {
    const a = new ParticleField(5);
    const b = new ParticleField(5);
    a.burst(100, 200, '#38BDF8', 10, 120, 0.5);
    b.burst(100, 200, '#38BDF8', 10, 120, 0.5);
    expect(a.particles).toHaveLength(10);
    expect(a.particles[0]).toEqual(b.particles[0]);
    const before = { ...a.particles[0]! };
    a.update(100);
    expect(a.particles[0]!.x).not.toBe(before.x);
    expect(a.particles[0]!.life).toBeLessThan(before.life);
    a.update(1000);
    expect(a.particles).toHaveLength(0);
    a.burst(0, 0, '#fff', 3);
    a.clear();
    expect(a.particles).toHaveLength(0);
  });

  it('sparks are elongated, slow down by drag and the field is capped', () => {
    const f = new ParticleField(3);
    f.sparks(50, 50, '#fff', 4, 300, 0.5);
    expect(f.particles.every((p) => p.kind === 'spark')).toBe(true);
    const v0 = Math.hypot(f.particles[0]!.vx, f.particles[0]!.vy);
    f.update(100);
    expect(Math.hypot(f.particles[0]!.vx, f.particles[0]!.vy)).toBeLessThan(v0);
    for (let i = 0; i < 60; i++) f.burst(0, 0, '#fff', 20);
    expect(f.particles.length).toBeLessThanOrEqual(MAX_PARTICLES);
  });

  it('compacts expired particles in place without leaving holes', () => {
    const f = new ParticleField(9);
    const arr = f.particles;
    f.burst(10, 10, '#fff', 2, 10, 0.1);
    f.burst(20, 20, '#000', 2, 10, 1.0);
    f.update(250);
    expect(f.particles).toBe(arr);
    expect(f.particles.length).toBe(2);
    expect(f.particles.every((p) => p.color === '#000' && p.life > 0)).toBe(true);
  });
});

describe('Arcade render helpers', () => {
  it('fits the 1000x560 world into a viewport (letterbox) and maps points', () => {
    const view = computeViewport(800, 450, 2);
    expect(view.scale).toBe(0.8);
    expect(view.dpr).toBe(2);
    expect(computeViewport(800, 450, 3).dpr).toBe(2);
    expect(view.offsetX).toBe(0);
    expect(view.offsetY).toBeCloseTo(1, 5);
    expect(worldToScreen(500, 280, view)).toEqual({ x: 400, y: 225 });
    const wide = computeViewport(1200, 450, 1);
    expect(wide.scale).toBeCloseTo(450 / 560, 6);
    expect(wide.offsetX).toBeGreaterThan(0);
    expect(wide.dpr).toBe(1);
  });

  it('aims the turret at a target and places the muzzle on that line', () => {
    expect(turretAngleTo(TURRET_X, 100)).toBeCloseTo(0, 6);
    expect(turretAngleTo(TURRET_X + 100, TURRET_Y - 100)).toBeCloseTo(Math.PI / 4, 6);
    const m = muzzlePoint(turretAngleTo(TURRET_X - 200, TURRET_Y - 200));
    expect(m.x).toBeLessThan(TURRET_X);
    expect(m.y).toBeLessThan(TURRET_Y);
  });

  it('reads the palette from CSS tokens with safe fallbacks', () => {
    // no tokens in jsdom → fallback palette
    const fallback = readArcadePalette(document.body);
    expect(fallback).toEqual({ ...ARCADE_PALETTE });
    expect(readArcadePalette(null).space).toBe('#040607');
    const el = document.createElement('div');
    el.style.setProperty('--arc-space', '#010203');
    el.style.setProperty('--mode-arcade', '#ABCDEF');
    document.body.appendChild(el);
    const read = readArcadePalette(el);
    expect(read.space).toBe('#010203');
    expect(read.accent).toBe('#ABCDEF');
    expect(read.boss).toBe(ARCADE_PALETTE.boss);
    el.remove();
    // every variant has its own colour
    const colors = new Set(
      (['drone', 'scout', 'zigzag', 'tank', 'splitter', 'boss'] as const).map((v) => variantColor(ARCADE_PALETTE, v)),
    );
    expect(colors.size).toBe(6);
  });

  it('creates a deterministic starfield within the playfield', () => {
    const a = createStarfield(30, 3);
    expect(a).toEqual(createStarfield(30, 3));
    expect(a).toHaveLength(30);
    for (const s of a) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThanOrEqual(1000);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeLessThan(520);
      expect(s.r).toBeGreaterThan(0);
      expect([0, 1, 2]).toContain(s.layer);
    }
  });

  it('renders enemies, locked text and effects without throwing', () => {
    const { ctx, record } = fakeCtx();
    const snapshot = arcadeSnapshot();
    expect(snapshot.enemies.length).toBeGreaterThan(0);
    const enemy = snapshot.enemies[0]!;
    renderArcadeScene(ctx, {
      snapshot: { ...snapshot, enemies: [{ ...enemy, typed: 1, locked: true }] },
      particles: [{ x: 10, y: 20, vx: 0, vy: 0, life: 0.4, maxLife: 0.5, size: 2, color: ARCADE_PALETTE.accent }],
      stars: createStarfield(8, 2),
      timeMs: 1234,
      width: 800,
      height: 450,
      dpr: 2,
      shake: 4,
      flash: 0.5,
      shockwave: { radius: 30, alpha: 0.5 },
      lasers: [{ x: enemy.x, y: enemy.y, life: 0.1, maxLife: 0.2 }],
    });
    expect(record.calls).toContain('setTransform');
    expect(record.calls).toContain('fillText');
    expect(record.texts.join('')).toContain(enemy.word);
    expect(record.texts).toContain(enemy.word[0]);
    expect(record.texts).toContain(enemy.word.slice(1));
    expect(record.calls.filter((c) => c === 'arc').length).toBeGreaterThan(3);
  });

  it('draws every enemy variant, boss pips, power-ups and fx layers (incl. reduced motion)', () => {
    const snapshot = arcadeSnapshot();
    const proto = snapshot.enemies[0]!;
    const variants = ['drone', 'scout', 'zigzag', 'tank', 'splitter', 'boss', 'powerup'] as const;
    const enemies = variants.map((variant, i) => ({
      ...proto,
      id: 100 + i,
      variant,
      x: 100 + i * 120,
      word: `${variant}x`,
      segments: variant === 'boss' ? ['first', 'second', 'third'] : [`${variant}x`],
      segment: variant === 'boss' ? 1 : 0,
      power: variant === 'powerup' ? ('shield' as const) : null,
    }));
    for (const reducedMotion of [false, true]) {
      const { ctx, record } = fakeCtx();
      renderArcadeScene(ctx, {
        snapshot: { ...snapshot, enemies, slowMs: 1000, lives: 1 },
        stars: createStarfield(6, 1),
        timeMs: 500,
        width: 1000,
        height: 560,
        dpr: 1,
        bullets: [{ x0: 500, y0: 500, x1: 100, y1: 100, t: 0.05, duration: 0.1 }],
        rings: [{ x: 10, y: 10, radius: 5, maxRadius: 40, life: 0.2, maxLife: 0.4, color: '#fff', width: 3 }],
        texts: [{ x: 10, y: 10, text: '+120', color: '#fff', life: 0.5, maxLife: 0.9, size: 18 }],
        particles: [{ x: 1, y: 1, vx: 10, vy: 10, life: 0.3, maxLife: 0.4, size: 1, color: '#fff', kind: 'spark' }],
        hits: new Map([[100, 0.5]]),
        jitter: new Map([[101, 0.5]]),
        turretAngle: 0.4,
        intensity: 0.8,
        scroll: 3,
        insetTop: 60,
        panX: 40,
        arcs: [{ x0: 10, y0: 10, x1: 90, y1: 60, life: 0.2, maxLife: 0.3 }],
        reducedMotion,
      });
      for (const e of enemies) expect(record.texts.join('|')).toContain(e.word);
      expect(record.texts).toContain('+120');
      expect(record.calls).toContain('rotate');
      expect(record.calls).toContain('quadraticCurveTo'); // power-up sparkle
    }
  });
});

describe('Arcade best scores', () => {
  function memoryStorage(initial: Record<string, string> = {}): Storage {
    const data = new Map(Object.entries(initial));
    return {
      get length() {
        return data.size;
      },
      clear: () => data.clear(),
      getItem: (k: string) => data.get(k) ?? null,
      key: (i: number) => [...data.keys()][i] ?? null,
      removeItem: (k: string) => void data.delete(k),
      setItem: (k: string, v: string) => void data.set(k, String(v)),
    };
  }

  it('records only improvements per mode + difficulty and persists them', () => {
    const store = memoryStorage();
    const id = arcadeBestId('campaign', 'normal');
    expect(id).toBe('campaign:normal');
    expect(recordArcadeScore(id, 0, store)).toMatchObject({ best: 0, isRecord: false });
    expect(recordArcadeScore(id, 1200, store)).toMatchObject({ best: 1200, isRecord: true });
    expect(recordArcadeScore(id, 900, store)).toMatchObject({ best: 1200, isRecord: false });
    expect(recordArcadeScore(arcadeBestId('endless', 'hard'), 300, store).isRecord).toBe(true);
    const table = loadArcadeBest(store);
    expect(getArcadeBest(table, id)).toBe(1200);
    expect(getArcadeBest(table, 'endless:hard')).toBe(300);
    expect(getArcadeBest(table, 'campaign:easy')).toBe(0);
  });

  it('ignores corrupt or tampered records and missing storage', () => {
    expect(loadArcadeBest(memoryStorage({ [ARCADE_BEST_KEY]: '{bad json' }))).toEqual({});
    expect(loadArcadeBest(memoryStorage({ [ARCADE_BEST_KEY]: '[1,2]' }))).toEqual({});
    expect(
      loadArcadeBest(
        memoryStorage({
          [ARCADE_BEST_KEY]: JSON.stringify({ 'campaign:normal': 50.7, 'campaign:insane': 9, 'endless:easy': -4, 'endless:hard': 'x' }),
        }),
      ),
    ).toEqual({ 'campaign:normal': 50 });
    expect(loadArcadeBest(null)).toEqual({});
    expect(recordArcadeScore('bogus', 999, memoryStorage()).isRecord).toBe(false);
    expect(recordArcadeScore('campaign:hard', 10, null)).toMatchObject({ best: 10, isRecord: true });
  });
});

describe('Arcade sound synthesis', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns a safe no-op interface when AudioContext is unavailable', () => {
    const sfx = createArcadeSfx();
    for (const kind of ['laser', 'lock', 'shot', 'kill', 'wrong', 'stray', 'breach', 'emp', 'wave', 'victory', 'gameover', 'power', 'boss', 'segment', 'start'] as const) {
      expect(() => sfx.play(kind, { combo: 5 })).not.toThrow();
    }
    expect(() => sfx.dispose()).not.toThrow();
  });

  it('raises pitch with combo (one octave cap) and clamps volume', () => {
    expect(comboPitch(0)).toBe(1);
    expect(comboPitch(12)).toBe(2);
    expect(comboPitch(40)).toBe(2);
    expect(comboPitch(-3)).toBe(1);
    const sfx = createArcadeSfx({ volume: 3, muted: false });
    expect(sfx.volume).toBe(1);
    sfx.setVolume(-1);
    expect(sfx.volume).toBe(0);
    sfx.setMuted(true);
    expect(sfx.muted).toBe(true);
  });

  it('does not create an AudioContext while muted or at zero volume', () => {
    const ctor = vi.fn();
    vi.stubGlobal('AudioContext', ctor);
    const muted = createArcadeSfx({ muted: true });
    muted.play('kill');
    const silent = createArcadeSfx({ volume: 0 });
    silent.play('kill');
    expect(ctor).not.toHaveBeenCalled();
  });
});

describe('ArcadeGame component', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function stubCanvas() {
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => fakeCtx().ctx as unknown as CanvasRenderingContext2D,
    );
  }

  it('shows the start menu, starts on click, and toggles the mini keyboard dock', () => {
    stubCanvas();
    const { container } = render(
      <ArcadeGame
        words={['alpha', 'bravo', 'charl']}
        seed={42}
        layout={trQ}
        geometry={geometry}
        bestScore={1500}
        menu={<div data-testid="arcade-menu">menu</div>}
      />,
    );
    expect(screen.getByText('Space Defense')).toBeTruthy();
    expect(screen.getByTestId('arcade-menu')).toBeTruthy();
    expect(container.querySelector('.rf-arcade-best')?.textContent).toMatch(/1\D?500/);
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    expect(screen.queryByTestId('arcade-menu')).toBeNull();
    expect(container.querySelector('.rf-arcade-hud')?.textContent).toContain('Wave');
    expect(container.querySelector('.rf-arcade-hud')?.textContent).toContain('Score');
    expect(container.querySelector('.rf-arcade-hud')?.textContent).toContain('1/5');
    expect(screen.getByText('Type the first character to lock on')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Fire EMP' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Keyboard/ }));
    expect(container.querySelectorAll('.rf-arcade-minikbd .rf-sk-key').length).toBe(geometry.keys.length);
  });

  it('Enter starts, Esc pauses, Esc on pause returns to the menu; endless mode hides the wave cap', () => {
    stubCanvas();
    const { container } = render(
      <ArcadeGame words={['alpha', 'bravo']} seed={7} gameMode="endless" layout={trQ} geometry={geometry} />,
    );
    const root = container.querySelector('.rf-arcade') as HTMLElement;
    fireEvent.keyDown(root, { key: 'Enter' });
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    expect(container.querySelector('.rf-arcade-hud-item b')?.textContent).toBe('1');

    fireEvent.keyDown(root, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
    fireEvent.keyDown(root, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Paused' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
  });

  it('Enter on a menu control does not start the game', () => {
    stubCanvas();
    render(
      <ArcadeGame
        words={['alpha']}
        seed={1}
        layout={trQ}
        geometry={geometry}
        menu={<button type="button">Extended</button>}
      />,
    );
    fireEvent.keyDown(screen.getByRole('button', { name: 'Extended' }), { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
  });

  it('shows a mute toggle wired to the callback', () => {
    stubCanvas();
    const onToggleMute = vi.fn();
    const { rerender } = render(
      <ArcadeGame words={['alpha']} seed={1} layout={trQ} geometry={geometry} muted={false} onToggleMute={onToggleMute} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Mute' }));
    expect(onToggleMute).toHaveBeenCalledTimes(1);
    rerender(<ArcadeGame words={['alpha']} seed={1} layout={trQ} geometry={geometry} muted onToggleMute={onToggleMute} />);
    expect(screen.getByRole('button', { name: 'Unmute' }).getAttribute('aria-pressed')).toBe('true');
  });
});
