// demo.ts — the game that plays itself behind the arcade menu: a quiet endless game and a steady
// typist who always goes for the lowest target.
import { ArcadeEngine } from '@rafale/core';
import type { ArcadeSnapshot } from '@rafale/core';

/** Pause between two keys (≈ 70 wpm). */
const KEY_MS = 170;
/** Start over before the waves get hectic. */
const LAST_WAVE = 4;

export interface ArcadeDemo {
  readonly engine: ArcadeEngine;
  update(dtMs: number): void;
  /** A busy moment of the demo, for a still picture. */
  still(): ArcadeSnapshot;
}

export function createArcadeDemo(words: readonly string[], symbolWaves: boolean): ArcadeDemo {
  const engine = new ArcadeEngine(
    { words },
    { mode: 'endless', difficulty: 'easy', symbolWaves, bossWaves: false, upgrades: false, maxOnScreen: 5, spawnIntervalMs: 1500, seed: 5 },
  );
  let keyClock = 0;

  const pressNext = () => {
    const snap = engine.snapshot();
    let ch = snap.expectedChar;
    if (ch === null) {
      // Let a target come into view before shooting at it.
      const target = snap.enemies.filter((e) => e.y > 110).sort((a, b) => b.y - a.y)[0];
      ch = target?.word[target.typed] ?? null;
    }
    if (ch !== null) engine.pressChar(ch);
  };

  const update = (dtMs: number) => {
    if (engine.currentStatus === 'wave-clear' && engine.snapshot().wave < LAST_WAVE) engine.advanceWave();
    else if (engine.currentStatus !== 'playing') engine.start(5);
    engine.update(dtMs);
    keyClock += dtMs;
    if (keyClock < KEY_MS) return;
    keyClock = 0;
    pressNext();
  };

  return {
    engine,
    update,
    still() {
      if (engine.currentStatus === 'idle') for (let i = 0; i < 90; i++) update(80);
      engine.drainEvents();
      return engine.snapshot();
    },
  };
}
