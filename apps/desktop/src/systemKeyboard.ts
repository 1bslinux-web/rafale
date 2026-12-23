// systemKeyboard.ts — follows the Windows keyboard layout (Win+Space) through the Rust command.
// The command returns the active layout id (KLID) of the foreground window; unknown layouts are
// ignored so the current selection stays.
import { invoke, isTauri } from '@tauri-apps/api/core';
import { layoutIdForKlid } from '@rafale/ui';
import type { LogicalLayout } from '@rafale/core';

/** Poll interval: layout switches have no reliable web event inside the WebView. */
export const POLL_MS = 1500;

/** Active Windows keyboard layout id (KLID) of the foreground window; null when unavailable. */
export async function readActiveKlid(): Promise<string | null> {
  if (!isTauri()) return null;
  try {
    return await invoke<string>('active_keyboard_layout');
  } catch {
    return null;
  }
}

/**
 * Watches the system layout (on start, on window focus and every POLL_MS) and reports each
 * switch to a catalogue layout once. Returns an unsubscribe function; a no-op outside Tauri.
 */
export function watchSystemKeyboard(
  layouts: readonly LogicalLayout[],
  onLayout: (layout: LogicalLayout) => void,
): () => void {
  if (!isTauri()) return () => {};
  let stopped = false;
  let inFlight = false;
  let focused = typeof document === 'undefined' ? true : !document.hidden;
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastKlid: string | null = null;

  const stopTimer = () => {
    if (timer !== null) {
      globalThis.clearInterval(timer);
      timer = null;
    }
  };

  const check = async (): Promise<void> => {
    if (stopped || inFlight) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    inFlight = true;
    try {
      const klid = await readActiveKlid();
      if (stopped || klid === null || klid === lastKlid) return;
      lastKlid = klid;
      const id = layoutIdForKlid(layouts, klid);
      const layout = id === null ? undefined : layouts.find((l) => l.id === id);
      if (layout !== undefined) onLayout(layout);
    } finally {
      inFlight = false;
    }
  };

  const startTimer = () => {
    if (stopped || timer !== null) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    timer = globalThis.setInterval(() => void check(), POLL_MS);
  };

  const onFocus = () => {
    focused = true;
    void check();
    startTimer();
  };
  const onBlur = () => {
    focused = false;
    stopTimer();
  };
  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      stopTimer();
    } else if (focused) {
      void check();
      startTimer();
    }
  };

  void check();
  if (focused) startTimer();
  globalThis.addEventListener('focus', onFocus);
  globalThis.addEventListener('blur', onBlur);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
  return () => {
    stopped = true;
    stopTimer();
    globalThis.removeEventListener('focus', onFocus);
    globalThis.removeEventListener('blur', onBlur);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
  };
}
