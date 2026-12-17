// SurvivalMode.tsx — Survival: picks the words of the chosen language, shows the best score of
// that language and records every round.
import { useCallback, useMemo } from 'react';
import type { SurvivalSnapshot } from '@rafale/core';
import { SurvivalView, historyStore, recordSession, survivalTrack, useHistory } from '@rafale/ui';
import type { EffectsMode, KeyboardEngine, KeyVariant, ModePrefs, SurvivalFinishInfo, Translator, TypingSfxKind } from '@rafale/ui';
import { practiceLanguages } from '../practice-data';

export interface SurvivalModeProps {
  prefs: ModePrefs;
  onChangePrefs: (patch: Partial<ModePrefs>) => void;
  keyboard: KeyboardEngine;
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
  effects,
  onFocusChange,
  onSound,
  t,
  blocked,
  autoFocusOnMount,
}: SurvivalModeProps) {
  const history = useHistory();
  const language = practiceLanguages.find((l) => l.id === prefs.survivalLanguage) ?? practiceLanguages[0]!;
  const words = useMemo(() => language.source.commonWords ?? language.source.words, [language]);
  const track = survivalTrack(language.id);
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

  return (
    <SurvivalView
      words={words}
      layout={keyboard.layout}
      t={t}
      effects={effects}
      {...(best !== undefined ? { best } : {})}
      languages={practiceLanguages.map((l) => ({ id: l.id, label: l.label }))}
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
