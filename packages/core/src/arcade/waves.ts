// waves.ts — deterministic wave plans (words or symbol tokens), enemy variant mix,
// boss waves and word selection helpers.
import { arcadeMulberry32, type ArcadeRng } from './rng';
import {
  ARCADE_SYMBOL_TOKENS,
  ARCADE_VARIANT_SPEED,
  ARCADE_WIDTH,
  type ArcadeEnemyKind,
  type ArcadeSource,
  type ArcadeVariant,
  type NormalizedArcadeConfig,
} from './types';

export interface PlannedEnemy {
  word: string;
  spawnAtMs: number;
  x: number;
  speed: number;
  kind: ArcadeEnemyKind;
  variant: ArcadeVariant;
  /** Boss segments ([word] for other variants). */
  segments: string[];
}

export interface WavePlan {
  wave: number;
  enemies: PlannedEnemy[];
}

/** Wave margin (spawn x range). */
export const ARCADE_SPAWN_MARGIN = 80;
/** The wave in which each variant first appears (for the UI "New enemy" banner). */
export const ARCADE_VARIANT_INTRO: Readonly<Partial<Record<number, ArcadeVariant>>> = {
  2: 'zigzag',
  3: 'tank',
  4: 'splitter',
};

export function arcadePool(source: ArcadeSource, symbolWaves: boolean): readonly string[] {
  if (symbolWaves) {
    return source.symbols !== undefined && source.symbols.length > 0
      ? source.symbols
      : ARCADE_SYMBOL_TOKENS;
  }
  return source.words.length > 0 ? source.words : ['focus', 'speed', 'flow', 'rhythm'];
}

/** Preferred word length per variant. */
export function variantLengthOk(variant: ArcadeVariant, word: string): boolean {
  const n = [...word].length;
  switch (variant) {
    case 'scout':
      return n >= 2 && n <= 4;
    case 'tank':
      return n >= 7;
    case 'splitter':
      return n >= 5 && n <= 8;
    case 'boss':
      return n >= 5;
    case 'powerup':
      return n >= 3 && n <= 5;
    default:
      return n >= 3 && n <= 7;
  }
}

/**
 * Picks a word that suits the variant from the pool (bounded attempts, deterministic).
 * `accept` adds a constraint (e.g. unique first letters); if nothing fits, the length
 * constraint is relaxed, and failing that a random word is returned.
 */
export function pickArcadeWord(
  pool: readonly string[],
  rng: ArcadeRng,
  variant: ArcadeVariant,
  accept: (word: string) => boolean = () => true,
  tries = 14,
): string {
  let loose: string | null = null;
  for (let i = 0; i < tries; i++) {
    const w = pool[Math.floor(rng() * pool.length)]!;
    if (!accept(w)) continue;
    if (variantLengthOk(variant, w)) return w;
    if (loose === null) loose = w;
  }
  if (loose !== null) return loose;
  // Full scan: first acceptable word (deterministic fallback for small pools).
  const start = Math.floor(rng() * pool.length);
  for (let i = 0; i < pool.length; i++) {
    const w = pool[(start + i) % pool.length]!;
    if (accept(w) && variantLengthOk(variant, w)) return w;
  }
  // For longer variants on short pools (e.g. symbol waves), prefer the longest acceptable token.
  if (variant === 'tank' || variant === 'splitter' || variant === 'boss') {
    let best: string | null = null;
    let bestLen = -1;
    for (let i = 0; i < pool.length; i++) {
      const w = pool[(start + i) % pool.length]!;
      if (!accept(w)) continue;
      const len = [...w].length;
      if (len > bestLen) {
        best = w;
        bestLen = len;
      }
    }
    if (best !== null) return best;
  }
  for (let i = 0; i < pool.length; i++) {
    const w = pool[(start + i) % pool.length]!;
    if (accept(w)) return w;
  }
  return pool[start]!;
}

/** Whether the wave has a boss (campaign: last wave; endless: every 5th wave). */
export function isBossWave(wave: number, config: NormalizedArcadeConfig): boolean {
  if (!config.bossWaves) return false;
  return config.mode === 'endless' ? wave % 5 === 0 : wave === config.maxWaves;
}

