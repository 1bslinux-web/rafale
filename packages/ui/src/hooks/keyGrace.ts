// keyGrace.ts — a result screen can open in the middle of a word, so its shortcuts only answer
// once the typist has stopped: a key counts after a quiet pause, and every key restarts the pause.
export const RESULT_KEY_GRACE_MS = 600;

export interface KeyGrace {
  /** The screen has just opened. */
  restart(): void;
  /** Registers a key press; true when the pause before it was long enough. */
  press(): boolean;
}

export function createKeyGrace(now: () => number = () => performance.now()): KeyGrace {
  let last = now();
  return {
    restart() {
      last = now();
    },
    press() {
      const at = now();
      const quiet = at - last >= RESULT_KEY_GRACE_MS;
      last = at;
      return quiet;
    },
  };
}

/** The keys that leave a result screen (Space through the focused button). */
export function isResultKey(key: string): boolean {
  return key === ' ' || key === 'Enter' || key === 'Escape' || key === 'r' || key === 'R';
}
