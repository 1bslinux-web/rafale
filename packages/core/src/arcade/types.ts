/** Space Defense — pure core types. */

export const ARCADE_WIDTH = 1000;
export const ARCADE_HEIGHT = 560;
export const ARCADE_BASE_Y = 520;

/** Default narrow token pool for symbol and code waves. */
export const ARCADE_SYMBOL_TOKENS: readonly string[] = [
  '[]', '{}', '()', '=>', '!=', '===', '&&', '||', '::', '<>', '+=', '->',
  '#', '$', '@', '%', '^', '&', '*', '-', '+', '=', '/', '\\', '?', '!', '~', '_', '|',
];

export type ArcadeStatus = 'idle' | 'playing' | 'wave-clear' | 'game-over' | 'victory';
export type ArcadeEnemyKind = 'word' | 'symbol';
export type ArcadeKillSource = 'type' | 'emp';

/**
 * Upgrades picked between waves:
 * - armor: one more shield
 * - repair: restores every lost shield
 * - recoil: hits push targets further back
 * - capacitor: the EMP charges faster
 * - relay: a flawless kill also types letters of the nearest target
 * - steady: a wrong key halves the combo instead of ending it
 * - stretch: longer slow motion
 * - lucky: power-ups need one flawless kill less
 * - bounty: flawless kills pay more
 */
export type ArcadeUpgradeId =
  | 'armor'
  | 'repair'
  | 'recoil'
  | 'capacitor'
  | 'relay'
  | 'steady'
  | 'stretch'
  | 'lucky'
  | 'bounty';

export interface ArcadeUpgradeOffer {
  id: ArcadeUpgradeId;
  /** Typing this word takes the upgrade. */
  word: string;
  typed: number;
  /** The level the upgrade would reach. */
  level: number;
}

/**
 * Enemy variants:
 * - drone: basic target
 * - scout: fast, short word
 * - zigzag: sways sideways
 * - tank: slow, long word, barely pushed back by hits
 * - splitter: breaks into two scouts when typed out
 * - boss: several words; each word is a shield layer (segment)
 * - powerup: grants a power-up when typed; costs no life if it reaches the base
 */
export type ArcadeVariant = 'drone' | 'scout' | 'zigzag' | 'tank' | 'splitter' | 'boss' | 'powerup';
export type ArcadePowerKind = 'slow' | 'shield' | 'emp';
export type ArcadeDifficulty = 'easy' | 'normal' | 'hard';
export type ArcadeGameMode = 'campaign' | 'endless';

export interface ArcadeDifficultyPreset {
  /** Base enemy speed (world units per second). */
  baseSpeed: number;
  /** Spawn interval of the first wave (ms). */
  spawnIntervalMs: number;
  lives: number;
  /** Base speed increase per wave. */
  speedGrowth: number;
  /** No new target arrives while this many are on screen, so slower typists are not buried. */
  maxOnScreen: number;
}

/**
 * Difficulty presets. Normal: a wave-1 drone reaches the base in ≈ 11–12 s (520 / 44–48).
 * Easy: ≈ 16–17 s and 5 lives; Hard: ≈ 8–8.7 s.
 */
export const ARCADE_DIFFICULTY: Readonly<Record<ArcadeDifficulty, ArcadeDifficultyPreset>> = {
  easy: { baseSpeed: 30, spawnIntervalMs: 2300, lives: 5, speedGrowth: 3, maxOnScreen: 4 },
  normal: { baseSpeed: 44, spawnIntervalMs: 1700, lives: 3, speedGrowth: 4, maxOnScreen: 6 },
  hard: { baseSpeed: 60, spawnIntervalMs: 1200, lives: 3, speedGrowth: 5, maxOnScreen: 9 },
};

/** Speed multiplier per variant (relative to the base speed). */
export const ARCADE_VARIANT_SPEED: Readonly<Record<ArcadeVariant, number>> = {
  drone: 1,
  scout: 1.4,
  zigzag: 0.9,
  tank: 0.62,
  splitter: 0.85,
  boss: 0.32,
  powerup: 0.7,
};

/** How far an enemy is pushed back by a correct character (world units). */
export const ARCADE_KNOCKBACK: Readonly<Record<ArcadeVariant, number>> = {
  drone: 3,
  scout: 2,
  zigzag: 3,
  tank: 1.5,
  splitter: 2.5,
  boss: 1,
  powerup: 0,
};

export interface ArcadeSource {
  words: readonly string[];
  symbols?: readonly string[];
}

