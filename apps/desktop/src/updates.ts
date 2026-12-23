// updates.ts — the desktop side of the in-app updater. The Settings panel receives three
// plain functions; the plugin's Update handle stays in this module.
//
// The release workflow publishes `latest.json` and the signed NSIS installer on the project's
// GitHub releases; `tauri.conf.json` points the updater at `releases/latest/download/latest.json`
// and holds the minisign public key. App data lives in the app config folder (not next to the
// installed program), so an update replaces the program files only.
import { check, type Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { flushAppStorage, type UpdateInfo } from '@rafale/ui';

let pending: Update | null = null;

/** Asks the configured endpoint whether a newer version exists. */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  if (pending !== null) {
    const previous = pending;
    pending = null;
    await previous.close().catch(() => {});
  }
  const update = await check();
  if (update === null) return null;
  pending = update;
  return { version: update.version, notes: update.body, date: update.date };
}

/**
 * Downloads the update and starts its installer. Pending settings/history writes are flushed
 * before the installer can close the app (on Windows the plugin exits right after launching it).
 */
export async function installUpdate(
  info: UpdateInfo,
  onProgress: (fraction: number | null) => void,
): Promise<void> {
  if (pending === null || pending.version !== info.version) {
    if (pending !== null) {
      const previous = pending;
      pending = null;
      await previous.close().catch(() => {});
    }
    pending = await check();
    if (pending === null || pending.version !== info.version) {
      throw new Error('the update is no longer offered');
    }
  }
  const update = pending;
  await flushAppStorage();
  let total = 0;
  let received = 0;
  try {
    await update.downloadAndInstall((event) => {
      if (event.event === 'Started') {
        total = event.data.contentLength ?? 0;
        onProgress(null);
      } else if (event.event === 'Progress') {
        received += event.data.chunkLength;
        onProgress(total > 0 ? Math.min(1, received / total) : null);
      } else {
        onProgress(1);
      }
    });
  } catch (error) {
    pending = null;
    await update.close().catch(() => {});
    throw error;
  }
  pending = null;
}

/** Starts the app again into the installed version (macOS/Linux; Windows restarts itself). */
export async function restartApp(): Promise<void> {
  await relaunch();
}
