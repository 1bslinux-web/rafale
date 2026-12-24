import { describe, expect, it } from 'vitest';
import {
  ArcadeEngine,
  ARCADE_BASE_Y,
  ARCADE_DIFFICULTY,
  ARCADE_UPGRADES,
  CLOSE_CALL_Y,
  drawUpgradeOffers,
  POWERUP_STREAK,
  SLOW_DURATION_MS,
  upgradeAvailable,
  type ArcadeSource,
  type ArcadeUpgradeId,
} from '../../src/index';

const rich: ArcadeSource = {
  words: [
    'ant', 'bee', 'cat', 'dog', 'eel', 'fox', 'gnu', 'hen', 'ibis', 'jay', 'kiwi', 'lark',
    'mole', 'newt', 'owl', 'puma', 'quail', 'robin', 'seal', 'toad', 'urial', 'vole', 'wasp', 'yak', 'zebu',
    'antelope', 'buffalo', 'chipmunk', 'dolphin', 'elephant', 'flamingo', 'giraffe', 'hedgehog',
  ],
};
/** Slow, crowded and free of random extras. */
const calm = { seed: 21, baseSpeed: 1, spawnIntervalMs: 10, maxOnScreen: 99, bossWaves: false, powerups: false };

interface Internals {
  lives: number;
  empCharge: number;
  slowMs: number;
  upgradeLevels: Map<ArcadeUpgradeId, number>;
  enemies: { id: number; variant: string; word: string; typed: number; x: number; y: number; baseX: number; segments: string[] }[];
}
const inside = (engine: ArcadeEngine) => engine as unknown as Internals;

function typeEnemy(engine: ArcadeEngine, id: number) {
  const e = engine.snapshot().enemies.find((x) => x.id === id)!;
  for (const ch of e.word.slice(e.typed)) engine.pressChar(ch);
}

function clearWave(engine: ArcadeEngine) {
  engine.update(300);
  for (const e of engine.snapshot().enemies) typeEnemy(engine, e.id);
}

describe('Arcade — letting go of a target', () => {
  it('releases the lock, keeps the typed letters and locks on again with the next one', () => {
    const engine = new ArcadeEngine(rich, { ...calm, enemiesPerWave: 4 });
    engine.start();
    expect(engine.releaseLock()).toBe(false);
    engine.update(100);
    const [first, second] = engine.snapshot().enemies;
    engine.pressChar(first!.word[0]!);
    engine.drainEvents();

    expect(engine.releaseLock()).toBe(true);
    expect(engine.snapshot().lockedEnemyId).toBeNull();
    expect(engine.snapshot().wrongKeys).toBe(0);
    expect(engine.drainEvents()).toContainEqual({ type: 'release', enemyId: first!.id });

    typeEnemy(engine, second!.id);
    expect(engine.snapshot().kills).toBe(1);

    const kept = engine.snapshot().enemies.find((e) => e.id === first!.id)!;
    expect(kept.typed).toBe(1);
    expect(kept.locked).toBe(false);
    engine.pressChar(kept.word[1]!);
    expect(engine.snapshot().lockedEnemyId).toBe(first!.id);
  });
});

describe('Arcade — pacing follows the typist', () => {
  it('holds new targets back while the screen is full', () => {
    const engine = new ArcadeEngine(rich, { ...calm, enemiesPerWave: 12, maxOnScreen: 4 });
    engine.start();
    engine.update(2000);
    expect(engine.snapshot().enemies).toHaveLength(4);
    typeEnemy(engine, engine.snapshot().enemies[0]!.id);
    engine.update(100);
    expect(engine.snapshot().enemies).toHaveLength(4);
  });

  it('keeps more targets on screen as the combo grows', () => {
    const most = (kills: number) => {
      const engine = new ArcadeEngine(rich, { ...calm, enemiesPerWave: 20, spawnIntervalMs: 60_000 });
      engine.start();
      engine.update(20);
      for (let i = 0; i < kills; i++) {
        typeEnemy(engine, engine.snapshot().enemies[0]!.id);
        for (let k = 0; k < 40; k++) engine.update(50);
      }
      return engine.snapshot().enemies.length;
    };
    expect(most(1)).toBe(1);
    expect(most(3)).toBe(2);
    expect(most(9)).toBe(3);
  });

  it('brings the next target forward when the screen is empty', () => {
    const engine = new ArcadeEngine(rich, { ...calm, enemiesPerWave: 3, spawnIntervalMs: 9000 });
    engine.start();
    engine.update(20);
    typeEnemy(engine, engine.snapshot().enemies[0]!.id);
    expect(engine.snapshot().enemies).toHaveLength(0);
    engine.update(20);
    engine.update(500);
    expect(engine.snapshot().enemies).toHaveLength(1);
  });

  it('easier levels allow fewer targets at once', () => {
    const { easy, normal, hard } = ARCADE_DIFFICULTY;
    expect(easy.maxOnScreen).toBeLessThan(normal.maxOnScreen);
    expect(normal.maxOnScreen).toBeLessThan(hard.maxOnScreen);
  });
});

