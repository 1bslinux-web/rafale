// curriculum/rng.ts — small deterministic helpers, so a layout always yields the same lessons.
import { hashString, mulberry32, type Rng } from '../rng';

export type { Rng };
export { hashString };
export const seededRng = mulberry32;

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]!;
}
