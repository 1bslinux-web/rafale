// particles.ts — arcade explosion particles (deterministic start).
// 'dot': round spark; 'spark': a streak stretched along its velocity (shard).
import { arcadeMulberry32 } from '@rafale/core';

export type ArcadeParticleKind = 'dot' | 'spark';

export interface ArcadeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind?: ArcadeParticleKind;
}

/** Maximum particles kept at once (bounds the frame time). */
export const MAX_PARTICLES = 420;

export class ParticleField {
  particles: ArcadeParticle[] = [];
  private rng: () => number;

  constructor(seed = 1) {
    this.rng = arcadeMulberry32(seed);
  }

  burst(x: number, y: number, color: string, count = 14, speed = 170, life = 0.6): void {
    for (let i = 0; i < count; i++) {
      const angle = this.rng() * Math.PI * 2;
      const velocity = speed * (0.25 + this.rng() * 0.75);
      const maxLife = life * (0.6 + this.rng() * 0.6);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - speed * 0.18,
        life: maxLife,
        maxLife,
        size: 1.6 + this.rng() * 2.4,
        color,
      });
    }
    this.trim();
  }

  /** Fast, long shards (flung beyond the explosion ring). */
  sparks(x: number, y: number, color: string, count = 10, speed = 320, life = 0.42): void {
    for (let i = 0; i < count; i++) {
      const angle = this.rng() * Math.PI * 2;
      const velocity = speed * (0.45 + this.rng() * 0.55);
      const maxLife = life * (0.65 + this.rng() * 0.5);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: maxLife,
        maxLife,
        size: 1.2 + this.rng() * 1.2,
        color,
        kind: 'spark',
      });
    }
    this.trim();
  }

  update(dtMs: number): void {
    if (!Number.isFinite(dtMs) || dtMs <= 0) return;
    const dt = dtMs / 1000;
    const drag = Math.max(0, 1 - dt * 2.2);
    let write = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]!;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') {
        p.vx *= drag;
        p.vy *= drag;
      } else {
        p.vy += 90 * dt;
      }
      p.life -= dt;
      if (p.life > 0) this.particles[write++] = p;
    }
    this.particles.length = write;
  }

  clear(): void {
    this.particles = [];
  }

  private trim(): void {
    if (this.particles.length > MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    }
  }
}