describe('Arcade — close calls', () => {
  it('pays extra for a target destroyed just above the base', () => {
    const score = (y: number) => {
      const engine = new ArcadeEngine(rich, { ...calm, enemiesPerWave: 2 });
      engine.start();
      engine.update(100);
      const target = inside(engine).enemies[0]!;
      target.y = y;
      engine.drainEvents();
      typeEnemy(engine, target.id);
      const kill = engine.drainEvents().find((e) => e.type === 'kill');
      return kill?.type === 'kill' ? { gained: kill.scoreGained, close: kill.close } : null;
    };
    const far = score(100)!;
    const near = score(ARCADE_BASE_Y - 10)!;
    expect(far.close).toBe(false);
    expect(near.close).toBe(true);
    expect(near.gained).toBeGreaterThan(far.gained);
    expect(CLOSE_CALL_Y).toBeLessThan(ARCADE_BASE_Y);
  });
});

describe('Arcade — upgrades between waves', () => {
  it('offers three different upgrades, each with a word that starts differently', () => {
    const engine = new ArcadeEngine(rich, { ...calm, enemiesPerWave: 2, maxWaves: 3 });
    engine.start();
    expect(engine.snapshot().offers).toEqual([]);
    clearWave(engine);
    const { status, offers } = engine.snapshot();
    expect(status).toBe('wave-clear');
    expect(offers).toHaveLength(3);
    expect(new Set(offers.map((o) => o.id)).size).toBe(3);
    expect(new Set(offers.map((o) => o.word[0])).size).toBe(3);
    expect(offers.every((o) => o.word.length >= 2 && o.typed === 0)).toBe(true);
  });

  it('typing the word takes the upgrade and starts the next wave', () => {
    const engine = new ArcadeEngine(rich, { ...calm, enemiesPerWave: 2, maxWaves: 3 });
    engine.start();
    clearWave(engine);
    const [a, b] = engine.snapshot().offers;
    engine.drainEvents();
    // Start one word, change your mind, finish the other.
    engine.pressChar(a!.word[0]!);
    expect(engine.snapshot().offers[0]!.typed).toBe(1);
    engine.pressChar(b!.word[0]!);
    expect(engine.snapshot().offers.map((o) => o.typed)).toEqual([0, 1, 0]);
    const accuracy = engine.snapshot().accuracy;
    for (const ch of b!.word.slice(1)) engine.pressChar(ch);

    const snap = engine.snapshot();
    expect(snap.status).toBe('playing');
    expect(snap.wave).toBe(2);
    expect(snap.offers).toEqual([]);
    expect(snap.upgrades).toEqual([{ id: b!.id, level: 1 }]);
    expect(snap.accuracy).toBe(accuracy); // choosing is not part of the score
    expect(engine.drainEvents().map((e) => e.type)).toEqual(['upgrade', 'wave-start']);
  });

  it('a click takes an upgrade too; the last campaign wave and a new game offer none', () => {
    const engine = new ArcadeEngine(rich, { ...calm, enemiesPerWave: 1, maxWaves: 2 });
    engine.start();
    expect(engine.pickUpgrade(0)).toBe(false);
    clearWave(engine);
    expect(engine.pickUpgrade(9)).toBe(false);
    expect(engine.pickUpgrade(2)).toBe(true);
    expect(engine.snapshot().upgrades).toHaveLength(1);
    clearWave(engine);
    expect(engine.snapshot().status).toBe('victory');
    expect(engine.snapshot().offers).toEqual([]);
    engine.restart(5);
    expect(engine.snapshot().upgrades).toEqual([]);
  });

  it('can be switched off', () => {
    const engine = new ArcadeEngine(rich, { ...calm, enemiesPerWave: 1, maxWaves: 2, upgrades: false });
    engine.start();
    clearWave(engine);
    expect(engine.snapshot().offers).toEqual([]);
    expect(engine.advanceWave()).toBe(true);
  });

  it('never offers a finished upgrade, and repairs only when a shield is missing', () => {
    const full = { levels: new Map<ArcadeUpgradeId, number>(ARCADE_UPGRADES.map((u) => [u.id, u.maxLevel])), damaged: false };
    expect(ARCADE_UPGRADES.filter((u) => upgradeAvailable(u, full))).toEqual([]);
    expect(drawUpgradeOffers(rich.words, () => 0.5, full)).toEqual([]);
    const damaged = { levels: new Map<ArcadeUpgradeId, number>(), damaged: true };
    expect(upgradeAvailable(ARCADE_UPGRADES.find((u) => u.id === 'repair')!, damaged)).toBe(true);
    expect(upgradeAvailable(ARCADE_UPGRADES.find((u) => u.id === 'repair')!, { ...damaged, damaged: false })).toBe(false);
  });
});

