// ZenMode.tsx — Zen: endless words of the chosen language or your own text, and a quiet record
// of each sitting.
import { useCallback, useMemo } from 'react';
import { ZEN_TRACK, ZenView, historyStore, recordSession } from '@rafale/ui';
import type {
  KeyboardEngine,
  KeySoundProfile,
  KeyVariant,
  ModePrefs,
  Translator,
  TypingSfxKind,
  ZenSummary,
} from '@rafale/ui';
import { practiceLanguages } from '../practice-data';
import type { CustomLesson } from './TrainingMode';

export interface ZenModeProps {
  prefs: ModePrefs;
  onChangePrefs: (patch: Partial<ModePrefs>) => void;
  keyboard: KeyboardEngine;
  soundProfile: KeySoundProfile;
  onSoundProfile: (profile: KeySoundProfile) => void;
  onFocusChange: (focused: boolean) => void;
  onSound: (kind: TypingSfxKind, variant?: KeyVariant) => void;
  t: Translator;
  blocked: boolean;
  autoFocusOnMount: boolean;
  custom: CustomLesson | null;
  onClearCustom: () => void;
}

export function ZenMode({
  prefs,
  onChangePrefs,
  keyboard,
  soundProfile,
  onSoundProfile,
  onFocusChange,
  onSound,
  t,
  blocked,
  autoFocusOnMount,
  custom,
  onClearCustom,
}: ZenModeProps) {
  const language = practiceLanguages.find((l) => l.id === prefs.zenLanguage) ?? practiceLanguages[0]!;
  const words = useMemo(() => language.source.commonWords ?? language.source.words, [language]);

  const onFinished = useCallback(
    (summary: ZenSummary) => {
      recordSession(historyStore(), {
        mode: 'zen',
        track: ZEN_TRACK,
        layoutId: keyboard.layout.id,
        startedAt: Date.now() - summary.activeMs,
        durationMs: summary.activeMs,
        wpm: summary.wpm,
        accuracy: summary.accuracy,
        chars: summary.correct,
        errors: summary.keystrokes - summary.correct,
      });
    },
    [keyboard.layout.id],
  );

  return (
    <ZenView
      words={words}
      custom={custom}
      onClearCustom={onClearCustom}
      layout={keyboard.layout}
      t={t}
      onSound={onSound}
      soundProfile={soundProfile}
      onSoundProfile={onSoundProfile}
      languages={practiceLanguages.map((l) => ({ id: l.id, label: l.label }))}
      language={language.id}
      onLanguageChange={(id) => onChangePrefs({ zenLanguage: id })}
      onFinished={onFinished}
      onFocusChange={onFocusChange}
      blocked={blocked}
      autoFocusOnMount={autoFocusOnMount}
    />
  );
}
