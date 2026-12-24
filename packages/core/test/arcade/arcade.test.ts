import { describe, expect, it } from 'vitest';
import {
  ArcadeEngine,
  ARCADE_BASE_Y,
  ARCADE_DIFFICULTY,
  ARCADE_VARIANT_SPEED,
  ARCADE_WIDTH,
  arcadeLabelWidth,
  isBossWave,
  normalizeArcadeConfig,
  planArcadeWave,
  POWERUP_STREAK,
  SLOW_FACTOR,
  variantLengthOk,
  waveStars,
  type ArcadeSource,
} from '../../src/index';

const source: ArcadeSource = {
  words: ['alpha', 'bravo', 'charl', 'delta', 'echo', 'foxtr'],
  symbols: ['=>', '[]', '!=', '{}', '&&', '#'],
};

// Core loop tests: bosses, power-ups and the crowd limit off (they have their own tests).
const base = {
  seed: 42,
  enemiesPerWave: 2,
  maxWaves: 2,
  spawnIntervalMs: 100,
  baseSpeed: 10,
  lives: 3,
  bossWaves: false,
  powerups: false,
  maxOnScreen: 99,
};

/** Score of a flawless (perfect) kill: letters × 10 × multiplier × 1.5. */
const perfectScore = (word: string, mult = 1) => Math.round(word.length * 10 * mult * 1.5);

function typeWord(engine: ArcadeEngine, word: string) {
  for (const ch of word) engine.pressChar(ch);
}

function spawnAll(engine: ArcadeEngine, ms = 150) {
  engine.update(ms);
}

describe('arcade wave planning', () => {
  it('normalizes config safely', () => {
    const cfg = normalizeArcadeConfig({ maxWaves: 0, enemiesPerWave: -3, lives: 0, baseSpeed: -1, seed: 7 });
    expect(cfg).toEqual({
      maxWaves: 5,
      enemiesPerWave: 8,
      lives: 3,
      symbolWaves: false,
      seed: 7,
      baseSpeed: 44,
      spawnIntervalMs: 1700,
      speedGrowth: 4,
      difficulty: 'normal',
      mode: 'campaign',
      bossWaves: true,
      powerups: true,
      upgrades: true,
      maxOnScreen: 6,
    });
    // An invalid difficulty or mode falls back to a safe default.
    const odd = normalizeArcadeConfig({ difficulty: 'insane' as never, mode: 'forever' as never, seed: 1 });
    expect(odd.difficulty).toBe('normal');
    expect(odd.mode).toBe('campaign');
  });

  it('plans deterministic waves and grows each wave', () => {
    const cfg = normalizeArcadeConfig(base);
    const a = planArcadeWave(source, 1, cfg, 42);
    const b = planArcadeWave(source, 1, cfg, 42);
    expect(a).toEqual(b);
    expect(a.enemies).toHaveLength(2);
    expect(a.enemies.map((e) => e.kind)).toEqual(['word', 'word']);
    const c = planArcadeWave(source, 2, cfg, 42);
    expect(c.enemies).toHaveLength(4);
    // Speed = (base + (wave-1)·increase + jitter·4) × variant multiplier → the same variant speeds up with waves.
    for (const e of a.enemies) {
      const base1 = e.speed / ARCADE_VARIANT_SPEED[e.variant];
      expect(base1).toBeGreaterThanOrEqual(cfg.baseSpeed - 0.05);
      expect(base1).toBeLessThanOrEqual(cfg.baseSpeed + 4 + 0.05);
    }
    for (const e of c.enemies) {
      const base2 = e.speed / ARCADE_VARIANT_SPEED[e.variant];
      expect(base2).toBeGreaterThanOrEqual(cfg.baseSpeed + cfg.speedGrowth - 0.05);
    }
    expect(planArcadeWave(source, 1, cfg, 43)).not.toEqual(a);
    for (const e of a.enemies) {
      expect(e.x).toBeGreaterThanOrEqual(80);
      expect(e.x).toBeLessThanOrEqual(920);
      expect(source.words).toContain(e.word);
      expect(e.segments).toEqual([e.word]);
    }
    // The very first target of the first wave is always a drone.
    expect(a.enemies[0]!.variant).toBe('drone');
  });

  it('uses symbol tokens for symbol waves', () => {
    const cfg = normalizeArcadeConfig({ ...base, symbolWaves: true });
    const plan = planArcadeWave(source, 1, cfg, 5);
    expect(plan.enemies.every((e) => e.kind === 'symbol')).toBe(true);
    expect(plan.enemies.every((e) => source.symbols!.includes(e.word))).toBe(true);
  });

  it('falls back to built-in words/symbols when the source pools are empty', () => {
    const empty: ArcadeSource = { words: [] };
    const words = planArcadeWave(empty, 1, normalizeArcadeConfig(base), 1);
    expect(words.enemies).toHaveLength(2);
    expect(words.enemies.every((e) => e.word.length > 0)).toBe(true);
    const symbols = planArcadeWave(empty, 1, normalizeArcadeConfig({ ...base, symbolWaves: true }), 1);
    expect(symbols.enemies.every((e) => e.word.length > 0)).toBe(true);
  });
});

