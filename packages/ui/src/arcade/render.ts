// render.ts — arcade canvas drawing: HiDPI viewport, parallax stars and nebula, vector ships
// per variant (drone/scout/zigzag/tank/splitter/boss/powerup), rotating turret, shield arc (lives),
// bullets, laser trails, explosion rings, shards, floating scores and a breach vignette.
// Colours come from the CSS tokens (readArcadePalette); the fallbacks use the same values.
import { arcadeMulberry32, ARCADE_BASE_Y, ARCADE_HEIGHT, ARCADE_WIDTH } from '@rafale/core';
import type { ArcadeEnemy, ArcadePowerKind, ArcadeSnapshot, ArcadeVariant } from '@rafale/core';
import type { ArcadeParticle } from './particles';

export interface ArcadePalette {
  space: string;
  nebulaA: string;
  nebulaB: string;
  nebulaC: string;
  star: string;
  text: string;
  dim: string;
  accent: string;
  laser: string;
  base: string;
  labelBg: string;
  ok: string;
  err: string;
  amber: string;
  violet: string;
  drone: string;
  scout: string;
  zigzag: string;
  tank: string;
  splitter: string;
  boss: string;
  power: string;
}

/** Fallback palette with the same values as themes.css (when CSS cannot be read, and in tests). */
export const ARCADE_PALETTE: Readonly<ArcadePalette> = {
  space: '#040607',
  nebulaA: 'rgba(73, 40, 194, 0.42)',
  nebulaB: 'rgba(191, 64, 250, 0.22)',
  nebulaC: 'rgba(91, 42, 98, 0.45)',
  star: '#E3D9FC',
  text: '#E3D9FC',
  dim: '#5E537E',
  accent: '#FF5CCB',
  laser: '#F2A0FF',
  base: '#C9B8FF',
  labelBg: 'rgba(8, 6, 14, 0.86)',
  ok: '#5BE3A9',
  err: '#FF5D7D',
  amber: '#FFB86B',
  violet: '#8B6DFF',
  drone: '#A99CEB',
  scout: '#5BE3A9',
  zigzag: '#8B6DFF',
  tank: '#FFB86B',
  splitter: '#FF5CCB',
  boss: '#FF5D7D',
  power: '#E3D9FC',
};

const TOKEN_MAP: Readonly<Record<keyof ArcadePalette, string>> = {
  space: '--arc-space',
  nebulaA: '--arc-nebula-a',
  nebulaB: '--arc-nebula-b',
  nebulaC: '--arc-nebula-c',
  star: '--arc-star',
  text: '--c-text',
  dim: '--c-text-dim',
  accent: '--mode-arcade',
  laser: '--arc-laser',
  base: '--arc-base',
  labelBg: '--arc-label-bg',
  ok: '--c-ok',
  err: '--c-err',
  amber: '--c-amber',
  violet: '--c-violet',
  drone: '--arc-drone',
  scout: '--arc-scout',
  zigzag: '--arc-zigzag',
  tank: '--arc-tank',
  splitter: '--arc-splitter',
  boss: '--arc-boss',
  power: '--arc-power',
};

/** Reads the palette from CSS tokens; empty or unreadable values use the fallback. */
export function readArcadePalette(el?: Element | null): ArcadePalette {
  const out: ArcadePalette = { ...ARCADE_PALETTE };
  if (el === null || el === undefined || typeof getComputedStyle !== 'function') return out;
  let cs: CSSStyleDeclaration;
  try {
    cs = getComputedStyle(el);
  } catch {
    return out;
  }
  for (const key of Object.keys(TOKEN_MAP) as (keyof ArcadePalette)[]) {
    const value = cs.getPropertyValue(TOKEN_MAP[key]).trim();
    if (value.length > 0) out[key] = value;
  }
  return out;
}

