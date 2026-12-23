// typingSfx.ts — feedback sounds for typing, synthesized with Web Audio (no audio files).
// Key sounds imitate keyboard switches: "soft" (a quiet click), "thock" (a lubed linear switch
// bottoming out on a dense board) and "clicky" (a click jacket). Space and Enter sound bigger,
// with a little stabilizer rattle, and every press varies slightly so fast typing never sounds
// like a loop.
import { createSynth } from './synth';
import type { Synth, SynthOptions } from './synth';
import type { KeySoundProfile } from '../settings';

export type TypingSfxKind = 'key' | 'keyup' | 'beat' | 'error' | 'complete' | 'star' | 'bonus' | 'penalty' | 'heart';

/** Which key was pressed, for keys that sound different. */
export type KeyVariant = 'normal' | 'space' | 'enter' | 'back';

export interface TypingSfxOptions extends SynthOptions {
  profile?: KeySoundProfile;
}

export interface TypingSfx {
  /** `level` (0..1) colours some sounds: the Survival bonus rises in pitch, the heartbeat grows. */
  play(kind: TypingSfxKind, variant?: KeyVariant, level?: number): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
  setProfile(profile: KeySoundProfile): void;
  readonly volume: number;
  readonly muted: boolean;
  readonly profile: KeySoundProfile;
  dispose(): void;
}

const ARP_COMPLETE = [523.25, 659.25, 783.99, 1046.5];

/** Variant of a character typed: space and line break have their own sounds. */
export function keyVariantOf(ch: string | null | undefined): KeyVariant {
  if (ch === ' ') return 'space';
  if (ch === '\n') return 'enter';
  return 'normal';
}

const clampLevel = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

/** ±spread around 1, for natural variation between presses. */
function jitter(spread: number): number {
  return 1 + (Math.random() * 2 - 1) * spread;
}

function playSoft(synth: Synth, variant: KeyVariant, flip: boolean): void {
  const j = jitter(0.05);
  const g = jitter(0.1);
  const big = variant === 'space' || variant === 'enter';
  // A muted membrane press: rounded noise and a soft low body.
  synth.noise(big ? 0.05 : 0.035, 0.32 * g, 'bandpass', (flip ? 2600 : 2300) * j, 1100);
  synth.tone('sine', (big ? 170 : 240) * j, (big ? 120 : 170) * j, big ? 0.07 : 0.045, 0.22 * g);
}

function playSoftUp(synth: Synth, variant: KeyVariant, flip: boolean): void {
  const j = jitter(0.05);
  const g = jitter(0.08);
  const big = variant === 'space' || variant === 'enter';
  synth.noise(big ? 0.016 : 0.012, (big ? 0.13 : 0.1) * g, 'bandpass', (flip ? 1700 : 1550) * j, 1150);
}

function playThock(synth: Synth, variant: KeyVariant): void {
  const j = jitter(0.05);
  const g = jitter(0.1);
  const big = variant === 'space' || variant === 'enter';
  const body = variant === 'space' ? 88 : variant === 'enter' ? 112 : variant === 'back' ? 170 : 145;
  const len = variant === 'space' ? 0.11 : variant === 'enter' ? 0.09 : 0.065;
  // Bottom-out: a deep, rounded knock with a body resonance under it.
  synth.noise(big ? 0.05 : 0.035, 0.7 * g, 'lowpass', 2200 * j, 240);
  synth.tone('sine', body * 1.6 * j, body * j, len, 0.5 * g);
  synth.tone('triangle', body * 2.9 * j, body * 2.1 * j, len * 0.6, 0.12 * g);
  // A short top tick keeps it crisp at speed.
  synth.noise(0.007, 0.22 * g, 'bandpass', 3200 * j, 2600);
  // Stabilized keys rattle a little.
  if (big) {
    synth.noise(0.014, 0.16 * g, 'bandpass', 1700 * j, 1400, 0.02);
    synth.noise(0.012, 0.11 * g, 'bandpass', 2000 * j, 1600, 0.038);
  }
}

function playThockUp(synth: Synth, variant: KeyVariant): void {
  const j = jitter(0.05);
  const g = jitter(0.08);
  const big = variant === 'space' || variant === 'enter';
  synth.noise(big ? 0.02 : 0.016, (big ? 0.22 : 0.16) * g, 'bandpass', 1550 * j, 980);
  synth.tone('sine', (big ? 160 : 210) * j, (big ? 115 : 150) * j, 0.028, 0.1 * g);
}