describe('ArcadeEngine — core loop', () => {
  it('starts idle, spawns enemies over time and moves them toward the base', () => {
    const engine = new ArcadeEngine(source, base);
    expect(engine.currentStatus).toBe('idle');
    engine.update(1000);
    expect(engine.snapshot().enemies).toHaveLength(0);

    engine.start();
    expect(engine.currentStatus).toBe('playing');
    engine.update(30);
    const first = engine.snapshot().enemies;
    expect(first).toHaveLength(1);
    expect(first[0]!.y).toBeGreaterThan(0);
    const y1 = first[0]!.y;
    engine.update(500);
    const after = engine.snapshot().enemies;
    expect(after).toHaveLength(2);
    expect(after.find((e) => e.id === first[0]!.id)!.y).toBeGreaterThan(y1);
  });

  it('locks on first matching letter, advances, kills and awards score/combo/EMP', () => {
    const engine = new ArcadeEngine(source, base);
    engine.start();
    engine.update(30);
    const enemy = engine.snapshot().enemies[0]!;
    engine.drainEvents();
    engine.pressChar(enemy.word[0]!);
    let snap = engine.snapshot();
    expect(snap.lockedEnemyId).toBe(enemy.id);
    expect(snap.enemies[0]!.typed).toBe(1);
    expect(snap.expectedChar).toBe(enemy.word[1]);
    const lockEvents = engine.drainEvents();
    expect(lockEvents.some((e) => e.type === 'lock')).toBe(true);

    typeWord(engine, enemy.word.slice(1));
    snap = engine.snapshot();
    expect(snap.enemies.find((e) => e.id === enemy.id)).toBeUndefined();
    expect(snap.kills).toBe(1);
    expect(snap.combo).toBe(1);
    expect(snap.multiplier).toBe(1);
    expect(snap.score).toBe(perfectScore(enemy.word));
    expect(snap.empCharge).toBe(25);
    expect(snap.accuracy).toBe(100);
    expect(snap.correctKeys).toBe(enemy.word.length);
    const events = engine.drainEvents();
    const kill = events.find((e) => e.type === 'kill');
    expect(kill).toMatchObject({
      type: 'kill', word: enemy.word, source: 'type', scoreGained: perfectScore(enemy.word), perfect: true,
    });
  });

  it('prefers the enemy closest to the base when several share the same first letter', () => {
    const sameLetter: ArcadeSource = { words: ['aa', 'ab', 'ac'] };
    const engine = new ArcadeEngine(sameLetter, { ...base, enemiesPerWave: 2, spawnIntervalMs: 100 });
    engine.start();
    engine.update(130); // both enemies spawn; the first one is lower
    const snap = engine.snapshot();
    expect(snap.enemies).toHaveLength(2);
    const lower = [...snap.enemies].sort((a, b) => b.y - a.y)[0]!;
    engine.pressChar('a');
    expect(engine.snapshot().lockedEnemyId).toBe(lower.id);
  });

  it('applies wrong-key penalty: no progress, combo reset, accuracy drops', () => {
    const engine = new ArcadeEngine(source, base);
    engine.start();
    engine.update(30);
    const enemy = engine.snapshot().enemies[0]!;
    engine.pressChar(enemy.word[0]!);
    const wrong = enemy.word[1] === '?' ? '!' : '?';
    engine.drainEvents();
    engine.pressChar(wrong);
    let snap = engine.snapshot();
    expect(snap.wrongKeys).toBe(1);
    expect(snap.combo).toBe(0);
    expect(snap.enemies.find((e) => e.id === enemy.id)!.typed).toBe(1);
    expect(snap.accuracy).toBeCloseTo(50, 5);
    expect(engine.drainEvents().some((e) => e.type === 'wrong')).toBe(true);

    // Once completed the combo is 1
    typeWord(engine, enemy.word.slice(1));
    snap = engine.snapshot();
    expect(snap.combo).toBe(1);
    expect(snap.kills).toBe(1);
    expect(snap.empCharge).toBe(25);
  });

  it('counts an unmatched first letter as a stray wrong key that keeps the combo', () => {
    const engine = new ArcadeEngine(source, base);
    engine.start();
    engine.update(30);
    const enemy = engine.snapshot().enemies[0]!;
    const unmatched = enemy.word[0] === 'z' ? 'x' : 'z';
    engine.drainEvents();
    engine.pressChar(unmatched);
    const snap = engine.snapshot();
    expect(snap.wrongKeys).toBe(1);
    expect(snap.lockedEnemyId).toBeNull();
    expect(snap.accuracy).toBe(0);
    expect(engine.drainEvents()).toContainEqual({ type: 'wrong', enemyId: null, char: unmatched, stray: true });
  });

  it('stray keys do not reset the combo; wrong keys on a locked target do', () => {
    const many: ArcadeSource = { words: ['alpha', 'bravo', 'charl', 'delta'] };
    const engine = new ArcadeEngine(many, { ...base, enemiesPerWave: 4, spawnIntervalMs: 20, maxWaves: 1 });
    engine.start();
    engine.update(100);
    const words = engine.snapshot().enemies.map((e) => e.word);
    typeWord(engine, words[0]!);
    expect(engine.snapshot().combo).toBe(1);
    engine.pressChar('z'); // no target starts with z → stray key
    expect(engine.snapshot().combo).toBe(1);
    engine.pressChar(words[1]![0]!);
    engine.pressChar('z'); // wrong key while locked
    expect(engine.snapshot().combo).toBe(0);
  });

  it('increases combo multiplier every 3 kills and accumulates EMP charge', () => {
    const many: ArcadeSource = { words: ['alpha', 'bravo', 'charl', 'delta', 'echo', 'foxtr'] };
    const engine = new ArcadeEngine(many, {
      ...base,
      enemiesPerWave: 6,
      spawnIntervalMs: 50,
      maxWaves: 1,
    });
    engine.start();
    spawnAll(engine, 400);
    const words = engine.snapshot().enemies.map((e) => e.word);
    for (let i = 0; i < 3; i++) typeWord(engine, words[i]!);
    expect(engine.snapshot().combo).toBe(3);
    expect(engine.snapshot().multiplier).toBe(2);
    expect(engine.snapshot().empCharge).toBe(75);
    // The 4th kill scores with multiplier 2
    const beforeScore = engine.snapshot().score;
    typeWord(engine, words[3]!);
    expect(engine.snapshot().score).toBe(beforeScore + perfectScore(words[3]!, 2));
    expect(engine.snapshot().bestCombo).toBe(4);
    expect(engine.snapshot().empCharge).toBe(100);
  });

  it('loses a life when an enemy reaches the base line and ends at 0 lives', () => {
    const engine = new ArcadeEngine(source, {
      ...base,
      enemiesPerWave: 3,
      spawnIntervalMs: 10,
      baseSpeed: 1000,
      lives: 2,
    });
    engine.start();
    engine.drainEvents();
    engine.update(600); // 600 px > 520 base line
    const snap = engine.snapshot();
    expect(snap.status).toBe('game-over');
    expect(snap.lives).toBe(0);
    const events = engine.drainEvents();
    expect(events.some((e) => e.type === 'breach')).toBe(true);
    expect(events.some((e) => e.type === 'game-over')).toBe(true);
  });

  it('EMP triggers only when full, destroys all visible enemies and resets charge', () => {
    const many: ArcadeSource = { words: ['alpha', 'bravo', 'charl', 'delta', 'echo'] };
    const engine = new ArcadeEngine(many, {
      ...base,
      enemiesPerWave: 5,
      spawnIntervalMs: 20,
      maxWaves: 1,
      baseSpeed: 1,
    });
    engine.start();
    spawnAll(engine, 120);
    expect(engine.snapshot().enemies).toHaveLength(5);
    expect(engine.triggerEmp()).toBe(false);

    const words = engine.snapshot().enemies.map((e) => e.word);
    for (let i = 0; i < 4; i++) typeWord(engine, words[i]!);
    let snap = engine.snapshot();
    expect(snap.empCharge).toBe(100);
    expect(snap.enemies).toHaveLength(1);
    const remaining = snap.enemies[0]!;
    engine.drainEvents();

    expect(engine.triggerEmp()).toBe(true);
    snap = engine.snapshot();
    expect(snap.enemies).toHaveLength(0);
    expect(snap.empCharge).toBe(0);
    expect(snap.status).toBe('victory'); // the only wave is over
    const events = engine.drainEvents();
    expect(events.some((e) => e.type === 'emp')).toBe(true);
    const empKill = events.find((e) => e.type === 'kill');
    expect(empKill).toMatchObject({ source: 'emp', word: remaining.word, scoreGained: remaining.word.length * 5 });
    expect(events.some((e) => e.type === 'victory')).toBe(true);
  });
});

