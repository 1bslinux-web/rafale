// arcade/rng.ts — deterministic Mulberry32 (re-exported from shared core rng).
import { mulberry32, randomSeed, type Rng } from '../rng';

export type ArcadeRng = Rng;
export const arcadeMulberry32 = mulberry32;
export const arcadeRandomSeed = randomSeed;
