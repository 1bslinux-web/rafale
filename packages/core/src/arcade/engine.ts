// engine.ts — Space Defense engine: difficulty presets, waves, enemy variants,
// (drone/scout/zigzag/tank/splitter/boss), lock-on, character progress, knockback,
// wrong-key rules, combo multiplier, flawless bonus, power-ups, EMP, wave summary,
// upgrades between waves, campaign and endless modes, and game over.
import { arcadeMulberry32, arcadeRandomSeed, type ArcadeRng } from './rng';
import {
  ARCADE_SPAWN_MARGIN,
  ARCADE_VARIANT_INTRO,
  arcadePool,
  arcadeSpeed,
  isBossWave,
  pickArcadeWord,
  planArcadeWave,
  type PlannedEnemy,
  type WavePlan,
} from './waves';
import { drawUpgradeOffers } from './upgrades';
import {
  ARCADE_BASE_Y,
  ARCADE_DIFFICULTY,
  ARCADE_KNOCKBACK,
  ARCADE_WIDTH,
  type ArcadeConfig,
  type ArcadeDifficulty,
  type ArcadeEnemy,
  type ArcadeEvent,
  type ArcadeKillSource,
  type ArcadePowerKind,
  type ArcadeSnapshot,
  type ArcadeSource,
  type ArcadeStatus,
  type ArcadeUpgradeId,
  type ArcadeUpgradeOffer,
  type ArcadeVariant,
  type NormalizedArcadeConfig,
  type WaveSummary,
} from './types';

export const EMP_MAX = 100;
export const EMP_GAIN_PER_KILL = 25;
/** Score multiplier for a flawless kill. */
export const PERFECT_BONUS = 1.5;
/** Below this height a kill is a close call and pays more. */
export const CLOSE_CALL_Y = 420;
export const CLOSE_CALL_BONUS = 1.5;
/** With too few targets on screen, the next one is at most this far away (ms), and nearer still
 *  when several are wanted. */
export const THIN_SCREEN_WAIT_MS = 350;
/** What one level of an upgrade adds. */
export const CAPACITOR_GAIN = 10;
export const STRETCH_MS = 3000;
export const BOUNTY_BONUS = 0.5;
/** Consecutive flawless kills needed for a power-up. */
export const POWERUP_STREAK = 4;
/** Slow motion duration (real ms) and world time multiplier. */
export const SLOW_DURATION_MS = 5000;
export const SLOW_FACTOR = 0.45;
/** Zigzag amplitude (world units). */
export const ZIGZAG_AMPLITUDE = 70;
/** Label width estimate: world units per character (20px mono) plus padding. */
export const LABEL_CHAR_W = 12;
export const LABEL_PAD = 28;
/** Minimum horizontal gap between two labels (for freshly spawned enemies). */
export const LABEL_GAP = 18;
/** Freshly spawned zone: enemies within this distance of the top are checked for overlap. */
export const SPAWN_ZONE_Y = 150;

const DIFFICULTIES: readonly ArcadeDifficulty[] = ['easy', 'normal', 'hard'];

function posNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

/** Fills missing or invalid fields with safe defaults (from the difficulty preset). */
export function normalizeArcadeConfig(config: ArcadeConfig = {}): NormalizedArcadeConfig {
  const difficulty: ArcadeDifficulty = DIFFICULTIES.includes(config.difficulty as ArcadeDifficulty)
    ? (config.difficulty as ArcadeDifficulty)
    : 'normal';
  const preset = ARCADE_DIFFICULTY[difficulty];
  return {
    maxWaves: Math.max(1, Math.floor(posNumber(config.maxWaves, 5))),
    enemiesPerWave: Math.max(1, Math.floor(posNumber(config.enemiesPerWave, 8))),
    lives: Math.max(1, Math.floor(posNumber(config.lives, preset.lives))),
    symbolWaves: config.symbolWaves === true,
    seed:
      typeof config.seed === 'number' && Number.isFinite(config.seed)
        ? Math.floor(config.seed) >>> 0
        : arcadeRandomSeed(),
    baseSpeed: posNumber(config.baseSpeed, preset.baseSpeed),
    spawnIntervalMs: posNumber(config.spawnIntervalMs, preset.spawnIntervalMs),
    speedGrowth: posNumber(config.speedGrowth, preset.speedGrowth),
    difficulty,
    mode: config.mode === 'endless' ? 'endless' : 'campaign',
    bossWaves: config.bossWaves !== false,
    powerups: config.powerups !== false,
    upgrades: config.upgrades !== false,
    maxOnScreen: Math.max(1, Math.floor(posNumber(config.maxOnScreen, preset.maxOnScreen))),
  };
}