function playClicky(synth: Synth, variant: KeyVariant): void {
  const j = jitter(0.04);
  const g = jitter(0.1);
  const big = variant === 'space' || variant === 'enter';
  // The click jacket snapping: very short and bright.
  synth.noise(0.006, 0.55 * g, 'highpass', 5200 * j, 4400);
  synth.tone('square', 3300 * j, 2500 * j, 0.01, 0.09 * g);
  // Then the bottom-out.
  const body = variant === 'space' ? 105 : variant === 'enter' ? 130 : 185;
  synth.noise(0.026, 0.4 * g, 'lowpass', 2000 * j, 380, 0.012);
  synth.tone('sine', body * 1.4 * j, body * j, 0.05, 0.3 * g, 0.012);
  if (big) synth.noise(0.014, 0.15 * g, 'bandpass', 1800 * j, 1500, 0.034);
}

function playClickyUp(synth: Synth, variant: KeyVariant): void {
  const j = jitter(0.04);
  const g = jitter(0.08);
  const big = variant === 'space' || variant === 'enter';
  synth.noise(big ? 0.008 : 0.005, (big ? 0.34 : 0.28) * g, 'highpass', 4600 * j, 3900);
}

function playBeat(synth: Synth): void {
  synth.tone('triangle', 920, 620, 0.025, 0.14);
  synth.noise(0.008, 0.07, 'bandpass', 1800, 1200);
}

/** Two low beats, lub-dub. */
function playHeart(synth: Synth, level: number): void {
  const g = 0.35 + 0.5 * level;
  synth.tone('sine', 68, 42, 0.13, 0.75 * g);
  synth.noise(0.05, 0.25 * g, 'lowpass', 300, 80);
  synth.tone('sine', 60, 38, 0.12, 0.5 * g, 0.17);
}

export function createTypingSfx(options: TypingSfxOptions = {}): TypingSfx {
  const synth = createSynth({ headroom: 0.9, ...options });
  let profile: KeySoundProfile = options.profile ?? 'thock';
  let flip = false;
  return {
    play(kind, variant = 'normal', level = 0) {
      // While muted no AudioContext is created at all.
      if (!synth.audible) return;
      try {
        switch (kind) {
          case 'key':
            flip = !flip;
            if (profile === 'thock') playThock(synth, variant);
            else if (profile === 'clicky') playClicky(synth, variant);
            else playSoft(synth, variant, flip);
            break;
          case 'keyup':
            if (profile === 'thock') playThockUp(synth, variant);
            else if (profile === 'clicky') playClickyUp(synth, variant);
            else playSoftUp(synth, variant, flip);
            break;
          case 'beat':
            playBeat(synth);
            break;
          case 'error':
            synth.tone('triangle', 180, 120, 0.12, 0.22);
            synth.tone('square', 182, 124, 0.08, 0.05);
            break;
          case 'complete':
            synth.arpeggio(ARP_COMPLETE, 0.08, 0.28, 0.2);
            synth.tone('sine', 2093, 2093, 0.4, 0.06, 0.32);
            break;
          case 'star':
            synth.tone('sine', 1318.5, 1975.5, 0.18, 0.18);
            synth.tone('triangle', 2637, 2637, 0.12, 0.05, 0.05);
            break;
          case 'bonus': {
            // A bright two-note chime; it climbs a scale as the run heats up.
            const p = Math.pow(2, Math.round(clampLevel(level) * 12) / 12);
            synth.tone('sine', 880 * p, 1320 * p, 0.09, 0.2);
            synth.tone('sine', 1320 * p, 1760 * p, 0.1, 0.14, 0.05);
            synth.tone('triangle', 2640 * p, 2640 * p, 0.06, 0.04, 0.05);
            break;
          }
          case 'penalty':
            synth.tone('sawtooth', 220, 90, 0.22, 0.16);
            synth.noise(0.12, 0.5, 'lowpass', 700, 90);
            synth.tone('sine', 80, 40, 0.2, 0.5);
            break;
          case 'heart':
            playHeart(synth, clampLevel(level));
            break;
        }
      } catch {
        // A failing sound must never interrupt typing.
      }
    },
    setVolume: synth.setVolume,
    setMuted: synth.setMuted,
    setProfile(next) {
      profile = next;
    },
    get volume() {
      return synth.volume;
    },
    get muted() {
      return synth.muted;
    },
    get profile() {
      return profile;
    },
    dispose: synth.dispose,
  };
}
