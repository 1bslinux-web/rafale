// arcade/rng.ts — deterministic Mulberry32 (the arcade keeps its own copy).
export type ArcadeRng = () => number;

export function arcadeMulberry32(seed: number): ArcadeRng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function arcadeRandomSeed(): number {
  return Math.floor(Math.random() * 0x1_0000_0000) >>> 0;
}
