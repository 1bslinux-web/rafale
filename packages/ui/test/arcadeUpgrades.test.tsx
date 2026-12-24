// arcadeUpgrades.test.tsx — the choice between waves and letting go of a target, from the keyboard.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ArcadeEngine } from '@rafale/core';
import { ArcadeGame } from '../src/arcade/ArcadeGame';
import { createArcadeDemo } from '../src/arcade/demo';
import { parseKeyboardLayouts } from '../src/keyboards/catalog';
import { buildGeometry } from '../src/keyboards/geometries';
import { DEFAULT_GEOMETRY } from '../src/keyboards/types';

const enUS = parseKeyboardLayouts(
  JSON.parse(readFileSync(resolve(process.cwd(), '../../data/keyboards/layouts.json'), 'utf8')),
).find((l) => l.id === 'en-US')!;
const WORDS = ['alpha', 'bravo', 'charl', 'delta', 'eagle', 'fable'];

function setup() {
  const queue = new Map<number, FrameRequestCallback>();
  let nextId = 1;
  let now = performance.now() + 1000;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    queue.set(nextId, cb);
    return nextId++;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => void queue.delete(id));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const start = vi.spyOn(ArcadeEngine.prototype, 'start');
  const { container } = render(
    <ArcadeGame words={WORDS} seed={42} difficulty="easy" layout={enUS} geometry={buildGeometry({ ...DEFAULT_GEOMETRY })} />,
  );
  const root = container.querySelector('.rf-arcade') as HTMLElement;
  fireEvent.keyDown(root, { key: 'Enter', code: 'Enter' });
  const engine = start.mock.contexts[0] as ArcadeEngine;
  const type = (ch: string) => fireEvent.keyDown(root, { key: ch, code: `Key${ch.toUpperCase()}` });
  const frame = () => {
    const due = [...queue.values()];
    queue.clear();
    now += 50;
    act(() => due.forEach((cb) => cb(now)));
  };
  const clearWave = () => {
    for (let i = 0; i < 5000 && engine.currentStatus === 'playing'; i++) {
      const { expectedChar, enemies } = engine.snapshot();
      const next = expectedChar ?? enemies[0]?.word[enemies[0].typed];
      if (next !== undefined) type(next);
      frame();
    }
  };
  return { container, root, engine, type, frame, clearWave };
}

describe('Arcade upgrades and targets', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('typing the word of an upgrade takes it and starts the next wave', () => {
    const { container, engine, type, clearWave } = setup();
    clearWave();
    expect(engine.currentStatus).toBe('wave-clear');
    expect(container.querySelectorAll('.rf-arcade-offer')).toHaveLength(3);
    const offer = engine.snapshot().offers[1]!;
    type(offer.word[0]!);
    expect(container.querySelectorAll('.rf-arcade-offer')[1]!.className).toContain('is-typing');
    for (const ch of offer.word.slice(1)) type(ch);
    expect(engine.snapshot()).toMatchObject({ status: 'playing', wave: 2, upgrades: [{ id: offer.id, level: 1 }] });
    expect(screen.queryByRole('dialog', { name: 'Wave cleared' })).toBeNull();
  });

  it('arrow keys and Enter pick an upgrade too', () => {
    const { container, root, engine, clearWave } = setup();
    clearWave();
    const last = engine.snapshot().offers[2]!;
    fireEvent.keyDown(root, { key: 'ArrowLeft' });
    expect(container.querySelectorAll('.rf-arcade-offer')[2]!.className).toContain('is-selected');
    fireEvent.keyDown(root, { key: 'Enter' });
    expect(engine.snapshot()).toMatchObject({ status: 'playing', wave: 2, upgrades: [{ id: last.id, level: 1 }] });
  });

  it('Backspace lets go of a locked target and keeps its typed letters', () => {
    const { root, engine, type, frame } = setup();
    for (let i = 0; i < 200 && engine.snapshot().enemies.length === 0; i++) frame();
    const target = engine.snapshot().enemies[0]!;
    type(target.word[0]!);
    expect(engine.snapshot().lockedEnemyId).toBe(target.id);
    expect(screen.getByText('Backspace lets go of the target')).toBeTruthy();
    fireEvent.keyDown(root, { key: 'Backspace' });
    expect(engine.snapshot().lockedEnemyId).toBeNull();
    expect(engine.snapshot().enemies[0]!.typed).toBe(1);
  });

  it('the demo behind the menu keeps playing without ever ending', () => {
    const demo = createArcadeDemo(WORDS, false);
    let kills = 0;
    for (let i = 0; i < 6000; i++) {
      demo.update(50);
      kills += demo.engine.drainEvents().filter((e) => e.type === 'kill').length;
      expect(['playing', 'wave-clear', 'game-over']).toContain(demo.engine.currentStatus);
    }
    expect(kills).toBeGreaterThan(50);
    expect(createArcadeDemo(WORDS, false).still().enemies.length).toBeGreaterThan(0);
  });
});