describe('ArcadeEngine — waves, summary and victory', () => {
  function clearWave(engine: ArcadeEngine, ms = 150) {
    engine.update(ms);
    const words = engine.snapshot().enemies.map((e) => e.word);
    for (const w of words) typeWord(engine, w);
  }

  it('completes a wave with a summary, advances to the next wave and ends in victory', () => {
    const engine = new ArcadeEngine(source, base);
    engine.start();
    engine.drainEvents();
    clearWave(engine);
    let snap = engine.snapshot();
    expect(snap.status).toBe('wave-clear');
    expect(snap.lastSummary).toMatchObject({
      wave: 1, kills: 2, accuracy: 100, lives: 3, flawless: true, bonus: 100, stars: 3,
    });
    expect(snap.lastSummary!.wpm).toBeGreaterThan(0);
    expect(snap.lastSummary!.scoreGained).toBeGreaterThan(0);
    const events = engine.drainEvents();
    expect(events.some((e) => e.type === 'wave-clear')).toBe(true);

    expect(engine.advanceWave()).toBe(true);
    snap = engine.snapshot();
    expect(snap.status).toBe('playing');
    expect(snap.wave).toBe(2);
    expect(snap.enemies).toHaveLength(0);
    expect(snap.lastSummary!.wave).toBe(1);

    clearWave(engine, 400); // wave 2: 4 enemies, interval 8% shorter (last spawn < 300 ms)
    snap = engine.snapshot();
    expect(snap.status).toBe('victory');
    expect(snap.lastSummary).toMatchObject({ wave: 2, kills: 4 });
    expect(engine.advanceWave()).toBe(false);
    expect(engine.drainEvents().some((e) => e.type === 'victory')).toBe(true);

    // restart begins cleanly with a new seed
    engine.restart(99);
    snap = engine.snapshot();
    expect(snap.status).toBe('playing');
    expect(snap.wave).toBe(1);
    expect(snap.score).toBe(0);
    expect(snap.lives).toBe(3);
    expect(snap.kills).toBe(0);
  });

  it('start with seed is deterministic and base line constant is 520', () => {
    expect(ARCADE_BASE_Y).toBe(520);
    const a = new ArcadeEngine(source, base);
    const b = new ArcadeEngine(source, base);
    a.start(7);
    b.start(7);
    a.update(150);
    b.update(150);
    expect(a.snapshot().enemies).toEqual(b.snapshot().enemies);
  });
});