export interface ArcadeConfig {
  maxWaves?: number;
  enemiesPerWave?: number;
  lives?: number;
  symbolWaves?: boolean;
  seed?: number;
  /** Base enemy speed (world px per second); defaults to the difficulty preset. */
  baseSpeed?: number;
  /** Spawn interval of the first wave (ms); defaults to the difficulty preset. */
  spawnIntervalMs?: number;
  /** Base speed increase per wave; defaults to the difficulty preset. */
  speedGrowth?: number;
  difficulty?: ArcadeDifficulty;
  /** campaign: maxWaves waves, a boss in the last one, then victory; endless: no end, a boss every 5th wave. */
  mode?: ArcadeGameMode;
  /** Boss waves (on by default). */
  bossWaves?: boolean;
  /** Power-ups earned by flawless streaks (on by default). */
  powerups?: boolean;
  /** Upgrades offered between waves (on by default). */
  upgrades?: boolean;
  /** Targets on screen at once; defaults to the difficulty preset. */
  maxOnScreen?: number;
}

export interface NormalizedArcadeConfig {
  maxWaves: number;
  enemiesPerWave: number;
  lives: number;
  symbolWaves: boolean;
  seed: number;
  baseSpeed: number;
  spawnIntervalMs: number;
  speedGrowth: number;
  difficulty: ArcadeDifficulty;
  mode: ArcadeGameMode;
  bossWaves: boolean;
  powerups: boolean;
  upgrades: boolean;
  maxOnScreen: number;
}

export interface ArcadeEnemy {
  id: number;
  /** The word to type now (the current segment for a boss). */
  word: string;
  typed: number;
  x: number;
  y: number;
  speed: number;
  kind: ArcadeEnemyKind;
  variant: ArcadeVariant;
  locked: boolean;
  /** Zigzag centre and phase. */
  baseX: number;
  phase: number;
  /** Boss segments (a single entry for other variants). */
  segments: string[];
  segment: number;
  /** Wrong keys pressed while locked on (for the flawless bonus). */
  mistakes: number;
  /** Power-up variant only. */
  power: ArcadePowerKind | null;
}

export interface WaveSummary {
  wave: number;
  timeMs: number;
  kills: number;
  accuracy: number;
  wpm: number;
  scoreGained: number;
  score: number;
  lives: number;
  /** True when nothing breached the base during the wave. */
  flawless: boolean;
  /** No-damage wave bonus (already added to the score). */
  bonus: number;
  /** 1–3 stars (accuracy and no damage). */
  stars: number;
}

export type ArcadeEvent =
  | { type: 'wave-start'; wave: number; boss: boolean; intro: ArcadeVariant | null }
  | { type: 'lock'; enemyId: number; char: string; x: number; y: number }
  | { type: 'char'; enemyId: number; correct: boolean; char: string; x: number; y: number }
  | { type: 'wrong'; enemyId: number | null; char: string; stray: boolean }
  | { type: 'release'; enemyId: number }
  | {
      type: 'kill';
      enemyId: number;
      word: string;
      x: number;
      y: number;
      scoreGained: number;
      source: ArcadeKillSource;
      combo: number;
      variant: ArcadeVariant;
      perfect: boolean;
      /** Destroyed just above the base. */
      close: boolean;
    }
  | { type: 'relay'; enemyId: number; letters: number; fromX: number; fromY: number; x: number; y: number }
  | { type: 'upgrade'; id: ArcadeUpgradeId; level: number }
  | { type: 'segment'; enemyId: number; x: number; y: number; scoreGained: number; remaining: number }
  | { type: 'split'; enemyId: number; children: number[]; x: number; y: number }
  | { type: 'powerup-spawn'; enemyId: number; power: ArcadePowerKind }
  | { type: 'powerup'; enemyId: number; power: ArcadePowerKind; x: number; y: number }
  | { type: 'breach'; enemyId: number; word: string; x: number; livesLeft: number; variant: ArcadeVariant; damage: number }
  | { type: 'emp' }
  | { type: 'wave-clear'; summary: WaveSummary }
  | { type: 'victory'; summary: WaveSummary }
  | { type: 'game-over'; score: number; wave: number };

export interface ArcadeSnapshot {
  status: ArcadeStatus;
  wave: number;
  maxWaves: number;
  score: number;
  lives: number;
  maxLives: number;
  combo: number;
  bestCombo: number;
  multiplier: number;
  empCharge: number;
  empMax: number;
  /** Remaining slow motion time (ms). */
  slowMs: number;
  /** Consecutive flawless kills towards the next power-up, and how many it takes. */
  perfectStreak: number;
  perfectNeeded: number;
  /** Upgrades on offer (between waves only) and the ones already taken. */
  offers: ArcadeUpgradeOffer[];
  upgrades: { id: ArcadeUpgradeId; level: number }[];
  elapsedMs: number;
  waveElapsedMs: number;
  accuracy: number;
  wpm: number;
  correctKeys: number;
  wrongKeys: number;
  kills: number;
  enemies: ArcadeEnemy[];
  lockedEnemyId: number | null;
  expectedChar: string | null;
  lastSummary: WaveSummary | null;
  config: NormalizedArcadeConfig;
}