/** Variant weights by wave number (new variants come in gradually). */
export function variantWeights(wave: number): readonly [ArcadeVariant, number][] {
  const out: [ArcadeVariant, number][] = [['drone', 1], ['scout', 0.35]];
  if (wave >= 2) out.push(['zigzag', 0.35]);
  if (wave >= 3) out.push(['tank', 0.25]);
  if (wave >= 4) out.push(['splitter', 0.25]);
  return out;
}

function pickVariant(rng: ArcadeRng, wave: number): ArcadeVariant {
  const weights = variantWeights(wave);
  const total = weights.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [variant, w] of weights) {
    r -= w;
    if (r <= 0) return variant;
  }
  return 'drone';
}

/** Enemy speed by variant and wave. */
export function arcadeSpeed(
  config: NormalizedArcadeConfig,
  wave: number,
  variant: ArcadeVariant,
  jitter: number,
): number {
  const base = config.baseSpeed + (wave - 1) * config.speedGrowth + jitter * 4;
  return Math.round(base * ARCADE_VARIANT_SPEED[variant] * 100) / 100;
}

/**
 * Spawn interval of a wave: 8% shorter each wave, never below 380 ms
 * (or below the configured interval if that is already shorter).
 */
export function arcadeSpawnInterval(config: NormalizedArcadeConfig, wave: number): number {
  const floor = Math.min(380, config.spawnIntervalMs);
  return Math.max(floor, config.spawnIntervalMs * 0.92 ** (wave - 1));
}

/** Enemy plan for a wave: growing count, speed, variety and a boss. */
export function planArcadeWave(
  source: ArcadeSource,
  wave: number,
  config: NormalizedArcadeConfig,
  seed: number,
): WavePlan {
  const waveNumber = Math.max(1, Math.floor(wave));
  const mixed = (seed ^ Math.imul(waveNumber, 0x9e3779b1)) >>> 0;
  const rng = arcadeMulberry32(mixed);
  const pool = arcadePool(source, config.symbolWaves);
  const kind: ArcadeEnemyKind = config.symbolWaves ? 'symbol' : 'word';
  const count = Math.max(1, config.enemiesPerWave + (waveNumber - 1) * 2);
  const interval = arcadeSpawnInterval(config, waveNumber);
  const span = ARCADE_WIDTH - ARCADE_SPAWN_MARGIN * 2;
  const enemies: PlannedEnemy[] = [];

  for (let i = 0; i < count; i++) {
    // The very first target of the first wave is always a calm drone.
    const variant: ArcadeVariant = waveNumber === 1 && i === 0 ? 'drone' : pickVariant(rng, waveNumber);
    const word = pickArcadeWord(pool, rng, variant);
    const x = ARCADE_SPAWN_MARGIN + rng() * span;
    const speed = arcadeSpeed(config, waveNumber, variant, rng());
    const spawnAtMs = i === 0 ? 0 : i * interval + rng() * interval * 0.25;
    enemies.push({
      word,
      spawnAtMs: Math.round(spawnAtMs),
      x: Math.round(x * 100) / 100,
      speed,
      kind,
      variant,
      segments: [word],
    });
  }

  if (isBossWave(waveNumber, config)) {
    const segmentCount = Math.min(7, 4 + Math.floor(waveNumber / 5));
    const segments: string[] = [];
    for (let s = 0; s < segmentCount; s++) {
      segments.push(pickArcadeWord(pool, rng, 'boss', (w) => !segments.includes(w)));
    }
    const last = enemies[enemies.length - 1]?.spawnAtMs ?? 0;
    enemies.push({
      word: segments[0]!,
      spawnAtMs: Math.round(last + interval * 2),
      x: ARCADE_WIDTH / 2,
      speed: arcadeSpeed(config, waveNumber, 'boss', 0.5),
      kind,
      variant: 'boss',
      segments,
    });
  }
  return { wave: waveNumber, enemies };
}
