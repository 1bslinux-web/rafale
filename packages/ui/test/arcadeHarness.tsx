// arcadeHarness.tsx — plays a real one-wave campaign in ArcadeGame with a controllable frame queue.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { ArcadeEngine } from '@rafale/core';
import { ArcadeGame } from '../src/arcade/ArcadeGame';
import { parseKeyboardLayouts } from '../src/keyboards/catalog';
import { buildGeometry } from '../src/keyboards/geometries';
import { DEFAULT_GEOMETRY } from '../src/keyboards/types';

const enUS = parseKeyboardLayouts(
  JSON.parse(readFileSync(resolve(process.cwd(), '../../data/keyboards/layouts.json'), 'utf8')),
).find((l) => l.id === 'en-US')!;

/** Types every word until the campaign is won. Restore mocks and globals after the test. */
export function winCampaign(onGameEnd: (score: number) => void) {
  // Cancelled frames must really be dropped: a leftover frame would hide events that are never drained.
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
    <ArcadeGame
      words={['alpha', 'bravo', 'charl', 'delta']}
      seed={42}
      maxWaves={1}
      difficulty="easy"
      layout={enUS}
      geometry={buildGeometry({ ...DEFAULT_GEOMETRY })}
      onGameEnd={onGameEnd}
    />,
  );
  const root = container.querySelector('.rf-arcade') as HTMLElement;
  fireEvent.keyDown(root, { key: 'Enter', code: 'Enter' });
  const engine = start.mock.contexts[0] as ArcadeEngine;
  for (let i = 0; i < 5000 && engine.currentStatus === 'playing'; i++) {
    const { expectedChar, enemies } = engine.snapshot();
    const next = expectedChar ?? enemies[0]?.word[0];
    if (next !== undefined) fireEvent.keyDown(root, { key: next, code: `Key${next.toUpperCase()}` });
    const due = [...queue.values()];
    queue.clear();
    now += 50;
    act(() => due.forEach((cb) => cb(now)));
  }
  return { root, engine };
}
