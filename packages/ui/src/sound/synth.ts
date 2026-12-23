// synth.ts — tiny Web Audio synthesizer shared by every sound effect in the app.
// Sounds are generated on the fly (no audio files). Without an AudioContext every call is a no-op.

export interface SynthOptions {
  /** Master volume, 0..1. */
  volume?: number;
  muted?: boolean;
  /** Extra scaling of the master level, so families of sounds can sit lower in the mix. */
  headroom?: number;
}

export interface Synth {
  /** Returns a running context, creating it on first use; null when audio is unavailable. */
  context(): AudioContext | null;
  tone(type: OscillatorType, from: number, to: number, duration: number, gain: number, delay?: number): void;
  noise(
    duration: number,
    gain: number,
    filterType: BiquadFilterType,
    freqFrom: number,
    freqTo: number,
    delay?: number,
  ): void;
  arpeggio(notes: readonly number[], step: number, length: number, gain: number, type?: OscillatorType): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
  readonly volume: number;
  readonly muted: boolean;
  /** True when sound is on: not muted and volume above zero. */
  readonly audible: boolean;
  dispose(): void;
}

type AudioCtor = new () => AudioContext;

function getAudioCtor(): AudioCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

interface SharedAudio {
  ctx: AudioContext;
  comp: DynamicsCompressorNode;
  makeup: GainNode;
  noiseBuffer: AudioBuffer;
  refCount: number;
}

let sharedAudio: SharedAudio | null = null;

function acquireSharedAudio(): SharedAudio | null {
  if (sharedAudio !== null) {
    sharedAudio.refCount++;
    if (sharedAudio.ctx.state === 'suspended') void sharedAudio.ctx.resume();
    return sharedAudio;
  }
  const Ctor = getAudioCtor();
  if (Ctor === null) return null;
  try {
    const ctx = new Ctor();
    // A gentle bus compressor with make-up gain: quick transients (key presses) stay punchy and
    // loud enough without clipping when many sounds overlap at speed.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 14;
    comp.ratio.value = 4;
    comp.attack.value = 0.002;
    comp.release.value = 0.12;
    const makeup = ctx.createGain();
    makeup.gain.value = 1.7;
    comp.connect(makeup);
    makeup.connect(ctx.destination);
    const length = Math.floor(ctx.sampleRate);
    const noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    // Deterministic white noise (LCG), so sounds are identical between runs.
    let seed = 0x2f6b4c1d;
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
    sharedAudio = { ctx, comp, makeup, noiseBuffer, refCount: 1 };
    return sharedAudio;
  } catch {
    return null;
  }
}

function releaseSharedAudio(audio: SharedAudio): void {
  audio.refCount = Math.max(0, audio.refCount - 1);
  if (audio.refCount === 0 && sharedAudio === audio) {
    sharedAudio = null;
    audio.comp.disconnect();
    audio.makeup.disconnect();
    void audio.ctx.close().catch(() => {});
  }
}

export function createSynth(options: SynthOptions = {}): Synth {
  let shared: SharedAudio | null = null;
  let master: GainNode | null = null;
  let volume = clamp01(options.volume ?? 0.7);
  let muted = options.muted === true;
  const headroom = options.headroom ?? 0.9;

  const masterLevel = () => (muted ? 0 : volume * headroom);

  const ensure = (): AudioContext | null => {
    if (shared !== null) {
      if (shared.ctx.state === 'suspended') void shared.ctx.resume();
      return shared.ctx;
    }
    const acquired = acquireSharedAudio();
    if (acquired === null) return null;
    try {
      const node = acquired.ctx.createGain();
      node.gain.value = masterLevel();
      node.connect(acquired.comp);
      shared = acquired;
      master = node;
      return acquired.ctx;
    } catch {
      releaseSharedAudio(acquired);
      return null;
    }
  };

  const applyLevel = () => {
    if (master === null || shared === null) return;
    const target = masterLevel();
    if (typeof master.gain.setTargetAtTime === 'function') {
      master.gain.setTargetAtTime(target, shared.ctx.currentTime, 0.015);
    } else {
      master.gain.setValueAtTime(target, shared.ctx.currentTime);
    }
  };

  const synth: Synth = {
    context: ensure,
    tone(type, from, to, duration, gain, delay = 0) {
      const ac = ensure();
      if (ac === null || master === null) return;
      const start = ac.currentTime + delay;
      const safeGain = Math.max(0.0001, gain);
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, from), start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(safeGain, start + Math.min(0.012, duration / 4));
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(amp);
      amp.connect(master);
      osc.onended = () => {
        osc.disconnect();
        amp.disconnect();
      };
      osc.start(start);
      osc.stop(start + duration + 0.03);
    },
    noise(duration, gain, filterType, freqFrom, freqTo, delay = 0) {
      const ac = ensure();
      if (ac === null || master === null || shared === null) return;
      const start = ac.currentTime + delay;
      const safeGain = Math.max(0.0001, gain);
      const src = ac.createBufferSource();
      src.buffer = shared.noiseBuffer;
      if (duration > 0.5) src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(20, freqFrom), start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), start + duration);
      const amp = ac.createGain();
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(safeGain, start + Math.min(0.002, duration / 4));
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      src.connect(filter);
      filter.connect(amp);
      amp.connect(master);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        amp.disconnect();
      };
      src.start(start, Math.random() * 0.5);
      src.stop(start + duration + 0.03);
    },
    arpeggio(notes, step, length, gain, type = 'triangle') {
      notes.forEach((f, i) => synth.tone(type, f, f * 1.002, length, gain, i * step));
    },
    setVolume(next) {
      volume = clamp01(next);
      applyLevel();
    },
    setMuted(next) {
      muted = next;
      applyLevel();
    },
    get volume() {
      return volume;
    },
    get muted() {
      return muted;
    },
    get audible() {
      return !muted && volume > 0;
    },
    dispose() {
      if (master !== null) {
        master.disconnect();
        master = null;
      }
      if (shared !== null) {
        const current = shared;
        shared = null;
        releaseSharedAudio(current);
      }
    },
  };
  return synth;
}