/** Estimated label width in world units. */
export function arcadeLabelWidth(word: string): number {
  return [...word].length * LABEL_CHAR_W + LABEL_PAD;
}

/** Stars: accuracy ≥ 96% and no damage → 3; accuracy ≥ 88% → 2; otherwise 1. */
export function waveStars(accuracy: number, flawless: boolean): number {
  if (accuracy >= 96 && flawless) return 3;
  if (accuracy >= 88) return 2;
  return 1;
}

export class ArcadeEngine {
  readonly source: ArcadeSource;
  private readonly config: NormalizedArcadeConfig;
  private seed: number;
  private status: ArcadeStatus = 'idle';
  private wave = 1;
  private wavePlan: WavePlan = { wave: 1, enemies: [] };
  private waveRng: ArcadeRng = arcadeMulberry32(1);
  private nextSpawnIndex = 0;
  private enemies: ArcadeEnemy[] = [];
  private nextEnemyId = 1;
  private lockedEnemyId: number | null = null;

  private score = 0;
  private lives: number;
  private maxLives: number;
  private upgradeLevels = new Map<ArcadeUpgradeId, number>();
  private offers: ArcadeUpgradeOffer[] = [];
  private combo = 0;
  private bestCombo = 0;
  private empCharge = 0;
  private slowMs = 0;
  private perfectStreak = 0;
  private powerCycle = 0;

  private elapsedMs = 0;
  private waveElapsedMs = 0;
  private spawnClockMs = 0;
  private correctKeys = 0;
  private wrongKeys = 0;
  private waveCorrectKeys = 0;
  private waveWrongKeys = 0;
  private kills = 0;
  private waveKills = 0;
  private waveBreaches = 0;
  private waveScoreStart = 0;
  private lastSummary: WaveSummary | null = null;
  private events: ArcadeEvent[] = [];

  constructor(source: ArcadeSource, config: ArcadeConfig = {}) {
    this.source = source;
    this.config = normalizeArcadeConfig(config);
    this.lives = this.config.lives;
    this.maxLives = this.config.lives;
    this.seed = this.config.seed;
  }

  get currentConfig(): NormalizedArcadeConfig {
    return { ...this.config };
  }

  get currentStatus(): ArcadeStatus {
    return this.status;
  }

  /** Starts a new game (uses the config seed when none is given). */
  start(seed?: number): void {
    this.seed = seed !== undefined ? seed >>> 0 : this.config.seed;
    this.score = 0;
    this.lives = this.config.lives;
    this.maxLives = this.config.lives;
    this.upgradeLevels.clear();
    this.offers = [];
    this.combo = 0;
    this.bestCombo = 0;
    this.empCharge = 0;
    this.slowMs = 0;
    this.perfectStreak = 0;
    this.powerCycle = 0;
    this.elapsedMs = 0;
    this.correctKeys = 0;
    this.wrongKeys = 0;
    this.kills = 0;
    this.lastSummary = null;
    this.events = [];
    this.enemies = [];
    this.nextEnemyId = 1;
    this.lockedEnemyId = null;
    this.status = 'playing';
    this.beginWave(1);
  }

  /** Restarts with a new seed (UI "Play again"). */
  restart(seed: number = arcadeRandomSeed()): void {
    this.start(seed);
  }

  /** Back to the menu: the game stops and the scene is cleared (score and summary are kept). */
  reset(): void {
    this.status = 'idle';
    this.enemies = [];
    this.lockedEnemyId = null;
    this.slowMs = 0;
    this.offers = [];
    this.events = [];
  }

