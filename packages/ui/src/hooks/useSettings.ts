// useSettings.ts — settings state with app storage persistence.
import { useCallback, useRef, useState } from 'react';
import { defaultSettings, loadSettings, saveSettings } from '../settings';
import type { AppSettings } from '../settings';

export function useSettings(): [AppSettings, (patch: Partial<AppSettings>) => void, () => void] {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const update = useCallback((patch: Partial<AppSettings>) => {
    const next = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    saveSettings(next);
    setSettings(next);
  }, []);
  const reset = useCallback(() => {
    const next = defaultSettings();
    settingsRef.current = next;
    saveSettings(next);
    setSettings(next);
  }, []);
  return [settings, update, reset];
}
