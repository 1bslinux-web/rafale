// ProgressMode.tsx — Progress: the history of this computer, with export (a JSON file), import
// and clear.
import { useCallback } from 'react';
import type { Curriculum } from '@rafale/core';
import {
  ProgressView,
  clearArcadeBest,
  historyStore,
  loadArcadeBest,
  normalizeArcadeBest,
  saveArcadeBest,
  useHistory,
} from '@rafale/ui';
import type { KeyboardEngine, LessonRef, SpeedUnit, Translator } from '@rafale/ui';

export interface ProgressModeProps {
  keyboard: KeyboardEngine;
  curriculum: Curriculum;
  speedUnit: SpeedUnit;
  locale: string;
  t: Translator;
  onOpenLesson: (ref: LessonRef) => void;
  /** Starts a lesson from the weakest keys of the Progress heatmap. */
  onPracticeWeakKeys?: (characters: readonly string[]) => void;
  /** Starts a lesson from the weakest bigrams. */
  onPracticeWeakBigrams?: (bigrams: readonly string[]) => void;
  dailyGoalMin?: number;
}

export function ProgressMode({
  keyboard,
  curriculum,
  speedUnit,
  locale,
  t,
  onOpenLesson,
  onPracticeWeakKeys,
  onPracticeWeakBigrams,
  dailyGoalMin,
}: ProgressModeProps) {
  const history = useHistory();
  const onExport = useCallback(() => {
    const arcadeBest = loadArcadeBest();
    const payload =
      Object.keys(arcadeBest).length > 0
        ? JSON.stringify({ ...historyStore().get(), arcadeBest }, null, 1)
        : historyStore().exportJson();
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rafale-history-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);
  const onImport = useCallback((json: string): boolean => {
    const ok = historyStore().importJson(json);
    if (!ok) return false;
    try {
      const parsed: unknown = JSON.parse(json);
      if (typeof parsed === 'object' && parsed !== null && 'arcadeBest' in parsed) {
        saveArcadeBest(normalizeArcadeBest((parsed as { arcadeBest?: unknown }).arcadeBest));
      }
    } catch {
      // ignore arcade best parse failure after valid history import
    }
    return true;
  }, []);
  const onClear = useCallback(() => {
    historyStore().clear();
    clearArcadeBest();
  }, []);
  return (
    <ProgressView
      history={history}
      curriculum={curriculum}
      layout={keyboard.layout}
      geometry={keyboard.geometry}
      speedUnit={speedUnit}
      locale={locale}
      t={t}
      onOpenLesson={onOpenLesson}
      onPracticeWeakKeys={onPracticeWeakKeys}
      onPracticeWeakBigrams={onPracticeWeakBigrams}
      dailyGoalMin={dailyGoalMin}
      onExport={onExport}
      onImport={onImport}
      onClear={onClear}
    />
  );
}
