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
  let lastKlid: string | null = null;
  const check = async (): Promise<void> => {
    const klid = await readActiveKlid();
    if (stopped || klid === null || klid === lastKlid) return;
    lastKlid = klid;
    const id = layoutIdForKlid(layouts, klid);
    const layout = id === null ? undefined : layouts.find((l) => l.id === id);
    if (layout !== undefined) onLayout(layout);
  };
  void check();
  const timer = globalThis.setInterval(() => void check(), POLL_MS);
  const onFocus = () => void check();
  globalThis.addEventListener('focus', onFocus);
  return () => {
    stopped = true;
    globalThis.clearInterval(timer);
    globalThis.removeEventListener('focus', onFocus);
  };
}