  private beginWave(wave: number): void {
    this.wave = wave;
    this.wavePlan = planArcadeWave(this.source, wave, this.config, this.seed);
    this.waveRng = arcadeMulberry32((this.seed ^ Math.imul(wave, 0x85ebca6b) ^ 0x2c1b3c6d) >>> 0);
    this.nextSpawnIndex = 0;
    this.waveElapsedMs = 0;
    this.spawnClockMs = 0;
    this.waveCorrectKeys = 0;
    this.waveWrongKeys = 0;
    this.waveKills = 0;
    this.waveBreaches = 0;
    this.waveScoreStart = this.score;
    this.enemies = [];
    this.lockedEnemyId = null;
    this.slowMs = 0;
    const boss = isBossWave(wave, this.config);
    this.events.push({
      type: 'wave-start',
      wave,
      boss,
      intro: boss ? 'boss' : ARCADE_VARIANT_INTRO[wave] ?? null,
    });
  }

  private activeLockedEnemy(): ArcadeEnemy | null {
    if (this.lockedEnemyId === null) return null;
    return this.enemies.find((e) => e.id === this.lockedEnemyId) ?? null;
  }

  private multiplier(): number {
    return Math.min(5, 1 + Math.floor(this.combo / 3));
  }

  private level(id: ArcadeUpgradeId): number {
    return this.upgradeLevels.get(id) ?? 0;
  }

  private perfectNeeded(): number {
    return Math.max(1, POWERUP_STREAK - this.level('lucky'));
  }

  private knockback(enemy: ArcadeEnemy): void {
    enemy.y = Math.max(0, enemy.y - ARCADE_KNOCKBACK[enemy.variant] * (1 + this.level('recoil')));
  }

  private pool(): readonly string[] {
    return arcadePool(this.source, this.config.symbolWaves);
  }

  /** The next letters of the targets on screen (a new word must not clash with them). */
  private activeInitials(): Set<string> {
    const out = new Set<string>();
    for (const e of this.enemies) {
      const next = e.word[e.typed];
      if (next !== undefined) out.add(next);
    }
    return out;
  }

  /** A word whose first letter clashes with no target on screen (falls back to the suggestion). */
  private uniqueWord(preferred: string, variant: ArcadeVariant): string {
    const initials = this.activeInitials();
    if (!initials.has(preferred[0] ?? '')) return preferred;
    const pool = this.pool();
    const candidate = pickArcadeWord(pool, this.waveRng, variant, (w) => !initials.has(w[0] ?? ''), 18);
    return initials.has(candidate[0] ?? '') ? preferred : candidate;
  }

  /** An x position whose label does not overlap fresh spawns (within the world bounds). */
  private spacedX(preferred: number, word: string): number {
    const half = arcadeLabelWidth(word) / 2;
    const lo = Math.max(ARCADE_SPAWN_MARGIN * 0.5, half + 12);
    const hi = Math.min(ARCADE_WIDTH - ARCADE_SPAWN_MARGIN * 0.5, ARCADE_WIDTH - half - 12);
    const clamp = (x: number) => Math.min(hi, Math.max(lo, x));
    const recent = this.enemies.filter((e) => e.y < SPAWN_ZONE_Y);
    const gapAt = (x: number): number => {
      let min = Number.POSITIVE_INFINITY;
      for (const e of recent) {
        const need = half + arcadeLabelWidth(e.word) / 2 + LABEL_GAP;
        min = Math.min(min, Math.abs(x - e.baseX) - need);
      }
      return min;
    };
    let best = clamp(preferred);
    let bestGap = gapAt(best);
    if (bestGap >= 0) return best;
    for (let i = 0; i < 9; i++) {
      const x = clamp(lo + this.waveRng() * (hi - lo));
      const g = gapAt(x);
      if (g > bestGap) {
        best = x;
        bestGap = g;
        if (g >= 0) break;
      }
    }
    return Math.round(best * 100) / 100;
  }