describe('Arcade — what the upgrades do', () => {
  function upgraded(id: ArcadeUpgradeId, level = 1, config = {}) {
    const engine = new ArcadeEngine(rich, { ...calm, enemiesPerWave: 8, maxWaves: 3, ...config });
    engine.start();
    engine.update(200);
    inside(engine).upgradeLevels.set(id, level);
    return engine;
  }

  /** Takes an upgrade the regular way, with the offer forced to `id`. */
  function take(id: ArcadeUpgradeId, lives: number) {
    const engine = new ArcadeEngine(rich, { ...calm, enemiesPerWave: 1, maxWaves: 3, lives: 3 });
    engine.start();
    clearWave(engine);
    inside(engine).lives = lives;
    (engine as unknown as { offers: { id: ArcadeUpgradeId }[] }).offers[0]!.id = id;
    engine.pickUpgrade(0);
    return engine.snapshot();
  }

  it('armor adds a shield, repair restores the missing ones', () => {
    expect(take('armor', 2)).toMatchObject({ lives: 3, maxLives: 4 });
    expect(take('repair', 1)).toMatchObject({ lives: 3, maxLives: 3 });
  });

  it('recoil pushes targets further back', () => {
    const push = (level: number) => {
      const engine = upgraded('recoil', level);
      const target = inside(engine).enemies[0]!;
      target.y = 300;
      engine.pressChar(target.word[0]!);
      return 300 - engine.snapshot().enemies.find((e) => e.id === target.id)!.y;
    };
    expect(push(1)).toBeCloseTo(push(0) * 2, 5);
    expect(push(2)).toBeCloseTo(push(0) * 3, 5);
  });

  it('capacitor charges the EMP faster', () => {
    const engine = upgraded('capacitor');
    typeEnemy(engine, engine.snapshot().enemies[0]!.id);
    expect(engine.snapshot().empCharge).toBe(35);
  });

  it('relay types the first letters of the nearest target, but never finishes it', () => {
    const engine = upgraded('relay', 3);
    const [first, near, far] = inside(engine).enemies;
    Object.assign(first!, { x: 500, y: 200 });
    Object.assign(near!, { x: 520, y: 220, word: 'fox' });
    Object.assign(far!, { x: 100, y: 10 });
    engine.drainEvents();
    typeEnemy(engine, first!.id);
    expect(near!.typed).toBe(2); // one letter always stays
    expect(far!.typed).toBe(0);
    expect(engine.drainEvents().find((e) => e.type === 'relay')).toMatchObject({ enemyId: near!.id });
  });

  it('steady halves the combo on a wrong key instead of ending it', () => {
    const engine = upgraded('steady');
    const ids = engine.snapshot().enemies.map((e) => e.id);
    for (const id of ids.slice(0, 4)) typeEnemy(engine, id);
    const next = engine.snapshot().enemies[0]!;
    engine.pressChar(next.word[0]!);
    engine.pressChar('#');
    expect(engine.snapshot().combo).toBe(2);
  });

  it('stretch lengthens slow motion, lucky shortens the way to a power-up, bounty pays more', () => {
    const slow = upgraded('stretch', 1, { powerups: true });
    const e = inside(slow).enemies[0]!;
    Object.assign(e, { variant: 'powerup', power: 'slow' });
    typeEnemy(slow, e.id);
    expect(slow.snapshot().slowMs).toBe(SLOW_DURATION_MS + 3000);

    const lucky = upgraded('lucky', 1, { powerups: true });
    expect(lucky.snapshot().perfectNeeded).toBe(POWERUP_STREAK - 1);
    for (const id of lucky.snapshot().enemies.map((x) => x.id).slice(0, POWERUP_STREAK - 1)) typeEnemy(lucky, id);
    expect(lucky.snapshot().enemies.some((x) => x.variant === 'powerup')).toBe(true);

    const pay = (level: number) => {
      const engine = upgraded('bounty', level);
      typeEnemy(engine, engine.snapshot().enemies[0]!.id);
      return engine.snapshot().score;
    };
    expect(pay(1) / pay(0)).toBeCloseTo(2 / 1.5, 5);
  });
});