export function variantColor(palette: ArcadePalette, variant: ArcadeVariant): string {
  switch (variant) {
    case 'scout':
      return palette.scout;
    case 'zigzag':
      return palette.zigzag;
    case 'tank':
      return palette.tank;
    case 'splitter':
      return palette.splitter;
    case 'boss':
      return palette.boss;
    case 'powerup':
      return palette.power;
    default:
      return palette.drone;
  }
}

export function powerColor(palette: ArcadePalette, power: ArcadePowerKind | null): string {
  if (power === 'shield') return palette.ok;
  if (power === 'emp') return palette.amber;
  return palette.violet;
}

export interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  /** 0 far … 2 near (parallax layer). */
  layer: number;
}

export interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  dpr: number;
}

export interface ShockwaveFx {
  radius: number;
  alpha: number;
}

/** Laser beam at the moment of a kill (from the turret barrel to the target). */
export interface LaserFx {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

/** Cosmetic bullet from the turret to the target on every correct character. */
export interface BulletFx {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  duration: number;
}

export interface RingFx {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
}

export interface FloatTextFx {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

export interface RenderOptions {
  snapshot: ArcadeSnapshot;
  palette?: ArcadePalette;
  particles?: readonly ArcadeParticle[];
  stars?: readonly Star[];
  timeMs?: number;
  width: number;
  height: number;
  dpr: number;
  shake?: number;
  /** Breach vignette intensity (0..1). */
  flash?: number;
  shockwave?: ShockwaveFx | null;
  lasers?: readonly LaserFx[];
  bullets?: readonly BulletFx[];
  rings?: readonly RingFx[];
  texts?: readonly FloatTextFx[];
  /** Enemy id → hit flash (0..1). */
  hits?: ReadonlyMap<number, number>;
  /** Enemy id → wrong-key shake (0..1). */
  jitter?: ReadonlyMap<number, number>;
  /** Turret barrel angle (radians; 0 = up). */
  turretAngle?: number;
  /** Demo ships drifting behind the idle menu. */
  attract?: boolean;
  /** prefers-reduced-motion: no parallax, shake or pulses. */
  reducedMotion?: boolean;
}

export const TURRET_X = ARCADE_WIDTH / 2;
export const TURRET_Y = ARCADE_BASE_Y + 18;
export const TURRET_BARREL = 34;
const MONO = '"JetBrains Mono", "Cascadia Code", ui-monospace, monospace';
const STAR_DRIFT = [5, 12, 24];

/** Fits world coordinates (1000×560) into the canvas CSS box (letterbox). */
export function computeViewport(width: number, height: number, dpr: number): ViewportTransform {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const scale = Math.min(safeW / ARCADE_WIDTH, safeH / ARCADE_HEIGHT);
  return {
    scale,
    offsetX: (safeW - ARCADE_WIDTH * scale) / 2,
    offsetY: (safeH - ARCADE_HEIGHT * scale) / 2,
    width: safeW,
    height: safeH,
    dpr: Math.min(2, Math.max(1, dpr)),
  };
}

export function worldToScreen(x: number, y: number, view: ViewportTransform): { x: number; y: number } {
  return {
    x: view.offsetX + x * view.scale,
    y: view.offsetY + y * view.scale,
  };
}

/** Angle from the turret to the target (0 = up, positive = right). */
export function turretAngleTo(x: number, y: number): number {
  return Math.atan2(x - TURRET_X, TURRET_Y - y);
}

/** World position of the barrel tip. */
export function muzzlePoint(angle: number): { x: number; y: number } {
  return {
    x: TURRET_X + Math.sin(angle) * TURRET_BARREL,
    y: TURRET_Y - Math.cos(angle) * TURRET_BARREL,
  };
}

export function createStarfield(count = 90, seed = 7): Star[] {
  const rng = arcadeMulberry32(seed);
  const stars: Star[] = [];
  for (let i = 0; i < count; i++) {
    const layer = i % 3;
    stars.push({
      x: rng() * ARCADE_WIDTH,
      y: rng() * (ARCADE_BASE_Y - 10),
      r: 0.45 + layer * 0.45 + rng() * 0.7,
      phase: rng() * Math.PI * 2,
      layer,
    });
  }
  return stars;
}

function gradientOk(g: unknown): g is CanvasGradient {
  return typeof g === 'object' && g !== null && typeof (g as CanvasGradient).addColorStop === 'function';
}

/** Visible world width (letterbox side bands included) so the background fills the canvas. */
interface WorldSpan {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function visibleWorld(view: ViewportTransform): WorldSpan {
  const sc = view.scale > 0 ? view.scale : 1;
  return {
    minX: -view.offsetX / sc,
    maxX: (view.width - view.offsetX) / sc,
    minY: -view.offsetY / sc,
    maxY: (view.height - view.offsetY) / sc,
  };
}

const NEBULA_W = 500;
const NEBULA_H = 280;
let nebulaCache: { key: string; canvas: HTMLCanvasElement } | null = null;

function getNebulaCanvas(p: ArcadePalette): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${p.nebulaA}|${p.nebulaB}|${p.nebulaC}`;
  if (nebulaCache !== null && nebulaCache.key === key) return nebulaCache.canvas;
  try {
    const off = document.createElement('canvas');
    off.width = NEBULA_W;
    off.height = NEBULA_H;
    const octx = off.getContext('2d');
    if (octx === null || typeof octx.createRadialGradient !== 'function') return null;
    const sx = NEBULA_W / ARCADE_WIDTH;
    const sy = NEBULA_H / ARCADE_HEIGHT;
    const blobs: readonly [number, number, number, string][] = [
      [180, 110, 360, p.nebulaA],
      [820, 380, 330, p.nebulaB],
      [560, 220, 420, p.nebulaC],
    ];
    for (const [x, y, r, color] of blobs) {
      const g = octx.createRadialGradient(x * sx, y * sy, 0, x * sx, y * sy, r * sx);
      if (!gradientOk(g)) continue;
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      octx.fillStyle = g;
      octx.fillRect(0, 0, NEBULA_W, NEBULA_H);
    }
    nebulaCache = { key, canvas: off };
    return off;
  } catch {
    return null;
  }
}

const textWidthCache = new WeakMap<CanvasRenderingContext2D, Map<string, number>>();
const MAX_WIDTH_CACHE = 512;

function measureCached(ctx: CanvasRenderingContext2D, fontSize: number, text: string): number {
  if (text.length === 0) return 0;
  let map = textWidthCache.get(ctx);
  if (map === undefined) {
    map = new Map();
    textWidthCache.set(ctx, map);
  }
  const key = `${fontSize}:${text}`;
  const hit = map.get(key);
  if (hit !== undefined) return hit;
  const w = ctx.measureText(text).width;
  if (map.size >= MAX_WIDTH_CACHE) map.clear();
  map.set(key, w);
  return w;
}

function drawNebula(
  ctx: CanvasRenderingContext2D,
  p: ArcadePalette,
  timeMs: number,
  still: boolean,
  span: WorldSpan,
): void {
  const drift = still ? 0 : timeMs * 0.00004;
  const cached = getNebulaCanvas(p);
  if (cached !== null && typeof ctx.drawImage === 'function') {
    const dx = Math.sin(drift) * 28;
    const dy = Math.cos(drift * 0.8) * 16;
    ctx.drawImage(
      cached,
      span.minX + dx - 32,
      span.minY + dy - 20,
      span.maxX - span.minX + 64,
      span.maxY - span.minY + 40,
    );
    return;
  }
  const blobs: readonly [number, number, number, string][] = [
    [180 + Math.sin(drift) * 40, 110, 360, p.nebulaA],
    [820 + Math.cos(drift * 0.8) * 50, 380, 330, p.nebulaB],
    [560, 220 + Math.sin(drift * 1.3) * 30, 420, p.nebulaC],
  ];
  for (const [x, y, r, color] of blobs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    if (!gradientOk(g)) continue;
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(span.minX, span.minY, span.maxX - span.minX, span.maxY - span.minY);
  }
}

function drawStars(
  ctx: CanvasRenderingContext2D,
  stars: readonly Star[],
  p: ArcadePalette,
  timeMs: number,
  still: boolean,
  slow: boolean,
  world: WorldSpan,
): void {
  const span = ARCADE_BASE_Y - 10;
  const t = timeMs / 1000;
  const factor = slow ? 0.35 : 1;
  // The star field tiles horizontally for the side bands (wide canvas).
  const offsets = [0];
  if (world.minX < 0) offsets.push(-ARCADE_WIDTH);
  if (world.maxX > ARCADE_WIDTH) offsets.push(ARCADE_WIDTH);
  ctx.fillStyle = p.star;
  for (const star of stars) {
    const drift = still ? 0 : t * (STAR_DRIFT[star.layer] ?? 8) * factor;
    const y = (star.y + drift) % span;
    const twinkle = still ? 0.5 : 0.5 + 0.5 * Math.sin(timeMs * 0.0012 + star.phase);
    ctx.globalAlpha = 0.14 + star.layer * 0.1 + 0.26 * twinkle;
    for (const off of offsets) {
      const x = star.x + off;
      if (x < world.minX - 4 || x > world.maxX + 4) continue;
      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function dangerLevel(snapshot: ArcadeSnapshot): number {
  let max = 0;
  for (const e of snapshot.enemies) {
    if (e.variant === 'powerup') continue;
    max = Math.max(max, (e.y - 320) / (ARCADE_BASE_Y - 320));
  }
  return Math.min(1, Math.max(0, max));
}

function drawBase(
  ctx: CanvasRenderingContext2D,
  snapshot: ArcadeSnapshot,
  p: ArcadePalette,
  timeMs: number,
  angle: number,
  still: boolean,
): void {
  const danger = dangerLevel(snapshot);
  // Defence line: turns red and pulses as danger grows.
  const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(timeMs * 0.012);
  ctx.lineWidth = 2;
  ctx.strokeStyle = p.base;
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.moveTo(24, ARCADE_BASE_Y);
  ctx.lineTo(ARCADE_WIDTH - 24, ARCADE_BASE_Y);
  ctx.stroke();
  if (danger > 0) {
    ctx.strokeStyle = p.err;
    ctx.globalAlpha = danger * (0.35 + 0.4 * pulse);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, ARCADE_BASE_Y);
    ctx.lineTo(ARCADE_WIDTH - 24, ARCADE_BASE_Y);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.1;
  ctx.strokeStyle = p.base;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, ARCADE_BASE_Y + 7);
  ctx.lineTo(ARCADE_WIDTH - 24, ARCADE_BASE_Y + 7);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Shield arc: one segment per life.
  const maxLives = Math.max(1, snapshot.maxLives);
  const start = Math.PI + 0.32;
  const end = Math.PI * 2 - 0.32;
  const gap = 0.05;
  const seg = (end - start) / maxLives;
  const lowLife = snapshot.lives === 1 && snapshot.status === 'playing';
  for (let i = 0; i < maxLives; i++) {
    const on = i < snapshot.lives;
    ctx.strokeStyle = on ? (lowLife ? p.err : p.base) : p.dim;
    ctx.globalAlpha = on ? (lowLife && !still ? 0.55 + 0.45 * pulse : 0.9) : 0.28;
    ctx.lineWidth = on ? 4 : 2;
    ctx.beginPath();
    ctx.arc(TURRET_X, TURRET_Y + 8, 66, start + i * seg + gap, start + (i + 1) * seg - gap);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // EMP ready: a pulsing ring around the turret.
  if (snapshot.empCharge >= snapshot.empMax && snapshot.status === 'playing') {
    ctx.strokeStyle = p.amber;
    ctx.globalAlpha = still ? 0.5 : 0.25 + 0.35 * pulse;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(TURRET_X, TURRET_Y + 8, 78 + (still ? 0 : pulse * 4), Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Turret: the barrel turns to the target; dome and core (halo pass replaces shadowBlur).
  ctx.save();
  ctx.translate(TURRET_X, TURRET_Y);
  ctx.rotate(angle);
  ctx.fillStyle = p.laser;
  ctx.globalAlpha = 0.24;
  ctx.fillRect(-7, -TURRET_BARREL - 2, 14, TURRET_BARREL - 2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.base;
  ctx.fillRect(-4, -TURRET_BARREL, 8, TURRET_BARREL - 6);
  ctx.restore();

  ctx.fillStyle = p.space;
  ctx.strokeStyle = p.base;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(TURRET_X, TURRET_Y + 8, 34, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.accent;
  ctx.globalAlpha = still ? 0.85 : 0.65 + 0.35 * pulse;
  ctx.beginPath();
  ctx.arc(TURRET_X, TURRET_Y - 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function poly(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

/** Four-pointed star (sparkle) from the palette, for power-ups and decoration. */
function sparkle(ctx: CanvasRenderingContext2D, r: number, inner = 0.28): void {
  const k = r * inner;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(k, -k, r, 0);
  ctx.quadraticCurveTo(k, k, 0, r);
  ctx.quadraticCurveTo(-k, k, -r, 0);
  ctx.quadraticCurveTo(-k, -k, 0, -r);
  ctx.closePath();
}

const SCOUT_POLY: readonly (readonly [number, number])[] = [[0, 14], [-8, -10], [0, -5], [8, -10]];
const ZIGZAG_CORE: readonly (readonly [number, number])[] = [[0, -14], [12, 0], [0, 14], [-12, 0]];
const ZIGZAG_WING_L: readonly (readonly [number, number])[] = [[-12, 0], [-20, -6], [-17, 4]];
const ZIGZAG_WING_R: readonly (readonly [number, number])[] = [[12, 0], [20, -6], [17, 4]];
const TANK_HEX: readonly (readonly [number, number])[] = Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 3) * i + Math.PI / 6;
  return [Math.cos(a) * 19, Math.sin(a) * 19] as const;
});
const TANK_INNER_HEX: readonly (readonly [number, number])[] = TANK_HEX.map(([x, y]) => [x * 0.55, y * 0.55] as const);
const SPLITTER_L: readonly (readonly [number, number])[] = [[-9, 12], [-19, -9], [-9, -4], [1, -9]];
const SPLITTER_R: readonly (readonly [number, number])[] = [[9, 12], [-1, -9], [9, -4], [19, -9]];
const BOSS_OUTER: readonly (readonly [number, number])[] = [[-62, -10], [-38, -26], [38, -26], [62, -10], [44, 14], [16, 22], [-16, 22], [-44, 14]];
const BOSS_INNER: readonly (readonly [number, number])[] = [[-30, -12], [30, -12], [20, 8], [-20, 8]];
const DRONE_POLY: readonly (readonly [number, number])[] = [[0, 16], [-14, -10], [0, -4], [14, -10]];

function drawHull(
  ctx: CanvasRenderingContext2D,
  enemy: ArcadeEnemy,
  color: string,
  p: ArcadePalette,
  timeMs: number,
  still: boolean,
): void {
  const fill = p.space;
  ctx.fillStyle = fill;
  ctx.strokeStyle = color;
  ctx.lineWidth = enemy.locked ? 2.4 : 1.7;
  switch (enemy.variant) {
    case 'scout': {
      // Slim dart and engine trail
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(0, -30);
      ctx.stroke();
      ctx.globalAlpha = 1;
      poly(ctx, SCOUT_POLY);
      break;
    }
    case 'zigzag': {
      poly(ctx, ZIGZAG_CORE);
      ctx.fill();
      ctx.stroke();
      poly(ctx, ZIGZAG_WING_L);
      ctx.stroke();
      poly(ctx, ZIGZAG_WING_R);
      break;
    }
    case 'tank': {
      poly(ctx, TANK_HEX);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 0.5;
      poly(ctx, TANK_INNER_HEX);
      ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }
    case 'splitter': {
      poly(ctx, SPLITTER_L);
      ctx.fill();
      ctx.stroke();
      poly(ctx, SPLITTER_R);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }
    case 'boss': {
      poly(ctx, BOSS_OUTER);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 0.55;
      poly(ctx, BOSS_INNER);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // Remaining shield layers (pips)
      const remaining = enemy.segments.length - enemy.segment;
      const total = enemy.segments.length;
      for (let i = 0; i < total; i++) {
        ctx.globalAlpha = i < remaining ? 0.95 : 0.22;
        ctx.fillStyle = i < remaining ? color : p.dim;
        ctx.beginPath();
        ctx.arc((i - (total - 1) / 2) * 12, -18, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }
    case 'powerup': {
      const spin = still ? 0 : timeMs * 0.002;
      const pulse = still ? 1 : 1 + 0.12 * Math.sin(timeMs * 0.008);
      ctx.save();
      ctx.rotate(spin);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.22;
      sparkle(ctx, 24 * pulse);
      ctx.fill();
      ctx.globalAlpha = 1;
      sparkle(ctx, 17 * pulse);
      ctx.fill();
      ctx.fillStyle = p.text;
      sparkle(ctx, 7 * pulse);
      ctx.fill();
      ctx.restore();
      return;
    }
    default: {
      poly(ctx, DRONE_POLY);
    }
  }
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: ArcadeEnemy,
  p: ArcadePalette,
  timeMs: number,
  hit: number,
  jitter: number,
  still: boolean,
): void {
  const base = enemy.variant === 'powerup' ? powerColor(p, enemy.power) : variantColor(p, enemy.variant);
  const color = enemy.locked ? p.accent : base;

  if (enemy.locked) {
    // Lock: thin link from the turret to the target plus a rotating reticle
    ctx.strokeStyle = p.accent;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(TURRET_X, TURRET_Y - 8);
    ctx.lineTo(enemy.x, enemy.y);
    ctx.stroke();
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(still ? 0 : timeMs * 0.0025);
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2;
    const r = enemy.variant === 'boss' ? 74 : 30;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, r, (Math.PI / 2) * i + 0.2, (Math.PI / 2) * (i + 1) - 0.2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  if (enemy.locked) {
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.variant === 'boss' ? 56 : 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  drawHull(ctx, enemy, color, p, timeMs, still);
  if (hit > 0) {
    // Hit flash: white ring over the hull
    ctx.globalAlpha = hit * 0.85;
    ctx.strokeStyle = p.text;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.variant === 'boss' ? 50 : 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Word label: pill-shaped background, the typed part in the accent colour
  const word = enemy.word;
  const fontSize = enemy.variant === 'boss' ? 22 : 19;
  ctx.font = `600 ${fontSize}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const fullWidth = measureCached(ctx, fontSize, word);
  const typed = word.slice(0, enemy.typed);
  const remaining = word.slice(enemy.typed);
  const typedWidth = measureCached(ctx, fontSize, typed);
  const shakeX = jitter > 0 && !still ? Math.sin(timeMs * 0.09) * 5 * jitter : 0;
  const padX = 9;
  const h = fontSize + 11;
  const w = fullWidth + padX * 2;
  const labelY = enemy.y + (enemy.variant === 'boss' ? 46 : 33);
  const x0 = enemy.x - w / 2 + shakeX;
  const textX = x0 + padX;