// ---------------------------------------------------------------------------
// Difficulty, enemy variants, rules, power-ups, boss and endless mode
// ---------------------------------------------------------------------------

const richWords = [
  'ant', 'bee', 'cat', 'dog', 'eel', 'fox', 'gnu', 'hen', 'ibis', 'jay', 'kiwi', 'lark',
  'mole', 'newt', 'owl', 'puma', 'quail', 'robin', 'seal', 'toad', 'urial', 'vole', 'wasp', 'yak', 'zebu',
  'antelope', 'buffalo', 'chipmunk', 'dolphin', 'elephant', 'flamingo', 'giraffe', 'hedgehog',
  'iguana', 'jaguar', 'kangaroo', 'leopard', 'mongoose', 'narwhal', 'octopus', 'penguin',
];
const rich: ArcadeSource = { words: richWords };

/** Types out the given enemy without locking mistakes. */
function typeEnemy(engine: ArcadeEngine, id: number) {
  const e = engine.snapshot().enemies.find((x) => x.id === id)!;
  for (const ch of e.word.slice(e.typed)) engine.pressChar(ch);
}

describe('Arcade — difficulty presets', () => {
  it('normal: a wave-1 drone reaches the base in ≈10–13 s; easy is slower with 5 lives; hard is faster', () => {
    for (const [difficulty, lo, hi] of [
      ['easy', 15, 18.5],
      ['normal', 10, 12.5],
      ['hard', 7.5, 9.5],
    ] as const) {
      const cfg = normalizeArcadeConfig({ difficulty, seed: 3 });
      const plan = planArcadeWave(rich, 1, cfg, 3);
      for (const e of plan.enemies.filter((x) => x.variant === 'drone')) {
        const seconds = ARCADE_BASE_Y / e.speed;
        expect(seconds, `${difficulty} ${e.speed}`).toBeGreaterThanOrEqual(lo);
        expect(seconds, `${difficulty} ${e.speed}`).toBeLessThanOrEqual(hi);
      }
      expect(cfg.lives).toBe(ARCADE_DIFFICULTY[difficulty].lives);
    }
    expect(normalizeArcadeConfig({ difficulty: 'easy', seed: 1 }).lives).toBe(5);
    expect(normalizeArcadeConfig({ difficulty: 'easy', lives: 2, seed: 1 }).lives).toBe(2);
  });

  it('spawns speed up with waves and variants come in gradually', () => {
    const cfg = normalizeArcadeConfig({ seed: 9, enemiesPerWave: 40, bossWaves: false });
    const w1 = planArcadeWave(rich, 1, cfg, 9);
    const w4 = planArcadeWave(rich, 4, cfg, 9);
    expect(new Set(w1.enemies.map((e) => e.variant))).toEqual(new Set(['drone', 'scout']));
    const v4 = new Set(w4.enemies.map((e) => e.variant));
    for (const v of ['drone', 'scout', 'zigzag', 'tank', 'splitter']) expect(v4.has(v as never), v).toBe(true);
    const gap = (p: typeof w1) => p.enemies[2]!.spawnAtMs - p.enemies[1]!.spawnAtMs;
    expect(gap(w4)).toBeLessThan(gap(w1) + 1);
    // Word length suits the variant (the pool is rich enough).
    for (const e of w4.enemies) expect(variantLengthOk(e.variant, e.word), `${e.variant}:${e.word}`).toBe(true);
  });
});

