// storeFiles.ts — the documents the desktop app keeps as files under its app config folder.
// The Rust side accepts exactly these names (apps/desktop/src-tauri/src/commands.rs) and
// writes each one as <name>.json.
import {
  ARCADE_BEST_KEY,
  HISTORY_BACKUP_KEY,
  HISTORY_KEY,
  STORAGE_KEY,
  TEXTS_KEY,
  isHistoryDocument,
  isRecordDocument,
  isTextsDocument,
} from '@rafale/ui';
import type { StoreFile } from '@rafale/ui';

export const STORE_FILES: readonly StoreFile[] = [
  { key: STORAGE_KEY, name: 'settings', accepts: isRecordDocument },
  { key: HISTORY_KEY, name: 'history', accepts: isHistoryDocument },
  { key: HISTORY_BACKUP_KEY, name: 'history-corrupt' },
  { key: TEXTS_KEY, name: 'texts', accepts: isTextsDocument },
  { key: ARCADE_BEST_KEY, name: 'arcade-best', accepts: isRecordDocument },
];