  ctx.fillStyle = p.labelBg;
  roundRectPath(ctx, x0, labelY - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = jitter > 0 ? p.err : enemy.locked ? p.accent : base;
  ctx.globalAlpha = enemy.locked || jitter > 0 ? 0.9 : 0.35;
  ctx.lineWidth = enemy.locked ? 1.6 : 1;
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (typed.length > 0) {
    ctx.fillStyle = p.accent;
    ctx.fillText(typed, textX, labelY + 1);
  }
  ctx.fillStyle = enemy.locked ? p.text : enemy.variant === 'powerup' ? base : p.text;
  ctx.globalAlpha = enemy.locked ? 1 : 0.86;
  ctx.fillText(remaining, textX + typedWidth, labelY + 1);
  ctx.globalAlpha = 1;
}

const ATTRACT: readonly { variant: ArcadeVariant; lane: number; speed: number; phase: number }[] = [
  { variant: 'drone', lane: 0.16, speed: 26, phase: 0 },
  { variant: 'zigzag', lane: 0.34, speed: 20, phase: 180 },
  { variant: 'tank', lane: 0.55, speed: 14, phase: 60 },
  { variant: 'scout', lane: 0.72, speed: 38, phase: 300 },
  { variant: 'splitter', lane: 0.88, speed: 22, phase: 120 },
];

function drawAttract(ctx: CanvasRenderingContext2D, p: ArcadePalette, timeMs: number, still: boolean): void {
  const span = ARCADE_BASE_Y + 80;
  ctx.globalAlpha = 0.42;
  for (const a of ATTRACT) {
    const y = still ? 120 + a.phase * 0.6 : ((timeMs / 1000) * a.speed + a.phase) % span - 40;
    const x = a.lane * ARCADE_WIDTH + (a.variant === 'zigzag' && !still ? Math.sin(y / 45) * 50 : 0);
    const color = variantColor(p, a.variant);
    ctx.save();
    ctx.translate(x, y);
    drawHull(
      ctx,
      { id: 0, word: '', typed: 0, x, y, speed: 0, kind: 'word', variant: a.variant, locked: false, baseX: x, phase: 0, segments: [''], segment: 0, mistakes: 0, power: null },
      color,
      p,
      timeMs,
      still,
    );
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function renderArcadeScene(ctx: CanvasRenderingContext2D, options: RenderOptions): void {
  const {
    snapshot,
    palette = ARCADE_PALETTE,
    particles = [],
    stars = [],
    timeMs = 0,
    width,
    height,
    dpr,
    shake = 0,
    flash = 0,
    shockwave = null,
    lasers = [],
    bullets = [],
    rings = [],
    texts = [],
    hits,
    jitter,
    turretAngle = 0,
    attract = false,
    reducedMotion = false,
  } = options;
  const p = palette;
  const still = reducedMotion;
  const view = computeViewport(width, height, dpr);

  // Background (clear in device pixels, then fill in CSS pixels)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, Math.max(1, Math.round(width * view.dpr)), Math.max(1, Math.round(height * view.dpr)));
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = p.space;
  ctx.fillRect(0, 0, view.width, view.height);

  // World transform and a tiny camera shake
  const s = still ? 0 : shake;
  const shakeX = s > 0 ? Math.sin(timeMs * 0.09) * s : 0;
  const shakeY = s > 0 ? Math.cos(timeMs * 0.13) * s * 0.6 : 0;
  ctx.setTransform(
    view.dpr * view.scale,
    0,
    0,
    view.dpr * view.scale,
    view.dpr * (view.offsetX + shakeX),
    view.dpr * (view.offsetY + shakeY),
  );

  const slow = snapshot.slowMs > 0;
  const world = visibleWorld(view);
  drawNebula(ctx, p, timeMs, still, world);
  drawStars(ctx, stars, p, timeMs, still, slow, world);
  if (attract && snapshot.status === 'idle') drawAttract(ctx, p, timeMs, still);
  drawBase(ctx, snapshot, p, timeMs, turretAngle, still);

  // Shockwave (EMP) — wide soft outer stroke + crisp inner core replaces shadowBlur
  if (shockwave !== null && shockwave.alpha > 0) {
    const r = Math.max(1, shockwave.radius);
    ctx.strokeStyle = p.amber;
    ctx.globalAlpha = Math.max(0, shockwave.alpha) * 0.25;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(TURRET_X, TURRET_Y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0, shockwave.alpha);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(TURRET_X, TURRET_Y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  for (const enemy of snapshot.enemies) {
    drawEnemy(ctx, enemy, p, timeMs, hits?.get(enemy.id) ?? 0, jitter?.get(enemy.id) ?? 0, still);
  }

  // Bullets: short light streaks from the barrel to the target
  if (bullets.length > 0) {
    ctx.strokeStyle = p.laser;
    for (const b of bullets) {
      const k = Math.min(1, b.t / b.duration);
      const x = b.x0 + (b.x1 - b.x0) * k;
      const y = b.y0 + (b.y1 - b.y0) * k;
      const len = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) || 1;
      const ux = (b.x1 - b.x0) / len;
      const uy = (b.y1 - b.y0) / len;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x - ux * 16, y - uy * 16);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x - ux * 16, y - uy * 16);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }

  // Laser trails (kill beam)
  for (const laser of lasers) {
    const alpha = Math.max(0, laser.life / laser.maxLife);
    const m = muzzlePoint(turretAngleTo(laser.x, laser.y));
    ctx.strokeStyle = p.laser;
    ctx.globalAlpha = alpha * 0.24;
    ctx.lineWidth = 4 + 8 * alpha;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(laser.x, laser.y);
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 1 + 3 * alpha;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(laser.x, laser.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Explosion rings
  for (const ring of rings) {
    const k = 1 - Math.max(0, ring.life / ring.maxLife);
    const radius = ring.radius + (ring.maxRadius - ring.radius) * k;
    ctx.globalAlpha = Math.max(0, 1 - k);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.width * (1 - k * 0.6);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, Math.max(1, radius), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Particles
  for (const part of particles) {
    const alpha = Math.max(0, part.life / part.maxLife);
    ctx.globalAlpha = alpha;
    if (part.kind === 'spark') {
      ctx.strokeStyle = part.color;
      ctx.lineWidth = part.size;
      ctx.beginPath();
      ctx.moveTo(part.x, part.y);
      ctx.lineTo(part.x - part.vx * 0.035, part.y - part.vy * 0.035);
      ctx.stroke();
    } else {
      ctx.fillStyle = part.color;
      ctx.beginPath();
      ctx.arc(part.x, part.y, Math.max(0.5, part.size * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Floating score texts
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of texts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    const rise = (1 - alpha) * 34;
    ctx.globalAlpha = Math.min(1, alpha * 1.6);
    ctx.font = `700 ${ft.size}px ${MONO}`;
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y - rise);
  }
  ctx.globalAlpha = 1;

  // Slow motion: a faint purple veil over the scene
  if (slow) {
    ctx.fillStyle = p.violet;
    ctx.globalAlpha = 0.07 * Math.min(1, snapshot.slowMs / 600);
    ctx.fillRect(0, 0, ARCADE_WIDTH, ARCADE_HEIGHT);
    ctx.globalAlpha = 1;
  }

  // Breach vignette (screen space): red creeping in from the edges
  if (flash > 0) {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    const cx = view.width / 2;
    const cy = view.height / 2;
    const g = ctx.createRadialGradient(cx, cy, Math.min(cx, cy) * 0.45, cx, cy, Math.hypot(cx, cy));
    if (gradientOk(g)) {
      g.addColorStop(0, 'rgba(255, 93, 125, 0)');
      g.addColorStop(1, `rgba(255, 93, 125, ${Math.min(0.55, flash * 0.55)})`);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = `rgba(255, 93, 125, ${Math.min(0.18, flash * 0.18)})`;
    }
    ctx.fillRect(0, 0, view.width, view.height);
  }
}
