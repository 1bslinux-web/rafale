// sfx.ts — arcade sound effects, synthesized with Web Audio (no audio files).
// Noise bursts for explosions, pitch that rises with the combo, fanfare arpeggios for waves
// and victory. Without an AudioContext every call is a safe no-op.
import { createSynth } from '../sound/synth';

export type ArcadeSfxKind =
  | 'lock'
  | 'laser'
  | 'shot'
  | 'kill'
  | 'wrong'
  | 'stray'
  | 'breach'
  | 'emp'
  | 'wave'
  | 'victory'
  | 'gameover'
  | 'power'
  | 'boss'
  | 'segment'
  | 'start'
  | 'relay'
  | 'combo';

export interface ArcadeSfxOptions {
  /** Master volume, 0..1 (app setting). */
  volume?: number;
  muted?: boolean;
}

export interface ArcadePlayOptions {
  /** Current combo: raises the pitch of shots and kills. */
  combo?: number;
}

export interface ArcadeSfx {
  play(kind: ArcadeSfxKind, options?: ArcadePlayOptions): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
  readonly volume: number;
  readonly muted: boolean;
  dispose(): void;
}

/** Combo → pitch multiplier, in semitone steps, capped at one octave. */
export function comboPitch(combo = 0): number {
  const steps = Math.min(12, Math.max(0, Math.floor(combo)));
  return 2 ** (steps / 12);
}

const ARP_WAVE = [523.25, 659.25, 783.99, 1046.5];
const ARP_VICTORY = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
const ARP_POWER = [880, 1174.66, 1567.98, 2093];
const ARP_GAMEOVER = [392, 311.13, 261.63, 196];

export function createArcadeSfx(options: ArcadeSfxOptions = {}): ArcadeSfx {
  const synth = createSynth(options);
  return {
    get volume() {
      return synth.volume;
    },
    get muted() {
      return synth.muted;
    },
    setVolume: synth.setVolume,
    setMuted: synth.setMuted,
    play(kind: ArcadeSfxKind, playOptions: ArcadePlayOptions = {}): void {
      // While muted no AudioContext is created at all (no autoplay warnings).
      if (!synth.audible) return;
      try {
        const p = comboPitch(playOptions.combo);
        switch (kind) {
          case 'lock':
          case 'laser':
            synth.tone('square', 660, 990, 0.05, 0.028);
            break;
          case 'shot':
            synth.tone('triangle', 1250 * p, 720 * p, 0.045, 0.022);
            break;
          case 'kill':
            synth.noise(0.24, 0.11, 'lowpass', 2600, 280);
            synth.tone('triangle', 520 * p, 1040 * p, 0.12, 0.05);
            break;
          case 'wrong':
            synth.tone('sawtooth', 180, 120, 0.09, 0.024);
            break;
          case 'stray':
            synth.tone('sine', 240, 200, 0.04, 0.014);
            break;
          case 'breach':
            synth.noise(0.5, 0.22, 'lowpass', 900, 70);
            synth.tone('sine', 120, 38, 0.55, 0.18);
            break;
          case 'emp':
            synth.tone('sine', 190, 48, 0.65, 0.14);
            synth.noise(0.6, 0.1, 'bandpass', 260, 3200);
            break;
          case 'wave':
            synth.arpeggio(ARP_WAVE, 0.085, 0.16, 0.06);
            break;
          case 'victory':
            synth.arpeggio(ARP_VICTORY, 0.1, 0.22, 0.065);
            break;
          case 'gameover':
            synth.arpeggio(ARP_GAMEOVER, 0.16, 0.3, 0.07, 'sawtooth');
            break;
          case 'power':
            synth.arpeggio(ARP_POWER, 0.05, 0.12, 0.045, 'sine');
            break;
          case 'boss':
            synth.tone('sawtooth', 110, 104, 0.26, 0.06);
            synth.tone('sawtooth', 110, 104, 0.26, 0.06, 0.34);
            break;
          case 'segment':
            synth.tone('square', 330, 210, 0.09, 0.035);
            synth.noise(0.08, 0.05, 'highpass', 3000, 2400);
            break;
          case 'start':
            synth.tone('triangle', 440, 880, 0.18, 0.05);
            break;
          case 'relay':
            synth.tone('square', 1800, 620, 0.08, 0.018);
            synth.noise(0.09, 0.035, 'highpass', 4200, 2600);
            break;
          case 'combo':
            synth.tone('sine', 660 * p, 1320 * p, 0.22, 0.05);
            break;
        }
      } catch {
        // A failing sound must never break the game.
      }
    },
    dispose: synth.dispose,
  };
}