  private spawn(
    plan: Pick<PlannedEnemy, 'word' | 'x' | 'speed' | 'kind' | 'variant' | 'segments'>,
    power: ArcadePowerKind | null = null,
    at?: { x: number; y: number },
  ): ArcadeEnemy {
    const boss = plan.variant === 'boss';
    const word = boss || at !== undefined ? plan.word : this.uniqueWord(plan.word, plan.variant);
    const x = at !== undefined ? at.x : boss ? plan.x : this.spacedX(plan.x, word);
    const enemy: ArcadeEnemy = {
      id: this.nextEnemyId++,
      word,
      typed: 0,
      x,
      y: at?.y ?? 0,
      speed: plan.speed,
      kind: plan.kind,
      variant: plan.variant,
      locked: false,
      baseX: x,
      phase: this.waveRng() * Math.PI * 2,
      segments: boss ? [...plan.segments] : [word],
      segment: 0,
      mistakes: 0,
      power,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private spawnPowerup(): void {
    if (!this.config.powerups) return;
    if (this.enemies.some((e) => e.variant === 'powerup')) return;
    // Shield first when a life is missing; otherwise slow motion and EMP (if not already full).
    let power: ArcadePowerKind;
    if (this.lives < this.maxLives) {
      power = 'shield';
    } else if (this.empCharge >= EMP_MAX) {
      power = 'slow';
    } else {
      power = this.powerCycle % 2 === 0 ? 'slow' : 'emp';
      this.powerCycle++;
    }
    const preferred = pickArcadeWord(this.pool(), this.waveRng, 'powerup');
    const enemy = this.spawn({
      word: preferred,
      x: ARCADE_SPAWN_MARGIN + this.waveRng() * (ARCADE_WIDTH - ARCADE_SPAWN_MARGIN * 2),
      speed: arcadeSpeed(this.config, this.wave, 'powerup', 0.5),
      kind: this.config.symbolWaves ? 'symbol' : 'word',
      variant: 'powerup',
      segments: [preferred],
    }, power);
    this.events.push({ type: 'powerup-spawn', enemyId: enemy.id, power });
  }

  private applyPower(enemy: ArcadeEnemy): void {
    const power = enemy.power ?? 'slow';
    if (power === 'slow') this.slowMs = SLOW_DURATION_MS + this.level('stretch') * STRETCH_MS;
    else if (power === 'shield') this.lives = Math.min(this.maxLives, this.lives + 1);
    else this.empCharge = EMP_MAX;
    this.score += 50;
    this.events.push({ type: 'powerup', enemyId: enemy.id, power, x: enemy.x, y: enemy.y });
  }

  /** Wrong key while locked: no progress, the combo ends (or is halved with steady hands). */
  private wrongKey(char: string, enemy: ArcadeEnemy): void {
    this.wrongKeys++;
    this.waveWrongKeys++;
    this.combo = this.level('steady') > 0 ? Math.floor(this.combo / 2) : 0;
    enemy.mistakes++;
    this.events.push({ type: 'wrong', enemyId: enemy.id, char, stray: false });
  }

  /** Stray key while unlocked: only affects accuracy, keeps the combo. */
  private strayKey(char: string): void {
    this.wrongKeys++;
    this.waveWrongKeys++;
    this.events.push({ type: 'wrong', enemyId: null, char, stray: true });
  }

  private removeEnemy(enemy: ArcadeEnemy): boolean {
    const index = this.enemies.findIndex((e) => e.id === enemy.id);
    if (index === -1) return false;
    this.enemies.splice(index, 1);
    if (this.lockedEnemyId === enemy.id) this.lockedEnemyId = null;
    return true;
  }

  private destroyEnemy(enemy: ArcadeEnemy, source: ArcadeKillSource): void {
    if (!this.removeEnemy(enemy)) return;
    if (enemy.variant === 'powerup') {
      this.applyPower(enemy);
      return;
    }
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.waveKills++;
    this.kills++;
    const perfect = source === 'type' && enemy.mistakes === 0;
    const perLetter = enemy.variant === 'boss' ? 15 : 10;
    let gained =
      source === 'type'
        ? [...enemy.word].length * perLetter * this.multiplier()
        : [...enemy.word].length * 5;
    if (perfect) gained *= PERFECT_BONUS + this.level('bounty') * BOUNTY_BONUS;
    const close = source === 'type' && enemy.y >= CLOSE_CALL_Y;
    if (close) gained *= CLOSE_CALL_BONUS;
    gained = Math.round(gained);
    this.score += gained;
    if (source === 'type') {
      const charge = EMP_GAIN_PER_KILL + this.level('capacitor') * CAPACITOR_GAIN;
      this.empCharge = Math.min(EMP_MAX, this.empCharge + charge);
    }
    this.events.push({
      type: 'kill',
      enemyId: enemy.id,
      word: enemy.word,
      x: enemy.x,
      y: enemy.y,
      scoreGained: gained,
      source,
      combo: this.combo,
      variant: enemy.variant,
      perfect,
      close,
    });

    if (source === 'type' && enemy.variant === 'splitter') this.split(enemy);

    if (perfect) {
      this.relay(enemy);
      this.perfectStreak++;
      if (this.perfectStreak >= this.perfectNeeded()) {
        this.perfectStreak = 0;
        const waveContinues =
          this.nextSpawnIndex < this.wavePlan.enemies.length ||
          this.enemies.some((e) => e.variant !== 'powerup');
        if (waveContinues) this.spawnPowerup();
      }
    } else if (source === 'type') {
      this.perfectStreak = 0;
    }
  }

  /** Relay upgrade: a flawless kill types letters of the nearest target; its last one always stays. */
  private relay(from: ArcadeEnemy): void {
    const level = this.level('relay');
    if (level === 0) return;
    let target: ArcadeEnemy | null = null;
    let best = Number.POSITIVE_INFINITY;
    for (const e of this.enemies) {
      if (e.variant === 'powerup' || e.word.length - e.typed < 2) continue;
      const distance = Math.hypot(e.x - from.x, e.y - from.y);
      if (distance < best) {
        best = distance;
        target = e;
      }
    }
    if (target === null) return;
    const letters = Math.min(level + 1, target.word.length - 1 - target.typed);
    target.typed += letters;
    this.events.push({ type: 'relay', enemyId: target.id, letters, fromX: from.x, fromY: from.y, x: target.x, y: target.y });
  }

  /** A destroyed splitter breaks into two scouts with short words. */
  private split(parent: ArcadeEnemy): void {
    const children: number[] = [];
    for (const dx of [-46, 46]) {
      const initials = this.activeInitials();
      const word = pickArcadeWord(this.pool(), this.waveRng, 'scout', (w) => !initials.has(w[0] ?? ''));
      const half = Math.max(40, arcadeLabelWidth(word) / 2 + 12);
      const x = Math.min(ARCADE_WIDTH - half, Math.max(half, parent.x + dx));
      const child = this.spawn(
        {
          word,
          x,
          speed: Math.round(parent.speed * 1.35 * 100) / 100,
          kind: parent.kind,
          variant: 'scout',
          segments: [word],
        },
        null,
        { x, y: Math.max(0, parent.y - 6) },
      );
      children.push(child.id);
    }
    this.events.push({ type: 'split', enemyId: parent.id, children, x: parent.x, y: parent.y });
  }

  private breachEnemy(enemy: ArcadeEnemy): void {
    if (!this.removeEnemy(enemy)) return;
    if (enemy.variant === 'powerup') return; // an escaped power-up costs no life
    const damage = enemy.variant === 'boss' ? 2 : 1;
    this.lives = Math.max(0, this.lives - damage);
    this.combo = 0;
    this.waveBreaches++;
    this.events.push({
      type: 'breach',
      enemyId: enemy.id,
      word: enemy.word,
      x: enemy.x,
      livesLeft: this.lives,
      variant: enemy.variant,
      damage,
    });
    if (this.lives <= 0) {
      this.status = 'game-over';
      this.events.push({ type: 'game-over', score: this.score, wave: this.wave });
    }
  }

  private completeWave(): void {
    if (this.status !== 'playing') return;
    // Power-ups still on screen disappear quietly when the wave ends.
    this.enemies = [];
    this.lockedEnemyId = null;
    const totalKeys = this.waveCorrectKeys + this.waveWrongKeys;
    const accuracy = totalKeys > 0 ? (this.waveCorrectKeys / totalKeys) * 100 : 100;
    const wpm =
      this.waveElapsedMs > 0
        ? this.waveCorrectKeys / 5 / (this.waveElapsedMs / 60000)
        : 0;
    const flawless = this.waveBreaches === 0;
    const bonus = flawless ? 100 * this.wave : 0;
    this.score += bonus;
    const summary: WaveSummary = {
      wave: this.wave,
      timeMs: this.waveElapsedMs,
      kills: this.waveKills,
      accuracy,
      wpm,
      scoreGained: this.score - this.waveScoreStart,
      score: this.score,
      lives: this.lives,
      flawless,
      bonus,
      stars: waveStars(accuracy, flawless),
    };
    this.lastSummary = summary;
    if (this.config.mode === 'campaign' && this.wave >= this.config.maxWaves) {
      this.status = 'victory';
      this.events.push({ type: 'victory', summary });
    } else {
      this.status = 'wave-clear';
      if (this.config.upgrades) {
        this.offers = drawUpgradeOffers(this.pool(), this.waveRng, {
          levels: this.upgradeLevels,
          damaged: this.lives < this.maxLives,
        });
      }
      this.events.push({ type: 'wave-clear', summary });
    }
  }

  private checkWaveClear(): void {
    if (this.status !== 'playing') return;
    if (this.nextSpawnIndex < this.wavePlan.enemies.length) return;
    if (this.enemies.some((e) => e.variant !== 'powerup')) return;
    this.completeWave();
  }

  /** Takes one of the offered upgrades and starts the next wave. */
  pickUpgrade(index: number): boolean {
    const offer = this.status === 'wave-clear' ? this.offers[index] : undefined;
    if (offer === undefined) return false;
    const level = this.level(offer.id) + 1;
    this.upgradeLevels.set(offer.id, level);
    if (offer.id === 'armor') {
      this.maxLives++;
      this.lives++;
    } else if (offer.id === 'repair') {
      this.lives = this.maxLives;
    }
    this.events.push({ type: 'upgrade', id: offer.id, level });
    return this.advanceWave();
  }

  /** Types on the offered words; another offer's first letter switches to that word. */
  private pressOffer(ch: string): void {
    const active = this.offers.findIndex((o) => o.typed > 0);
    let index = active;
    if (active === -1 || this.offers[active]!.word[this.offers[active]!.typed] !== ch) {
      index = this.offers.findIndex((o, i) => i !== active && o.word[0] === ch);
      if (index === -1) return;
      for (const o of this.offers) o.typed = 0;
    }
    const offer = this.offers[index]!;
    offer.typed++;
    if (offer.typed >= offer.word.length) this.pickUpgrade(index);
  }

  /** Starts the next wave after the wave summary (without an upgrade). */
  advanceWave(): boolean {
    if (this.status !== 'wave-clear') return false;
    this.status = 'playing';
    this.offers = [];
    this.beginWave(this.wave + 1);
    return true;
  }

  /** Targets on screen; a power-up is a gift, not a target. */
  private targetCount(): number {
    let count = 0;
    for (const e of this.enemies) if (e.variant !== 'powerup') count++;
    return count;
  }

  private screenFull(): boolean {
    return this.targetCount() >= this.config.maxOnScreen;
  }

  /** The higher the combo, the more company: one target at ×1, two from ×2, three from ×4. A boss
   *  is enough on its own. */
  private wantedTargets(): number {
    if (this.enemies.some((e) => e.variant === 'boss')) return 0;
    return Math.min(1 + Math.floor(this.multiplier() / 2), this.config.maxOnScreen);
  }

  /** Advances time (ms): spawns and moves enemies and handles breaches. */
  update(dtMs: number): void {
    if (this.status !== 'playing') return;
    if (!Number.isFinite(dtMs) || dtMs <= 0) return;
    this.waveElapsedMs += dtMs;
    this.elapsedMs += dtMs;
    const slowPortion = this.slowMs > 0 ? Math.min(dtMs, this.slowMs) : 0;
    const worldDt = slowPortion * SLOW_FACTOR + (dtMs - slowPortion);
    this.slowMs = Math.max(0, this.slowMs - dtMs);
    // The pace follows the typist: the spawn clock stops while the screen is full and jumps
    // ahead when there is too little to shoot at.
    const next = this.wavePlan.enemies[this.nextSpawnIndex];
    const wanted = this.wantedTargets();
    if (next !== undefined && this.targetCount() < wanted) {
      this.spawnClockMs = Math.max(this.spawnClockMs, next.spawnAtMs - THIN_SCREEN_WAIT_MS / wanted);
    }
    if (!this.screenFull()) this.spawnClockMs += worldDt;

    const spawnedDt = new Map<number, number>();
    while (
      this.nextSpawnIndex < this.wavePlan.enemies.length &&
      !this.screenFull() &&
      this.wavePlan.enemies[this.nextSpawnIndex]!.spawnAtMs <= this.spawnClockMs
    ) {
      const plan = this.wavePlan.enemies[this.nextSpawnIndex]!;
      this.nextSpawnIndex++;
      const created = this.spawn(plan);
      spawnedDt.set(created.id, Math.max(0, this.spawnClockMs - plan.spawnAtMs));
    }

    for (const enemy of this.enemies) {
      const moveMs = spawnedDt.get(enemy.id) ?? worldDt;
      enemy.y += enemy.speed * (moveMs / 1000);
      if (enemy.variant === 'zigzag') {
        const half = Math.max(40, arcadeLabelWidth(enemy.word) / 2 + 12);
        const lo = half;
        const hi = ARCADE_WIDTH - half;
        const x = enemy.baseX + Math.sin(enemy.phase + enemy.y / 45) * ZIGZAG_AMPLITUDE;
        enemy.x = Math.round(Math.min(hi, Math.max(lo, x)) * 100) / 100;
      }
    }

    for (const enemy of [...this.enemies]) {
      if (this.status !== 'playing') break;
      if (enemy.y >= ARCADE_BASE_Y) this.breachEnemy(enemy);
    }
    if (this.status === 'playing') this.checkWaveClear();
  }

  /** Lets go of the locked target; the letters already typed stay typed. */
  releaseLock(): boolean {
    if (this.status === 'wave-clear') {
      const typing = this.offers.some((o) => o.typed > 0);
      for (const o of this.offers) o.typed = 0;
      return typing;
    }
    const locked = this.activeLockedEnemy();
    if (this.status !== 'playing' || locked === null) return false;
    locked.locked = false;
    this.lockedEnemyId = null;
    this.events.push({ type: 'release', enemyId: locked.id });
    return true;
  }

  /** Handles one printable character: lock-on, progress, wrong-key rules, kills, upgrade choice. */
  pressChar(ch: string): void {
    if (ch.length !== 1) return;
    if (this.status === 'wave-clear') {
      this.pressOffer(ch);
      return;
    }
    if (this.status !== 'playing') return;

    const locked = this.activeLockedEnemy();
    if (locked !== null) {
      const expected = locked.word[locked.typed] ?? '';
      if (ch === expected) {
        locked.typed++;
        this.correctKeys++;
        this.waveCorrectKeys++;
        this.knockback(locked);
        this.events.push({ type: 'char', enemyId: locked.id, correct: true, char: ch, x: locked.x, y: locked.y });
        if (locked.typed >= locked.word.length) this.finishWord(locked);
      } else {
        this.wrongKey(ch, locked);
        this.events.push({ type: 'char', enemyId: locked.id, correct: false, char: ch, x: locked.x, y: locked.y });
      }
      this.checkWaveClear();
      return;
    }

    const candidates = this.enemies.filter((e) => e.word[e.typed] === ch);
    if (candidates.length === 0) {
      this.strayKey(ch);
      return;
    }
    // The lowest enemy (closest to the base) wins; leftmost on a tie.
    candidates.sort((a, b) => b.y - a.y || a.x - b.x);
    const target = candidates[0]!;
    this.lockedEnemyId = target.id;
    target.locked = true;
    target.typed++;
    this.correctKeys++;
    this.waveCorrectKeys++;
    this.knockback(target);
    this.events.push({ type: 'lock', enemyId: target.id, char: ch, x: target.x, y: target.y });
    if (target.typed >= target.word.length) this.finishWord(target);
    this.checkWaveClear();
  }

  /** Word completed: the boss moves to its next segment, anything else is destroyed. */
  private finishWord(enemy: ArcadeEnemy): void {
    if (enemy.variant === 'boss' && enemy.segment < enemy.segments.length - 1) {
      const gained = [...enemy.word].length * 15 * this.multiplier();
      this.score += gained;
      this.empCharge = Math.min(EMP_MAX, this.empCharge + Math.round(EMP_GAIN_PER_KILL / 2));
      enemy.segment++;
      enemy.word = enemy.segments[enemy.segment]!;
      enemy.typed = 0;
      this.events.push({
        type: 'segment',
        enemyId: enemy.id,
        x: enemy.x,
        y: enemy.y,
        scoreGained: gained,
        remaining: enemy.segments.length - enemy.segment,
      });
      return;
    }
    this.destroyEnemy(enemy, 'type');
  }

  /** EMP shockwave: when charged, destroys every visible enemy (one segment of damage to a boss). */
  triggerEmp(): boolean {
    if (this.status !== 'playing') return false;
    if (this.empCharge < EMP_MAX) return false;
    const victims = this.enemies.filter((e) => e.variant !== 'powerup');
    if (victims.length === 0) return false;
    this.empCharge = 0;
    this.events.push({ type: 'emp' });
    for (const enemy of victims) {
      if (enemy.variant === 'boss' && enemy.segment < enemy.segments.length - 1) {
        // A boss survives the blast: its current shield layer drops and it is pushed back.
        enemy.segment++;
        enemy.word = enemy.segments[enemy.segment]!;
        enemy.typed = 0;
        enemy.y = Math.max(0, enemy.y - 40);
        this.events.push({
          type: 'segment',
          enemyId: enemy.id,
          x: enemy.x,
          y: enemy.y,
          scoreGained: 0,
          remaining: enemy.segments.length - enemy.segment,
        });
        continue;
      }
      this.destroyEnemy(enemy, 'emp');
    }
    this.checkWaveClear();
    return true;
  }

  drainEvents(): ArcadeEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  snapshot(): ArcadeSnapshot {
    const locked = this.activeLockedEnemy();
    const expectedChar =
      locked !== null ? (locked.word[locked.typed] ?? null) : null;
    const totalKeys = this.correctKeys + this.wrongKeys;
    return {
      status: this.status,
      wave: this.wave,
      maxWaves: this.config.maxWaves,
      score: this.score,
      lives: this.lives,
      maxLives: this.maxLives,
      combo: this.combo,
      bestCombo: this.bestCombo,
      multiplier: this.multiplier(),
      empCharge: this.empCharge,
      empMax: EMP_MAX,
      slowMs: this.slowMs,
      perfectStreak: this.perfectStreak,
      perfectNeeded: this.perfectNeeded(),
      offers: this.offers.map((o) => ({ ...o })),
      upgrades: [...this.upgradeLevels].map(([id, level]) => ({ id, level })),
      elapsedMs: this.elapsedMs,
      waveElapsedMs: this.waveElapsedMs,
      accuracy: totalKeys > 0 ? (this.correctKeys / totalKeys) * 100 : 100,
      wpm:
        this.elapsedMs > 0
          ? this.correctKeys / 5 / (this.elapsedMs / 60000)
          : 0,
      correctKeys: this.correctKeys,
      wrongKeys: this.wrongKeys,
      kills: this.kills,
      enemies: this.enemies.map((e) => ({ ...e, segments: [...e.segments] })),
      lockedEnemyId: this.lockedEnemyId,
      expectedChar,
      lastSummary: this.lastSummary !== null ? { ...this.lastSummary } : null,
      config: { ...this.config },
    };
  }
}