describe('Arcade — on-screen target rules', () => {
  it('never shows two targets starting with the same letter (as far as the pool allows)', () => {
    const engine = new ArcadeEngine(rich, { seed: 5, enemiesPerWave: 14, spawnIntervalMs: 30, baseSpeed: 1, powerups: false, maxOnScreen: 99 });
    engine.start();
    engine.update(600);
    const initials = engine.snapshot().enemies.map((e) => e.word[0]);
    expect(initials.length).toBeGreaterThanOrEqual(10);
    expect(new Set(initials).size).toBe(initials.length);
  });

  it('keeps a minimum horizontal gap between freshly spawned labels', () => {
    const engine = new ArcadeEngine(rich, { seed: 11, enemiesPerWave: 5, spawnIntervalMs: 20, baseSpeed: 1, powerups: false });
    engine.start();
    engine.update(200);
    const es = engine.snapshot().enemies;
    expect(es).toHaveLength(5);
    for (let i = 0; i < es.length; i++) {
      for (let j = i + 1; j < es.length; j++) {
        const need = (arcadeLabelWidth(es[i]!.word) + arcadeLabelWidth(es[j]!.word)) / 2;
        expect(Math.abs(es[i]!.x - es[j]!.x), `${es[i]!.word}/${es[j]!.word}`).toBeGreaterThanOrEqual(need);
      }
      expect(es[i]!.x).toBeGreaterThan(0);
      expect(es[i]!.x).toBeLessThan(ARCADE_WIDTH);
    }
  });

  it('a correct character pushes the target back slightly (a tank less)', () => {
    const engine = new ArcadeEngine({ words: ['alpha'] }, { ...base, enemiesPerWave: 1, maxWaves: 1 });
    engine.start();
    engine.update(2000);
    const before = engine.snapshot().enemies[0]!.y;
    engine.pressChar('a');
    engine.pressChar('l');
    expect(engine.snapshot().enemies[0]!.y).toBeCloseTo(before - 6, 5);
  });
});

