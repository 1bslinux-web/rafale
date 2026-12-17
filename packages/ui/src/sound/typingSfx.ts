// typingSfx.ts — feedback sounds for typing, synthesized with Web Audio (no audio files).
// Key sounds imitate keyboard switches: "soft" (a quiet click), "thock" (a lubed linear switch
// bottoming out on a dense board) and "clicky" (a click jacket). Space and Enter sound bigger,
// with a little stabilizer rattle, and every press varies slightly so fast typing never sounds
// like a loop.
import { createSynth } from './synth';
import type { Synth, SynthOptions } from './synth';
import type { KeySoundProfile } from '../settings';

export type TypingSfxKind = 'key' | 'error' | 'complete' | 'star' | 'bonus' | 'penalty';

/** Which key was pressed, for keys that sound different. */
export type KeyVariant = 'normal' | 'space' | 'enter' | 'back';

export interface TypingSfxOptions extends SynthOptions {
  profile?: KeySoundProfile;
}

export interface TypingSfx {
  play(kind: TypingSfxKind, variant?: KeyVariant): void;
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

/** ±spread around 1, for natural variation between presses. */
function jitter(spread: number): number {
  return 1 + (Math.random() * 2 - 1) * spread;
}

function playSoft(synth: Synth, variant: KeyVariant, flip: boolean): void {
  const big = variant === 'space' || variant === 'enter';
  synth.noise(big ? 0.04 : 0.028, big ? 0.06 : 0.05, 'bandpass', flip ? 3400 : 3000, 1800);
  synth.tone('sine', (flip ? 1500 : 1380) * (big ? 0.6 : 1), 900, 0.03, 0.012);
}

function playThock(synth: Synth, variant: KeyVariant): void {
  const j = jitter(0.05);
  const g = jitter(0.1);
  const body = variant === 'space' ? 92 : variant === 'enter' ? 118 : variant === 'back' ? 168 : 150;
  const len = variant === 'space' ? 0.085 : variant === 'enter' ? 0.075 : 0.055;
  // Bottom-out: a dull, low-passed knock with a short body resonance.
  synth.noise(0.03 * (variant === 'space' ? 1.4 : 1), 0.16 * g, 'lowpass', 1400 * j, 260);
  synth.tone('sine', body * 1.35 * j, body * j, len, 0.11 * g);
  // A faint top-end tick keeps the sound crisp at speed.
  synth.noise(0.006, 0.035 * g, 'bandpass', 2600 * j, 2200);
  // Stabilized keys rattle a little.
  if (variant === 'space' || variant === 'enter') {
    synth.noise(0.012, 0.03 * g, 'bandpass', 1700 * j, 1500, 0.018);
    synth.noise(0.01, 0.02 * g, 'bandpass', 1900 * j, 1600, 0.034);
  }
  // Release: the keycap returning.
  synth.noise(0.012, 0.025 * g, 'bandpass', 1300 * j, 900, 0.07);
}

function playClicky(synth: Synth, variant: KeyVariant): void {
  const j = jitter(0.04);
  const g = jitter(0.1);
  // The click jacket snapping: very short, bright.
  synth.noise(0.005, 0.12 * g, 'highpass', 4800 * j, 4200);
  synth.tone('square', 3100 * j, 2600 * j, 0.008, 0.02 * g);
  // Then a lighter bottom-out.
  const body = variant === 'space' ? 110 : variant === 'enter' ? 135 : 190;
  synth.noise(0.022, 0.08 * g, 'lowpass', 1800 * j, 400, 0.012);
  synth.tone('sine', body * 1.3 * j, body * j, 0.04, 0.06 * g, 0.012);
  if (variant === 'space' || variant === 'enter') synth.noise(0.012, 0.03 * g, 'bandpass', 1800 * j, 1500, 0.03);
  // Release click, softer.
  synth.noise(0.004, 0.05 * g, 'highpass', 4300 * j, 3800, 0.075);
}

export function createTypingSfx(options: TypingSfxOptions = {}): TypingSfx {
  const synth = createSynth({ headroom: 0.8, ...options });
  let profile: KeySoundProfile = options.profile ?? 'thock';
  let flip = false;
  return {
    play(kind, variant = 'normal') {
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
          case 'error':
            synth.tone('square', 196, 150, 0.1, 0.02);
            break;
          case 'complete':
            synth.arpeggio(ARP_COMPLETE, 0.09, 0.2, 0.05);
            break;
          case 'star':
            synth.tone('sine', 1318.5, 1975.5, 0.16, 0.035);
            break;
          case 'bonus':
            synth.tone('sine', 880, 1320, 0.09, 0.03);
            synth.tone('sine', 1320, 1760, 0.08, 0.02, 0.05);
            break;
          case 'penalty':
            synth.tone('sawtooth', 220, 110, 0.18, 0.025);
            synth.noise(0.08, 0.05, 'lowpass', 600, 120);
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
