// useSettings.ts — settings state with localStorage persistence.
import { useCallback, useState } from 'react';
import { defaultSettings, loadSettings, saveSettings } from '../settings';
import type { AppSettings } from '../settings';

export function useSettings(): [AppSettings, (patch: Partial<AppSettings>) => void, () => void] {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const update = useCallback((patch: Partial<AppSettings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);
  const reset = useCallback(() => {
    const next = defaultSettings();
    setSettings(next);
    saveSettings(next);
  }, []);
  return [settings, update, reset];
}
