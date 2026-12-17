// FlowMode.tsx — Flow mode: maps settings.modePrefs to a PracticeConfig.
import { useCallback, useMemo } from 'react';
import { PracticeView } from '@rafale/ui';
import type { KeyboardEngine, ModePrefs, Translator, TypingSfxKind } from '@rafale/ui';
import type { PracticeConfig } from '@rafale/core';
import { practiceLanguages } from '../practice-data';

export interface FlowModeProps {
  prefs: ModePrefs;
  onChangePrefs: (patch: Partial<ModePrefs>) => void;
  keyboard: KeyboardEngine;
  onFocusChange: (focused: boolean) => void;
  onSound: (kind: TypingSfxKind) => void;
  t: Translator;
  autoFocusOnMount?: boolean;
}

export function FlowMode({
  prefs,
  onChangePrefs,
  keyboard,
  onFocusChange,
  onSound,
  t,
  autoFocusOnMount = true,
}: FlowModeProps) {
  const config = useMemo<PracticeConfig>(
    () => ({
      mode: prefs.practiceMode,
      durationSec: prefs.practiceDuration,
      wordCount: prefs.practiceWords,
      punctuation: prefs.punctuation,
      numbers: prefs.numbers,
      wordSet: prefs.practiceWordSet,
    }),
    [
      prefs.practiceMode,
      prefs.practiceDuration,
      prefs.practiceWords,
      prefs.punctuation,
      prefs.numbers,
      prefs.practiceWordSet,
    ],
  );

  const onConfigChange = useCallback(
    (patch: Partial<PracticeConfig>) => {
      const next: Partial<ModePrefs> = {};
      if (patch.mode !== undefined) next.practiceMode = patch.mode;
      if (patch.durationSec !== undefined) next.practiceDuration = patch.durationSec;
      if (patch.wordCount !== undefined) next.practiceWords = patch.wordCount;
      if (patch.punctuation !== undefined) next.punctuation = patch.punctuation;
      if (patch.numbers !== undefined) next.numbers = patch.numbers;
      if (patch.wordSet !== undefined) next.practiceWordSet = patch.wordSet;
      if (Object.keys(next).length > 0) onChangePrefs(next);
    },
    [onChangePrefs],
  );

  const onLanguageChange = useCallback(
    (language: string) => onChangePrefs({ practiceLanguage: language }),
    [onChangePrefs],
  );

  return (
    <PracticeView
      sources={practiceLanguages}
      language={prefs.practiceLanguage}
      onLanguageChange={onLanguageChange}
      config={config}
      onConfigChange={onConfigChange}
      layout={keyboard.layout}
      geometry={keyboard.geometry}
      focusMode={prefs.focusMode}
      onFocusChange={onFocusChange}
      onSound={onSound}
      t={t}
      autoFocusOnMount={autoFocusOnMount}
    />
  );
}
