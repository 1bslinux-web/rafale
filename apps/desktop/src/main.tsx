import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { loadSettings, openFileBackedStorage, reportStorageError, setAppStorage } from '@rafale/ui';
import '@rafale/ui/themes.css';
import '@rafale/ui/styles.css';
import './app.css';
import { App } from './App';
import { loadWords1k } from './practice-data';
import { STORE_FILES } from './storeFiles';

function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// On the desktop, settings, history, saved texts and arcade bests live in files under the
// app config folder (<config>/settings.json, history.json, ...). Documents that older
// versions left in localStorage are migrated once. In the browser (pnpm dev:ui) the stores
// keep using localStorage.
async function installDesktopStorage(): Promise<void> {
  if (!isTauri()) return;
  const storage = await openFileBackedStorage(
    STORE_FILES,
    {
      read: (name) => invoke<string | null>('read_store', { name }),
      write: (name, contents) => invoke<void>('write_store', { name, contents }),
      remove: (name) => invoke<void>('delete_store', { name }),
      setAside: (name) => invoke<string | null>('set_aside_store', { name }),
    },
    browserStorage(),
    (error) => {
      console.error('Rafale: could not use an app data file', error);
      reportStorageError(error);
    },
  );
  setAppStorage(storage);

  // The write queue lives in the webview: let it drain before the window is destroyed.
  // (The API destroys the window itself once this handler returns.)
  await getCurrentWindow().onCloseRequested(async () => {
    try {
      await storage.flush();
    } catch (error) {
      console.error('Rafale: could not finish saving app data', error);
    }
  });
}

function mount(): void {
  const el = document.getElementById('root');
  if (!el) throw new Error('index.html: missing #root element');
  createRoot(el).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void installDesktopStorage()
  .catch((error) => console.error('Rafale: file storage unavailable, using localStorage', error))
  .then(() => loadWords1k(loadSettings().keyboard.language).catch(() => {}))
  .finally(mount);