describe('Arcade — enemy variants', () => {
  it('a zigzag sways sideways and stays within the world bounds', () => {
    const engine = new ArcadeEngine(rich, { seed: 2, enemiesPerWave: 1, maxWaves: 1, baseSpeed: 40, powerups: false, bossWaves: false });
    engine.start();
    engine.update(10);
    // Turn the only target into a zigzag near the edge (so clamping is tested too).
    const internal = engine as unknown as { enemies: { variant: string; baseX: number; x: number }[] };
    internal.enemies[0]!.variant = 'zigzag';
    internal.enemies[0]!.baseX = 60;
    const xs = new Set<number>();
    for (let i = 0; i < 40; i++) {
      engine.update(100);
      const z = engine.snapshot().enemies[0];
      if (z === undefined) break;
      xs.add(Math.round(z.x));
      expect(z.x).toBeGreaterThanOrEqual(40);
      expect(z.x).toBeLessThanOrEqual(ARCADE_WIDTH - 40);
    }
    expect(xs.size).toBeGreaterThan(5);
    expect(Math.max(...xs)).toBeGreaterThan(100); // baseX 60 ± 70 → sways right
  });

  it('a typed-out splitter spawns two scouts; the EMP does not split it', () => {
    const makeSplitter = () => {
      const engine = new ArcadeEngine(rich, { seed: 4, enemiesPerWave: 1, maxWaves: 1, baseSpeed: 1, powerups: false, bossWaves: false });
      engine.start();
      engine.update(10);
      // Place a splitter directly: change the plan variant for the test.
      const internal = engine as unknown as { enemies: { variant: string; word: string; segments: string[] }[] };
      internal.enemies[0]!.variant = 'splitter';
      internal.enemies[0]!.word = 'buffalo';
      internal.enemies[0]!.segments = ['buffalo'];
      return engine;
    };
    const typed = makeSplitter();
    typed.drainEvents();
    typeEnemy(typed, typed.snapshot().enemies[0]!.id);
    const after = typed.snapshot().enemies;
    expect(after).toHaveLength(2);
    expect(after.every((e) => e.variant === 'scout')).toBe(true);
    expect(after.every((e) => variantLengthOk('scout', e.word))).toBe(true);
    expect(typed.drainEvents().some((e) => e.type === 'split')).toBe(true);
    expect(typed.snapshot().status).toBe('playing'); // the wave goes on until the children are cleared

    const emp = makeSplitter();
    (emp as unknown as { empCharge: number }).empCharge = 100;
    expect(emp.triggerEmp()).toBe(true);
    expect(emp.snapshot().enemies).toHaveLength(0);
    expect(emp.snapshot().status).toBe('victory');
  });

  it('boss: spawns in the last campaign wave; segments are typed in order; a breach costs 2 lives', () => {
    const cfg = normalizeArcadeConfig({ seed: 8, maxWaves: 2, enemiesPerWave: 1 });
    expect(isBossWave(1, cfg)).toBe(false);
    expect(isBossWave(2, cfg)).toBe(true);
    const plan = planArcadeWave(rich, 2, cfg, 8);
    const boss = plan.enemies.find((e) => e.variant === 'boss')!;
    expect(boss.segments.length).toBeGreaterThanOrEqual(4);
    expect(new Set(boss.segments).size).toBe(boss.segments.length);
    expect(boss.spawnAtMs).toBeGreaterThan(plan.enemies[plan.enemies.length - 2]!.spawnAtMs);

    const engine = new ArcadeEngine(rich, { seed: 8, maxWaves: 1, enemiesPerWave: 1, baseSpeed: 1, spawnIntervalMs: 10, powerups: false });
    engine.start();
    engine.update(10);
    typeEnemy(engine, engine.snapshot().enemies[0]!.id);
    engine.update(100);
    const b = engine.snapshot().enemies.find((e) => e.variant === 'boss')!;
    expect(b).toBeDefined();
    engine.drainEvents();
    const segments = b.segments.length;
    for (let s = 0; s < segments - 1; s++) {
      typeEnemy(engine, b.id);
      const now = engine.snapshot().enemies.find((e) => e.id === b.id)!;
      expect(now.segment).toBe(s + 1);
      expect(engine.snapshot().lockedEnemyId).toBe(b.id); // the lock is kept between segments
    }
    expect(engine.drainEvents().filter((e) => e.type === 'segment')).toHaveLength(segments - 1);
    typeEnemy(engine, b.id);
    expect(engine.snapshot().status).toBe('victory');

    const breach = new ArcadeEngine(rich, { seed: 8, maxWaves: 1, enemiesPerWave: 1, baseSpeed: 4000, spawnIntervalMs: 10, lives: 3, powerups: false });
    breach.start();
    breach.update(10);
    typeEnemy(breach, breach.snapshot().enemies[0]!.id);
    breach.drainEvents();
    breach.update(60); // the boss spawns
    breach.update(1000); // and reaches the base
    const ev = breach.drainEvents().find((e) => e.type === 'breach');
    expect(ev).toMatchObject({ variant: 'boss', damage: 2 });
    expect(breach.snapshot().lives).toBe(1);
  });

  it('the EMP deals only one segment of damage to a boss', () => {
    const engine = new ArcadeEngine(rich, { seed: 8, maxWaves: 1, enemiesPerWave: 1, baseSpeed: 1, spawnIntervalMs: 10, powerups: false });
    engine.start();
    engine.update(10);
    typeEnemy(engine, engine.snapshot().enemies[0]!.id);
    engine.update(100);
    const b = engine.snapshot().enemies.find((e) => e.variant === 'boss')!;
    (engine as unknown as { empCharge: number }).empCharge = 100;
    expect(engine.triggerEmp()).toBe(true);
    const after = engine.snapshot().enemies.find((e) => e.id === b.id)!;
    expect(after.segment).toBe(1);
    expect(engine.snapshot().status).toBe('playing');
  });
});

