// render.ts — arcade canvas drawing: HiDPI viewport, nebula, stars that stretch into wind as the
// combo grows, a planet horizon that doubles as the shield, vector ships per variant, the turret,
// bullets, explosions, floating scores and a breach vignette.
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
  planet: string;
  horizon: string;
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
  labelBg: 'rgba(8, 6, 14, 0.78)',
  planet: '#160B22',
  horizon: '#B9A8FF',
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
  planet: '--arc-planet',
  horizon: '--arc-horizon',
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
  if (power === 'emp') return palette.accent;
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

/** Lightning of the relay upgrade, from the destroyed target to the next one. */
export interface ArcFx {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  life: number;
  maxLife: number;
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
  arcs?: readonly ArcFx[];
  /** Enemy id → hit flash (0..1). */
  hits?: ReadonlyMap<number, number>;
  /** Enemy id → wrong-key shake (0..1). */
  jitter?: ReadonlyMap<number, number>;
  /** Turret barrel angle (radians; 0 = up). */
  turretAngle?: number;
  /** How hard the wind blows (0..1, follows the combo multiplier). */
  intensity?: number;
  /** Distance the star field has travelled, in seconds at rest speed (defaults to the time). */
  scroll?: number;
  /** CSS pixels kept free above the arena for the readouts. */
  insetTop?: number;
  /** Shifts the arena sideways (CSS pixels), to make room for the menu. */
  panX?: number;
  /** prefers-reduced-motion: no parallax, shake or pulses. */
  reducedMotion?: boolean;
}

export const TURRET_X = ARCADE_WIDTH / 2;
export const TURRET_Y = ARCADE_BASE_Y + 18;
export const TURRET_BARREL = 34;
const MONO = '"JetBrains Mono", "Cascadia Code", ui-monospace, monospace';
const STAT = 'Bahnschrift, Inter, system-ui, sans-serif';
const STAR_DRIFT = [5, 12, 24];
/** The planet is a circle this large, so its horizon only bends slightly across the arena. */
const PLANET_R = 5200;

