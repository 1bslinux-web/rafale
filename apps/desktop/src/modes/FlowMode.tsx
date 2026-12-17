// FlowMode.tsx — Flow mode: maps settings.modePrefs (or a text from the copy desk) to a
// PracticeConfig, races the ghost of the best run on the same settings and records each test.
import { useCallback, useMemo } from 'react';
import { readGhost } from '@rafale/core';
import type { PracticeConfig, PracticeSnapshot } from '@rafale/core';
import { PracticeView, flowTrack, historyStore, recordSession, useHistory } from '@rafale/ui';
import type {
  KeyboardEngine,
  KeyVariant,
  ModePrefs,
  PracticeFinishInfo,
  Translator,
  TypingSfxKind,
} from '@rafale/ui';
import { practiceLanguages } from '../practice-data';
import type { CustomLesson } from './TrainingMode';

export interface FlowModeProps {
  prefs: ModePrefs;
  onChangePrefs: (patch: Partial<ModePrefs>) => void;
  keyboard: KeyboardEngine;
  onFocusChange: (focused: boolean) => void;
  onSound: (kind: TypingSfxKind, variant?: KeyVariant) => void;
  t: Translator;
  autoFocusOnMount?: boolean;
  ghostEnabled: boolean;
  custom: CustomLesson | null;
  onClearCustom: () => void;
}

export function FlowMode({
  prefs,
  onChangePrefs,
  keyboard,
  onFocusChange,
  onSound,
  t,
  autoFocusOnMount = true,
  ghostEnabled,
  custom,
  onClearCustom,
}: FlowModeProps) {
  const history = useHistory();
  const config = useMemo<PracticeConfig>(
    () =>
      custom !== null
        ? { mode: 'custom', customText: custom.text }
        : {
            mode: prefs.practiceMode,
            durationSec: prefs.practiceDuration,
            wordCount: prefs.practiceWords,
            punctuation: prefs.punctuation,
            numbers: prefs.numbers,
            wordSet: prefs.practiceWordSet,
          },
    [
      custom,
      prefs.practiceMode,
      prefs.practiceDuration,
      prefs.practiceWords,
      prefs.punctuation,
      prefs.numbers,
      prefs.practiceWordSet,
    ],
  );
  const track = flowTrack(prefs.practiceLanguage, config);
  const ghost = useMemo(
    () => (ghostEnabled ? (readGhost(history, track) ?? null) : null),
    // Read when the track changes; a new best does not swap the ghost under a running test.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ghostEnabled, track, history.sessions.length],
  );

  const onConfigChange = useCallback(
    (patch: Partial<PracticeConfig>) => {
      const next: Partial<ModePrefs> = {};
      if (patch.mode !== undefined && patch.mode !== 'custom') next.practiceMode = patch.mode;
      if (patch.durationSec !== undefined) next.practiceDuration = patch.durationSec;
      if (patch.wordCount !== undefined) next.practiceWords = patch.wordCount;
      if (patch.punctuation !== undefined) next.punctuation = patch.punctuation;
      if (patch.numbers !== undefined) next.numbers = patch.numbers;
      if (patch.wordSet !== undefined) next.practiceWordSet = patch.wordSet;
      if (patch.mode !== undefined && custom !== null) onClearCustom();
      if (Object.keys(next).length > 0) onChangePrefs(next);
    },
    [onChangePrefs, custom, onClearCustom],
  );

  const onLanguageChange = useCallback(
    (language: string) => onChangePrefs({ practiceLanguage: language }),
    [onChangePrefs],
  );

  const onFinished = useCallback(
    (snapshot: PracticeSnapshot): PracticeFinishInfo => {
      const { stats } = snapshot;
      const result = recordSession(historyStore(), {
        mode: 'flow',
        track,
        layoutId: keyboard.layout.id,
        startedAt: Date.now() - stats.elapsedMs,
        durationMs: stats.elapsedMs,
        wpm: stats.wpm,
        accuracy: stats.accuracy,
        chars: stats.correctChars,
        errors: stats.wrongChars,
        keystrokes: snapshot.keystrokes,
        ghost: true,
      });
      return {
        ...(result.previousBest !== undefined ? { previousBest: result.previousBest } : {}),
        isBest: result.isBest,
      };
    },
    [track, keyboard.layout.id],
  );

  return (
    <main className="rf-main rf-main-flow">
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
        ghost={ghost}
        onFinished={onFinished}
        {...(custom !== null ? { customTitle: custom.title } : {})}
        onClearCustom={onClearCustom}
      />
    </main>
  );
}
