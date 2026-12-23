// ZenMode.tsx — Zen: endless words of the chosen language or your own text, and a quiet record
// of each sitting.
import { useCallback, useMemo } from 'react';
import { ZEN_TRACK, ZenView, historyStore, recordSession, typeableWords } from '@rafale/ui';
import type {
  KeyboardEngine,
  KeySoundProfile,
  KeyVariant,
  ModePrefs,
  SpeedUnit,
  Translator,
  TypingSfxKind,
  ZenSummary,
} from '@rafale/ui';
import { practiceLanguageList, usePracticeLanguage } from '../practice-data';
import type { CustomLesson } from './TrainingMode';

export interface ZenModeProps {
  prefs: ModePrefs;
  onChangePrefs: (patch: Partial<ModePrefs>) => void;
  keyboard: KeyboardEngine;
  speedUnit: SpeedUnit;
  metronomeWpm?: number;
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
  speedUnit,
  metronomeWpm = 0,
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
  const language = usePracticeLanguage(prefs.zenLanguage);
  const words = useMemo(() => {
    if (language === null) return [];
    const base =
      prefs.zenWordSet === 'extended'
        ? language.source.words
        : (language.source.commonWords ?? language.source.words);
    const filtered = typeableWords(keyboard.layout, base);
    return filtered.length > 0 ? filtered : base;
  }, [language, prefs.zenWordSet, keyboard.layout]);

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

  if (language === null) {
    return (
      <main className="rf-main rf-main-zen">
        <div className="rf-loading" role="status">
          {t('Loading…')}
        </div>
      </main>
    );
  }

  return (
    <ZenView
      words={words}
      custom={custom}
      onClearCustom={onClearCustom}
      layout={keyboard.layout}
      t={t}
      speedUnit={speedUnit}
      focusMode={prefs.focusMode}
      metronomeWpm={metronomeWpm}
      wordSet={prefs.zenWordSet}
      onWordSetChange={(zenWordSet) => onChangePrefs({ zenWordSet })}
      onSound={onSound}
      soundProfile={soundProfile}
      onSoundProfile={onSoundProfile}
      languages={practiceLanguageList}
      language={language.id}
      onLanguageChange={(id) => onChangePrefs({ zenLanguage: id })}
      onFinished={onFinished}
      onFocusChange={onFocusChange}
      blocked={blocked}
      autoFocusOnMount={autoFocusOnMount}
    />
  );
}
