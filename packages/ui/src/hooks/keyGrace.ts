// keyGrace.ts — a result screen can open in the middle of a word, so its shortcuts only answer
// once the typist has stopped: every key restarts the pause, and after one full pause the screen
// answers every key (so Tab then Enter works at any speed).
export const RESULT_KEY_GRACE_MS = 600;

export interface KeyGrace {
  /** The screen has just opened. */
  restart(): void;
  /** Registers a key press; true once a long enough pause has passed. */
  press(): boolean;
}

export function createKeyGrace(now: () => number = () => performance.now()): KeyGrace {
  let last = now();
  let armed = false;
  return {
    restart() {
      last = now();
      armed = false;
    },
    press() {
      const at = now();
      armed ||= at - last >= RESULT_KEY_GRACE_MS;
      last = at;
      return armed;
    },
  };
}

/** The keys that leave a result screen (Space through the focused button). */
export function isResultKey(key: string): boolean {
  return key === ' ' || key === 'Enter' || key === 'Escape' || key === 'r' || key === 'R';
}
