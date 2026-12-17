// typingSfx.ts — feedback sounds for lessons and practice tests, synthesized with Web Audio.
import { createSynth } from './synth';
import type { SynthOptions } from './synth';

export type TypingSfxKind = 'key' | 'error' | 'complete' | 'star';

export interface TypingSfx {
  play(kind: TypingSfxKind): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
  readonly volume: number;
  readonly muted: boolean;
  dispose(): void;
}

const ARP_COMPLETE = [523.25, 659.25, 783.99, 1046.5];

export function createTypingSfx(options: SynthOptions = {}): TypingSfx {
  const synth = createSynth({ headroom: 0.8, ...options });
  let flip = false;
  return {
    play(kind) {
      // While muted no AudioContext is created at all.
      if (!synth.audible) return;
      try {
        switch (kind) {
          case 'key':
            // A short, soft click; alternating pitch keeps fast typing from sounding mechanical.
            flip = !flip;
            synth.noise(0.028, 0.05, 'bandpass', flip ? 3400 : 3000, 1800);
            synth.tone('sine', flip ? 1500 : 1380, 900, 0.03, 0.012);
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
        }
      } catch {
        // A failing sound must never interrupt typing.
      }
    },
    setVolume: synth.setVolume,
    setMuted: synth.setMuted,
    get volume() {
      return synth.volume;
    },
    get muted() {
      return synth.muted;
    },
    dispose: synth.dispose,
  };
}