/** Fits world coordinates (1000×560) into the canvas CSS box; spare height goes above the arena. */
export function computeViewport(width: number, height: number, dpr: number, insetTop = 0, panX = 0): ViewportTransform {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const roomH = Math.max(1, safeH - Math.max(0, insetTop));
  const scale = Math.min(safeW / ARCADE_WIDTH, roomH / ARCADE_HEIGHT);
  const spare = roomH - ARCADE_HEIGHT * scale;
  return {
    scale,
    offsetX: (safeW - ARCADE_WIDTH * scale) / 2 + panX,
    offsetY: insetTop > 0 ? insetTop + spare * 0.7 : spare / 2,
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
  strength: number,
): void {
  ctx.globalAlpha = strength;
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
    ctx.globalAlpha = 1;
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
  ctx.globalAlpha = 1;
}

function drawStars(
  ctx: CanvasRenderingContext2D,
  stars: readonly Star[],
  p: ArcadePalette,
  timeMs: number,
  still: boolean,
  scroll: number,
  wind: number,
  world: WorldSpan,
): void {
  const top = Math.min(0, world.minY);
  const span = ARCADE_BASE_Y + 40 - top;
  // The star field tiles horizontally for the side bands (wide canvas).
  const offsets = [0];
  if (world.minX < 0) offsets.push(-ARCADE_WIDTH);
  if (world.maxX > ARCADE_WIDTH) offsets.push(ARCADE_WIDTH);
  ctx.fillStyle = p.star;
  ctx.strokeStyle = p.star;
  for (const star of stars) {
    const speed = STAR_DRIFT[star.layer] ?? 8;
    const y = top + ((star.y + (still ? 0 : scroll * speed)) % span);
    const twinkle = still ? 0.5 : 0.5 + 0.5 * Math.sin(timeMs * 0.0012 + star.phase);
    // Speed shows as wind: with a combo the stars stretch into streaks.
    const streak = still ? 0 : wind * speed * 2.6;
    // Faint at the very top, where the readouts are.
    const clear = Math.min(1, 0.25 + Math.max(0, y - streak - top) / 110);
    ctx.globalAlpha = (0.14 + star.layer * 0.1 + 0.26 * twinkle) * clear;
    for (const off of offsets) {
      const x = star.x + off;
      if (x < world.minX - 4 || x > world.maxX + 4) continue;
      ctx.beginPath();
      if (streak > 3) {
        ctx.lineWidth = star.r * 1.3;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - streak);
        ctx.stroke();
      } else {
        ctx.arc(x, y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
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

function horizonPath(ctx: CanvasRenderingContext2D, world: WorldSpan, lift = 0): void {
  const half = Math.max(TURRET_X - world.minX, world.maxX - TURRET_X) + 40;
  const a = Math.asin(Math.min(1, half / PLANET_R));
  ctx.beginPath();
  ctx.arc(TURRET_X, ARCADE_BASE_Y + PLANET_R, PLANET_R + lift, -Math.PI / 2 - a, -Math.PI / 2 + a);
}

/** The planet to defend. Its rim is the shield: it fades with every lost life. */
function drawPlanet(
  ctx: CanvasRenderingContext2D,
  snapshot: ArcadeSnapshot,
  p: ArcadePalette,
  timeMs: number,
  still: boolean,
  wind: number,
  world: WorldSpan,
): void {
  const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(timeMs * 0.009);
  const shield = snapshot.lives / Math.max(1, snapshot.maxLives);
  const lowLife = snapshot.lives <= 1 && snapshot.maxLives > 1 && snapshot.status === 'playing';
  const rim = lowLife ? p.err : p.horizon;

  // Air glow above the horizon: wide, faint strokes.
  ctx.strokeStyle = rim;
  for (const [width, alpha] of [[64, 0.035], [36, 0.05], [16, 0.08]] as const) {
    ctx.globalAlpha = alpha * (0.5 + 0.5 * shield + wind * 0.8);
    ctx.lineWidth = width;
    horizonPath(ctx, world);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  horizonPath(ctx, world);
  ctx.lineTo(world.maxX + 40, world.maxY + 40);
  ctx.lineTo(world.minX - 40, world.maxY + 40);
  ctx.closePath();
  ctx.fillStyle = p.planet;
  ctx.fill();

  ctx.globalAlpha = lowLife && !still ? 0.45 + 0.45 * pulse : 0.25 + 0.7 * shield;
  ctx.lineWidth = 1 + 1.6 * shield;
  horizonPath(ctx, world);
  ctx.stroke();

  // A target close to the ground turns the horizon rose.
  const danger = dangerLevel(snapshot);
  if (danger > 0) {
    ctx.strokeStyle = p.err;
    ctx.globalAlpha = danger * (0.3 + 0.45 * pulse);
    ctx.lineWidth = 3;
    horizonPath(ctx, world);
    ctx.stroke();
    ctx.globalAlpha = danger * 0.1;
    ctx.lineWidth = 34;
    horizonPath(ctx, world);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawTurret(
  ctx: CanvasRenderingContext2D,
  snapshot: ArcadeSnapshot,
  p: ArcadePalette,
  timeMs: number,
  angle: number,
  recoil: number,
  still: boolean,
): void {
  const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(timeMs * 0.006);
  const ready = snapshot.empCharge >= snapshot.empMax && snapshot.status === 'playing';
  const charge = Math.min(1, snapshot.empCharge / Math.max(1, snapshot.empMax));

  // The EMP charge runs around the dome; a full one pulses.
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = p.dim;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.arc(TURRET_X, TURRET_Y + 4, 44, Math.PI, Math.PI * 2);
  ctx.stroke();
  if (charge > 0) {
    ctx.strokeStyle = ready ? p.accent : p.horizon;
    ctx.globalAlpha = ready ? 0.65 + 0.35 * pulse : 0.8;
    ctx.beginPath();
    ctx.arc(TURRET_X, TURRET_Y + 4, 44, Math.PI, Math.PI * (1 + charge));
    ctx.stroke();
    if (ready) {
      ctx.globalAlpha = 0.16 + 0.14 * pulse;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(TURRET_X, TURRET_Y + 4, 44, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.lineCap = 'butt';

  // Twin barrel, pushed back by every shot.
  ctx.save();
  ctx.translate(TURRET_X, TURRET_Y);
  ctx.rotate(angle);
  const back = still ? 0 : recoil * 7;
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.base;
  ctx.fillRect(-6, -TURRET_BARREL + back, 4, TURRET_BARREL - 8);
  ctx.fillRect(2, -TURRET_BARREL + back, 4, TURRET_BARREL - 8);
  if (recoil > 0 && !still) {
    ctx.fillStyle = p.laser;
    ctx.globalAlpha = recoil * 0.8;
    ctx.beginPath();
    ctx.arc(0, -TURRET_BARREL - 1, 4 + 7 * recoil, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.globalAlpha = 1;
  ctx.fillStyle = p.planet;
  ctx.strokeStyle = p.base;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(TURRET_X, TURRET_Y + 6, 27, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.base;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.moveTo(TURRET_X, TURRET_Y + 6);
  ctx.arc(TURRET_X, TURRET_Y + 6, 27, -Math.PI / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.accent;
  ctx.globalAlpha = still ? 0.9 : 0.7 + 0.3 * pulse;
  ctx.beginPath();
  ctx.arc(TURRET_X, TURRET_Y - 5, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

type Point = readonly [number, number];

function poly(ctx: CanvasRenderingContext2D, points: readonly Point[]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

const mirror = (points: readonly Point[]): Point[] => points.map(([x, y]) => [-x, y] as const);

/** Four-pointed star (sparkle) from the palette, for power-ups. */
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

/** A ship, described by its left half (nose down); the right half is its mirror image. */
interface Ship {
  left: readonly Point[];
  right: readonly Point[];
  /** Closed outline; null when the two halves are separate hulls. */
  outline: readonly Point[] | null;
  plate: readonly Point[] | null;
  /** Engine x, y and flame length; engines off the axis are mirrored. */
  engines: readonly (readonly [number, number, number])[];
  /** Radius that holds the hull (reticle and label distance). */
  radius: number;
  below: number;
}

function ship(
  left: readonly Point[],
  engines: Ship['engines'],
  options: { plate?: readonly Point[]; split?: boolean } = {},
): Ship {
  const right = mirror(left);
  const axis = ([x]: Point) => x === 0;
  const { plate } = options;
  return {
    left,
    right,
    outline: options.split ? null : [...left, ...[...right].reverse().filter((pt) => !axis(pt))],
    plate: plate === undefined ? null : [...plate, ...[...mirror(plate)].reverse().filter((pt) => !axis(pt))],
    engines: engines.flatMap(([x, y, len]) => (x === 0 ? [[x, y, len] as const] : [[x, y, len] as const, [-x, y, len] as const])),
    radius: Math.max(...left.map(([x, y]) => Math.hypot(x, y))) + 9,
    below: Math.max(...left.map(([, y]) => y)),
  };
}

const SHIPS: Readonly<Record<Exclude<ArcadeVariant, 'powerup'>, Ship>> = {
  drone: ship([[0, -7], [-6, -11], [-18, -14], [-10, 3], [0, 19]], [[-6, -11, 13]]),
  scout: ship([[0, -9], [-4, -13], [-12, -18], [-6, -2], [-4, 7], [0, 23]], [[0, -10, 24]]),
  zigzag: ship([[0, -8], [-8, -6], [-27, -17], [-17, 1], [-6, 6], [0, 14]], [[-9, -7, 12]]),
  tank: ship([[0, -21], [-15, -21], [-25, -10], [-25, 8], [-14, 20], [0, 23]], [[-9, -21, 11]], {
    plate: [[0, -11], [-10, -11], [-14, -1], [-8, 10], [0, 12]],
  }),
  splitter: ship([[-4, -13], [-21, -16], [-25, 2], [-11, 18], [-4, 7]], [[-13, -15, 12]], { split: true }),
  boss: ship(
    [[0, -30], [-34, -35], [-54, -25], [-82, -21], [-96, -2], [-64, 11], [-42, 14], [-24, 31], [0, 36]],
    [[-20, -34, 20], [-46, -29, 14]],
    { plate: [[0, -17], [-26, -17], [-36, -2], [-20, 13], [0, 18]] },
  ),
};

function drawFlames(ctx: CanvasRenderingContext2D, hull: Ship, color: string, p: ArcadePalette, timeMs: number, phase: number, fade: number, still: boolean): void {
  hull.engines.forEach(([x, y, length], i) => {
    const flicker = still ? 0.85 : 0.8 + 0.2 * Math.sin(timeMs * 0.035 + phase + i * 2.1);
    const len = length * flicker;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.34 * fade;
    poly(ctx, [[x - 4, y + 1], [x + 4, y + 1], [x, y - len * 1.5]]);
    ctx.fill();
    ctx.fillStyle = p.text;
    ctx.globalAlpha = 0.75 * fade;
    poly(ctx, [[x - 2, y + 1], [x + 2, y + 1], [x, y - len * 0.7]]);
    ctx.fill();
  });
}

function drawShip(ctx: CanvasRenderingContext2D, enemy: ArcadeEnemy, color: string, p: ArcadePalette, timeMs: number, hit: number, fade: number, still: boolean): void {
  if (enemy.variant === 'powerup') {
    const spin = still ? 0 : timeMs * 0.0016;
    const beat = still ? 1 : 1 + 0.08 * Math.sin(timeMs * 0.008);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.7 * fade;
    ctx.beginPath();
    ctx.arc(0, 0, 23 * beat, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.16 * fade;
    ctx.fill();
    ctx.save();
    ctx.rotate(spin);
    ctx.globalAlpha = fade;
    sparkle(ctx, 16 * beat);
    ctx.fill();
    ctx.fillStyle = p.text;
    sparkle(ctx, 7 * beat);
    ctx.fill();
    ctx.restore();
    return;
  }

  const hull = SHIPS[enemy.variant];
  drawFlames(ctx, hull, color, p, timeMs, enemy.phase, fade, still);

  // Two facets lit from the right, over a solid base so stars never shine through.
  const pieces = hull.outline !== null ? [hull.outline] : [hull.left, hull.right];
  ctx.fillStyle = p.space;
  ctx.globalAlpha = fade;
  for (const piece of pieces) {
    poly(ctx, piece);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.3 * fade;
  poly(ctx, hull.left);
  ctx.fill();
  ctx.globalAlpha = 0.62 * fade;
  poly(ctx, hull.right);
  ctx.fill();
  if (hull.plate !== null) {
    ctx.fillStyle = p.space;
    ctx.globalAlpha = 0.45 * fade;
    poly(ctx, hull.plate);
    ctx.fill();
  }
  if (hit > 0) {
    ctx.fillStyle = p.text;
    ctx.globalAlpha = hit * 0.7 * fade;
    for (const piece of pieces) {
      poly(ctx, piece);
      ctx.fill();
    }
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.globalAlpha = fade;
  for (const piece of pieces) {
    poly(ctx, piece);
    ctx.stroke();
  }

  const beat = still ? 0.8 : 0.7 + 0.3 * Math.sin(timeMs * 0.006 + enemy.phase);
  if (enemy.variant === 'splitter') {
    // The seam that holds the two halves together.
    ctx.strokeStyle = p.text;
    ctx.globalAlpha = beat * fade;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(0, 9);
    ctx.stroke();
  } else if (enemy.variant === 'boss') {
    // One light per word that is still to be typed.
    const total = enemy.segments.length;
    for (let i = 0; i < total; i++) {
      const on = i >= enemy.segment;
      ctx.fillStyle = on ? p.text : p.dim;
      ctx.globalAlpha = (on ? 1 : 0.4) * fade;
      ctx.beginPath();
      ctx.arc((i - (total - 1) / 2) * 15, -24, on ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = color;
    ctx.globalAlpha = beat * fade;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = p.text;
    ctx.globalAlpha = beat * fade;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.variant === 'tank' ? 4 : 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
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
  still: boolean,
): void {
  const color = enemy.variant === 'powerup' ? powerColor(p, enemy.power) : variantColor(p, enemy.variant);
  // Targets fade in as they enter.
  const fade = enemy.locked ? 1 : 0.2 + 0.8 * Math.min(1, enemy.y / 26);
  const radius = enemy.variant === 'powerup' ? 30 : SHIPS[enemy.variant].radius;

  if (enemy.locked) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(still ? 0 : timeMs * 0.0018);
    ctx.strokeStyle = p.accent;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = ((Math.PI * 2) / 3) * i;
      ctx.beginPath();
      ctx.arc(0, 0, radius, a, a + 1.15);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  if (!still) {
    // Zigzags bank into their turns, everything else sways a little; a hit kicks the ship back.
    const sway = Math.cos(enemy.phase + enemy.y / 45);
    ctx.rotate(enemy.variant === 'zigzag' ? sway * -0.3 : enemy.variant === 'boss' ? 0 : sway * 0.06);
    if (hit > 0) ctx.translate(0, -4 * hit);
  }
  drawShip(ctx, enemy, color, p, timeMs, hit, fade, still);
  ctx.restore();
}

/** The word under a ship. Labels are drawn after all ships, so no hull ever covers a letter. */
function drawLabel(ctx: CanvasRenderingContext2D, enemy: ArcadeEnemy, p: ArcadePalette, timeMs: number, jitter: number, dimmed: boolean, still: boolean): void {
  const word = enemy.word;
  const fontSize = enemy.variant === 'boss' ? 26 : 21;
  const below = enemy.variant === 'powerup' ? 23 : SHIPS[enemy.variant].below;
  ctx.font = `600 ${fontSize}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const typed = word.slice(0, enemy.typed);
  const remaining = word.slice(enemy.typed);
  const fullWidth = measureCached(ctx, fontSize, word);
  const typedWidth = measureCached(ctx, fontSize, typed);
  const shakeX = jitter > 0 && !still ? Math.sin(timeMs * 0.09) * 5 * jitter : 0;
  const h = fontSize + 9;
  const w = fullWidth + 16;
  const labelY = enemy.y + below + 8 + h / 2;
  const x0 = enemy.x - w / 2 + shakeX;
  const textX = x0 + 8;

  ctx.globalAlpha = 1;
  ctx.fillStyle = p.labelBg;
  roundRectPath(ctx, x0, labelY - h / 2, w, h, 6);
  ctx.fill();
  if (jitter > 0) {
    ctx.strokeStyle = p.err;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = Math.min(1, jitter * 1.4);
    ctx.stroke();
  }

  if (typed.length > 0) {
    ctx.fillStyle = enemy.locked ? p.accent : p.dim;
    ctx.globalAlpha = 1;
    ctx.fillText(typed, textX, labelY + 1);
  }
  ctx.fillStyle = enemy.variant === 'powerup' ? powerColor(p, enemy.power) : p.text;
  // While a word is being typed the others step back a little.
  ctx.globalAlpha = enemy.locked ? 1 : dimmed ? 0.66 : 0.95;
  ctx.fillText(remaining, textX + typedWidth, labelY + 1);
  if (enemy.locked && word.length > 0) {
    ctx.fillStyle = p.accent;
    ctx.globalAlpha = 0.95;
    ctx.fillRect(textX, labelY + h / 2 - 2.5, fullWidth * (enemy.typed / word.length), 2.5);
  }
  ctx.globalAlpha = 1;
}

/** A jagged line that changes a few times a second (relay lightning). */
function drawArcs(ctx: CanvasRenderingContext2D, arcs: readonly ArcFx[], p: ArcadePalette, still: boolean): void {
  for (const arc of arcs) {
    const alpha = Math.max(0, arc.life / arc.maxLife);
    const steps = 7;
    const dx = arc.x1 - arc.x0;
    const dy = arc.y1 - arc.y0;
    const len = Math.hypot(dx, dy) || 1;
    const shape = Math.floor(arc.life * 30);
    ctx.beginPath();
    ctx.moveTo(arc.x0, arc.y0);
    for (let i = 1; i < steps; i++) {
      const k = i / steps;
      const off = still ? 0 : Math.sin(i * 12.9898 + shape * 78.233) * Math.min(16, len * 0.12);
      ctx.lineTo(arc.x0 + dx * k - (dy / len) * off, arc.y0 + dy * k + (dx / len) * off);
    }
    ctx.lineTo(arc.x1, arc.y1);
    ctx.strokeStyle = p.horizon;
    ctx.globalAlpha = alpha * 0.3;
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = p.text;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2;
    ctx.stroke();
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
    arcs = [],
    hits,
    jitter,
    turretAngle = 0,
    intensity = 0,
    scroll = timeMs / 1000,
    insetTop = 0,
    panX = 0,
    reducedMotion = false,
  } = options;
  const p = palette;
  const still = reducedMotion;
  const view = computeViewport(width, height, dpr, insetTop, panX);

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
  const wind = Math.min(1, Math.max(0, intensity));
  const world = visibleWorld(view);
  drawNebula(ctx, p, timeMs, still, world, 0.62 + 0.38 * wind);
  drawStars(ctx, stars, p, timeMs, still, scroll, wind, world);
  drawPlanet(ctx, snapshot, p, timeMs, still, wind, world);
  let recoil = 0;
  for (const b of bullets) recoil = Math.max(recoil, 1 - b.t / b.duration);
  drawTurret(ctx, snapshot, p, timeMs, turretAngle, recoil, still);

  // Shockwave (EMP) — wide soft outer stroke + crisp inner core replaces shadowBlur
  if (shockwave !== null && shockwave.alpha > 0) {
    const r = Math.max(1, shockwave.radius);
    ctx.strokeStyle = p.accent;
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
    drawEnemy(ctx, enemy, p, timeMs, hits?.get(enemy.id) ?? 0, still);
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

  drawArcs(ctx, arcs, p, still);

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

  // Words over everything that explodes; the locked one last.
  const busy = snapshot.lockedEnemyId !== null;
  for (const enemy of snapshot.enemies) {
    if (!enemy.locked) drawLabel(ctx, enemy, p, timeMs, jitter?.get(enemy.id) ?? 0, busy, still);
  }
  for (const enemy of snapshot.enemies) {
    if (enemy.locked) drawLabel(ctx, enemy, p, timeMs, jitter?.get(enemy.id) ?? 0, false, still);
  }

  // Floating score texts
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of texts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    const rise = (1 - alpha) * 34;
    ctx.globalAlpha = Math.min(1, alpha * 1.6);
    ctx.font = `600 ${ft.size}px ${STAT}`;
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y - rise);
  }
  ctx.globalAlpha = 1;

  // Slow motion: a faint purple veil over the scene
  if (slow) {
    ctx.fillStyle = p.violet;
    ctx.globalAlpha = 0.07 * Math.min(1, snapshot.slowMs / 600);
    ctx.fillRect(world.minX, world.minY, world.maxX - world.minX, world.maxY - world.minY);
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