describe('Arcade — flawless bonus and power-ups', () => {
  function streakEngine(lives = 3) {
    const engine = new ArcadeEngine(rich, {
      seed: 21, maxWaves: 1, enemiesPerWave: 11, spawnIntervalMs: 10, baseSpeed: 1, lives, bossWaves: false, maxOnScreen: 99,
    });
    engine.start();
    engine.update(200);
    return engine;
  }

  it(`${POWERUP_STREAK} consecutive flawless kills drop a power-up; a mistake resets the streak`, () => {
    const engine = streakEngine();
    const ids = engine.snapshot().enemies.map((e) => e.id);
    for (let i = 0; i < POWERUP_STREAK - 1; i++) typeEnemy(engine, ids[i]!);
    expect(engine.snapshot().perfectStreak).toBe(POWERUP_STREAK - 1);
    // A kill with a mistake resets the streak
    const victim = engine.snapshot().enemies.find((e) => e.id === ids[POWERUP_STREAK - 1])!;
    engine.pressChar(victim.word[0]!);
    engine.pressChar('#');
    typeEnemy(engine, victim.id);
    expect(engine.snapshot().perfectStreak).toBe(0);
    expect(engine.snapshot().enemies.some((e) => e.variant === 'powerup')).toBe(false);
    // 4 flawless kills again → power-up
    engine.drainEvents();
    for (let i = POWERUP_STREAK; i < POWERUP_STREAK * 2; i++) typeEnemy(engine, ids[i]!);
    const power = engine.snapshot().enemies.find((e) => e.variant === 'powerup');
    expect(power).toBeDefined();
    expect(power!.power).not.toBeNull();
    expect(engine.drainEvents().some((e) => e.type === 'powerup-spawn')).toBe(true);
  });

  it('power-ups: slow slows the world, shield adds a life (capped), emp charges the EMP; none block the wave end', () => {
    const engine = streakEngine(3);
    const internal = engine as unknown as { lives: number; spawnPowerup: () => void; powerCycle: number };
    // shield: when a life is missing
    internal.lives = 2;
    internal.spawnPowerup();
    let p = engine.snapshot().enemies.find((e) => e.variant === 'powerup')!;
    expect(p.power).toBe('shield');
    typeEnemy(engine, p.id);
    expect(engine.snapshot().lives).toBe(3);
    // slow
    internal.spawnPowerup();
    p = engine.snapshot().enemies.find((e) => e.variant === 'powerup')!;
    expect(p.power).toBe('slow');
    typeEnemy(engine, p.id);
    expect(engine.snapshot().slowMs).toBeGreaterThan(0);
    const probe = engine.snapshot().enemies[0]!;
    engine.update(1000);
    const moved = engine.snapshot().enemies.find((e) => e.id === probe.id)!.y - probe.y;
    expect(moved).toBeCloseTo(probe.speed * SLOW_FACTOR, 1);
    // emp
    internal.spawnPowerup();
    p = engine.snapshot().enemies.find((e) => e.variant === 'powerup')!;
    expect(p.power).toBe('emp');
    typeEnemy(engine, p.id);
    expect(engine.snapshot().empCharge).toBe(100);
    // Clearing the other enemies ends the wave even with a power-up on screen
    internal.spawnPowerup();
    expect(engine.snapshot().enemies.some((e) => e.variant === 'powerup')).toBe(true);
    for (const e of engine.snapshot().enemies.filter((x) => x.variant !== 'powerup')) typeEnemy(engine, e.id);
    expect(engine.snapshot().status).toBe('victory');
  });

  it('an escaped power-up costs no life', () => {
    const engine = new ArcadeEngine(rich, { seed: 3, maxWaves: 1, enemiesPerWave: 1, baseSpeed: 1, spawnIntervalMs: 10, bossWaves: false });
    engine.start();
    engine.update(10);
    const internal = engine as unknown as { spawnPowerup: () => void; enemies: { variant: string; y: number }[] };
    internal.spawnPowerup();
    internal.enemies.find((e) => e.variant === 'powerup')!.y = ARCADE_BASE_Y - 0.1;
    engine.update(500);
    expect(engine.snapshot().lives).toBe(3);
    expect(engine.snapshot().enemies.some((e) => e.variant === 'powerup')).toBe(false);
  });
});

