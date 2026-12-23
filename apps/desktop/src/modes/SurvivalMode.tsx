// SurvivalMode.tsx — Survival: picks the words of the chosen language, shows the best score of
// that language and records every round.
import { useCallback, useMemo } from 'react';
import type { SurvivalSnapshot } from '@rafale/core';
import { SurvivalView, historyStore, recordSession, survivalTrack, typeableWords, useHistory } from '@rafale/ui';
import type { EffectsMode, KeyboardEngine, KeyVariant, ModePrefs, SpeedUnit, SurvivalFinishInfo, Translator, TypingSfxKind } from '@rafale/ui';
import { practiceLanguageList, usePracticeLanguage } from '../practice-data';

export interface SurvivalModeProps {
  prefs: ModePrefs;
  onChangePrefs: (patch: Partial<ModePrefs>) => void;
  keyboard: KeyboardEngine;
  speedUnit: SpeedUnit;
  effects: EffectsMode;
  onFocusChange: (focused: boolean) => void;
  onSound: (kind: TypingSfxKind, variant?: KeyVariant, level?: number) => void;
  t: Translator;
  blocked: boolean;
  autoFocusOnMount: boolean;
}

export function SurvivalMode({
  prefs,
  onChangePrefs,
  keyboard,
  speedUnit,
  effects,
  onFocusChange,
  onSound,
  t,
  blocked,
  autoFocusOnMount,
}: SurvivalModeProps) {
  const history = useHistory();
  const language = usePracticeLanguage(prefs.survivalLanguage);
  const words = useMemo(() => {
    if (language === null) return [];
    const base =
      prefs.survivalWordSet === 'extended'
        ? language.source.words
        : (language.source.commonWords ?? language.source.words);
    const filtered = typeableWords(keyboard.layout, base);
    return filtered.length > 0 ? filtered : base;
  }, [language, prefs.survivalWordSet, keyboard.layout]);
  const track = survivalTrack(language?.id ?? prefs.survivalLanguage);
  const best = history.bests[track];

  const onFinished = useCallback(
    (snap: SurvivalSnapshot): SurvivalFinishInfo => {
      const correct = snap.keystrokes.filter((k) => k.ok).length;
      const result = recordSession(historyStore(), {
        mode: 'survival',
        track,
        layoutId: keyboard.layout.id,
        startedAt: Date.now() - snap.elapsedMs,
        durationMs: snap.elapsedMs,
        wpm: snap.wpm,
        accuracy: snap.accuracy,
        chars: correct,
        errors: snap.errors,
        score: snap.cleanWords,
        keystrokes: snap.keystrokes,
      });
      return {
        ...(result.previousBest !== undefined ? { previousBest: result.previousBest } : {}),
        isBest: result.isBest,
      };
    },
    [track, keyboard.layout.id],
  );

  if (language === null) {
    return (
      <main className="rf-main rf-main-survival">
        <div className="rf-loading" role="status">
          {t('Loading…')}
        </div>
      </main>
    );
  }

  return (
    <SurvivalView
      words={words}
      layout={keyboard.layout}
      t={t}
      speedUnit={speedUnit}
      focusMode={prefs.focusMode}
      wordSet={prefs.survivalWordSet}
      onWordSetChange={(survivalWordSet) => onChangePrefs({ survivalWordSet })}
      effects={effects}
      {...(best !== undefined ? { best } : {})}
      languages={practiceLanguageList}
      language={language.id}
      onLanguageChange={(id) => onChangePrefs({ survivalLanguage: id })}
      onSound={onSound}
      onFinished={onFinished}
      onFocusChange={onFocusChange}
      blocked={blocked}
      autoFocusOnMount={autoFocusOnMount}
    />
  );
}
