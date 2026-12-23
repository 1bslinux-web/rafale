// FlowMode.tsx — Flow mode: maps settings.modePrefs (or a text from the copy desk) to a
// PracticeConfig, races the ghost of the best run on the same settings and records each test.
import { useCallback, useMemo } from 'react';
import { readGhost } from '@rafale/core';
import type { PracticeConfig, PracticeSnapshot } from '@rafale/core';
import { EMPTY_PRACTICE_SOURCE, PracticeView, flowTrack, historyStore, recordSession, useHistory } from '@rafale/ui';
import type {
  KeyboardEngine,
  KeyVariant,
  ModePrefs,
  PracticeFinishInfo,
  PracticeLanguageSource,
  SpeedUnit,
  Translator,
  TypingSfxKind,
} from '@rafale/ui';
import { practiceLanguageList, usePracticeLanguage } from '../practice-data';
import type { CustomLesson } from './TrainingMode';

export interface FlowModeProps {
  prefs: ModePrefs;
  onChangePrefs: (patch: Partial<ModePrefs>) => void;
  keyboard: KeyboardEngine;
  speedUnit: SpeedUnit;
  metronomeWpm?: number;
  onFocusChange: (focused: boolean) => void;
  onSound: (kind: TypingSfxKind, variant?: KeyVariant) => void;
  t: Translator;
  blocked?: boolean;
  autoFocusOnMount?: boolean;
  ghostEnabled: boolean;
  custom: CustomLesson | null;
  onClearCustom: () => void;
}

export function FlowMode({
  prefs,
  onChangePrefs,
  keyboard,
  speedUnit,
  metronomeWpm = 0,
  onFocusChange,
  onSound,
  t,
  blocked = false,
  autoFocusOnMount = true,
  ghostEnabled,
  custom,
  onClearCustom,
}: FlowModeProps) {
  const history = useHistory();
  const activeLanguage = usePracticeLanguage(prefs.practiceLanguage);
  const sources = useMemo<PracticeLanguageSource[]>(
    () =>
      practiceLanguageList.map((entry) =>
        activeLanguage !== null && entry.id === activeLanguage.id
          ? activeLanguage
          : { id: entry.id, label: entry.label, source: EMPTY_PRACTICE_SOURCE },
      ),
    [activeLanguage],
  );
  const config = useMemo<PracticeConfig>(
    () =>
      custom !== null
        ? { mode: 'custom', customText: custom.text, customKind: custom.kind }
        : {
            mode: prefs.practiceMode,
            durationSec: prefs.practiceDuration,
            wordCount: prefs.practiceWords,
            punctuation: prefs.punctuation,
            numbers: prefs.numbers,
            wordSet: prefs.practiceWordSet,
            codeLanguage: prefs.codeLanguage,
          },
    [
      custom,
      prefs.practiceMode,
      prefs.practiceDuration,
      prefs.practiceWords,
      prefs.punctuation,
      prefs.numbers,
      prefs.practiceWordSet,
      prefs.codeLanguage,
    ],
  );
  const trackForSnapshot = useCallback(
    (snapshot: PracticeSnapshot) =>
      flowTrack(prefs.practiceLanguage, snapshot.config, {
        layoutId: keyboard.layout.id,
        ...(snapshot.quote !== undefined ? { quoteId: snapshot.quote.id } : {}),
        ...(snapshot.code !== undefined ? { codeId: snapshot.code.id } : {}),
      }),
    [prefs.practiceLanguage, keyboard.layout.id],
  );
  const baseTrack = flowTrack(prefs.practiceLanguage, config, { layoutId: keyboard.layout.id });
  const ghost = useMemo(
    () => (ghostEnabled ? (readGhost(history, baseTrack) ?? null) : null),
    // Read when the track changes; a new best does not swap the ghost under a running test.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ghostEnabled, baseTrack, history.sessions.length],
  );
  const ghostFor = useCallback(
    (snapshot: PracticeSnapshot) => {
      if (!ghostEnabled) return null;
      const tKey = trackForSnapshot(snapshot);
      return readGhost(history, tKey) ?? null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ghostEnabled, trackForSnapshot, history.sessions.length],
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
      if (patch.codeLanguage !== undefined) next.codeLanguage = patch.codeLanguage;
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
        track: trackForSnapshot(snapshot),
        layoutId: keyboard.layout.id,
        startedAt: Date.now() - stats.elapsedMs,
        durationMs: stats.elapsedMs,
        wpm: stats.wpm,
        accuracy: stats.accuracy,
        chars: stats.correctChars,
        errors: stats.wrongChars + stats.extraChars,
        keystrokes: snapshot.keystrokes,
        ghost: true,
      });
      return {
        ...(result.previousBest !== undefined ? { previousBest: result.previousBest } : {}),
        isBest: result.isBest,
      };
    },
    [trackForSnapshot, keyboard.layout.id],
  );

  if (activeLanguage === null) {
    return (
      <main className="rf-main rf-main-flow">
        <div className="rf-loading" role="status">
          {t('Loading…')}
        </div>
      </main>
    );
  }

  return (
    <main className="rf-main rf-main-flow">
      <PracticeView
        sources={sources}
        language={prefs.practiceLanguage}
        onLanguageChange={onLanguageChange}
        config={config}
        onConfigChange={onConfigChange}
        layout={keyboard.layout}
        geometry={keyboard.geometry}
        speedUnit={speedUnit}
        focusMode={prefs.focusMode}
        metronomeWpm={metronomeWpm}
        onFocusChange={onFocusChange}
        onSound={onSound}
        t={t}
        blocked={blocked}
        autoFocusOnMount={autoFocusOnMount}
        ghost={ghost}
        ghostFor={ghostFor}
        onFinished={onFinished}
        {...(custom !== null ? { customTitle: custom.title } : {})}
        onClearCustom={onClearCustom}
      />
    </main>
  );
}