describe('Arcade — wave summary, endless mode and menu', () => {
  it('stars follow accuracy and damage; no bonus after a damaged wave', () => {
    expect(waveStars(100, true)).toBe(3);
    expect(waveStars(96, false)).toBe(2);
    expect(waveStars(90, true)).toBe(2);
    expect(waveStars(70, true)).toBe(1);

    const engine = new ArcadeEngine(source, { ...base, enemiesPerWave: 2, baseSpeed: 2000, lives: 5, maxWaves: 3 });
    engine.start();
    engine.update(30);
    const first = engine.snapshot().enemies[0]!;
    typeEnemy(engine, first.id);
    engine.update(400); // the second enemy reaches the base
    expect(engine.snapshot().status).toBe('wave-clear');
    expect(engine.snapshot().lastSummary).toMatchObject({ flawless: false, bonus: 0 });
  });

  it('endless mode: no victory after maxWaves, a boss every 5th wave', () => {
    const cfg = normalizeArcadeConfig({ seed: 1, mode: 'endless', maxWaves: 2 });
    expect(isBossWave(2, cfg)).toBe(false);
    expect(isBossWave(5, cfg)).toBe(true);
    expect(isBossWave(10, cfg)).toBe(true);
    const engine = new ArcadeEngine(source, { ...base, mode: 'endless', maxWaves: 1 });
    engine.start();
    engine.update(150);
    for (const e of engine.snapshot().enemies) typeEnemy(engine, e.id);
    expect(engine.snapshot().status).toBe('wave-clear');
    expect(engine.advanceWave()).toBe(true);
    expect(engine.snapshot().wave).toBe(2);
  });

  it('the wave start event announces a new variant and the boss; reset goes back to the menu', () => {
    const engine = new ArcadeEngine(rich, { seed: 1, maxWaves: 3, enemiesPerWave: 1, baseSpeed: 1, spawnIntervalMs: 10, powerups: false });
    engine.start();
    expect(engine.drainEvents()).toContainEqual({ type: 'wave-start', wave: 1, boss: false, intro: null });
    engine.update(10);
    for (const e of engine.snapshot().enemies) typeEnemy(engine, e.id);
    engine.advanceWave();
    expect(engine.drainEvents()).toContainEqual({ type: 'wave-start', wave: 2, boss: false, intro: 'zigzag' });
    engine.reset();
    expect(engine.currentStatus).toBe('idle');
    expect(engine.snapshot().enemies).toHaveLength(0);
    engine.update(1000);
    expect(engine.snapshot().enemies).toHaveLength(0);
  });
});
