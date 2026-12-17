// ArcadeMode.tsx — Space Defense: start menu settings (difficulty, game mode, language,
// word set, symbol waves, hints), best score storage and the shared engine/sound/keyboard wiring.
import { useCallback, useMemo, useState } from 'react';
import type { ArcadeSnapshot } from '@rafale/core';
import {
  ArcadeGame,
  Segmented,
  arcadeBestId,
  arcadeTrack,
  getArcadeBest,
  historyStore,
  loadArcadeBest,
  recordArcadeScore,
  recordSession,
} from '@rafale/ui';
import type { ArcadeBestTable, KeyboardEngine, ModePrefs, Translator } from '@rafale/ui';
import { practiceLanguages } from '../practice-data';

export interface ArcadeModeProps {
  prefs: ModePrefs;
  onChangePrefs: (patch: Partial<ModePrefs>) => void;
  keyboard: KeyboardEngine;
  t: Translator;
  autoFocusOnMount?: boolean;
  volume?: number;
  muted?: boolean;
  onToggleMute?: () => void;
}

export function ArcadeMode({
  prefs,
  onChangePrefs,
  keyboard,
  t,
  autoFocusOnMount = true,
  volume,
  muted,
  onToggleMute,
}: ArcadeModeProps) {
  const language =
    practiceLanguages.find((l) => l.id === prefs.practiceLanguage) ?? practiceLanguages[0]!;
  const words = useMemo(
    () =>
      prefs.practiceWordSet === 'extended'
        ? language.source.words
        : language.source.commonWords ?? language.source.words,
    [language, prefs.practiceWordSet],
  );

  const [bestTable, setBestTable] = useState<ArcadeBestTable>(() => loadArcadeBest());
  const bestId = arcadeBestId(prefs.arcadeGameMode, prefs.arcadeDifficulty);
  const bestScore = getArcadeBest(bestTable, bestId);
  const handleGameEnd = useCallback(
    (score: number, snap: ArcadeSnapshot) => {
      const result = recordArcadeScore(bestId, score);
      if (result.isRecord) setBestTable(result.table);
      if (snap.correctKeys + snap.wrongKeys === 0) return;
      recordSession(historyStore(), {
        mode: 'arcade',
        track: arcadeTrack(prefs.arcadeDifficulty, prefs.arcadeGameMode),
        layoutId: keyboard.layout.id,
        startedAt: Date.now() - snap.elapsedMs,
        durationMs: snap.elapsedMs,
        wpm: snap.wpm,
        accuracy: snap.accuracy,
        chars: snap.correctKeys,
        errors: snap.wrongKeys,
        score,
      });
    },
    [bestId, prefs.arcadeDifficulty, prefs.arcadeGameMode, keyboard.layout.id],
  );

  const menu = (
    <>
      <div className="rf-arcade-menu-row">
        <span className="rf-arcade-menu-label">{t('Difficulty')}</span>
        <Segmented
          ariaLabel={t('Difficulty')}
          value={prefs.arcadeDifficulty}
          onChange={(value) => onChangePrefs({ arcadeDifficulty: value })}
          options={[
            { id: 'easy', label: t('Easy') },
            { id: 'normal', label: t('Normal') },
            { id: 'hard', label: t('Hard') },
          ]}
        />
      </div>
      <div className="rf-arcade-menu-row">
        <span className="rf-arcade-menu-label">{t('Game mode')}</span>
        <Segmented
          ariaLabel={t('Game mode')}
          value={prefs.arcadeGameMode}
          onChange={(value) => onChangePrefs({ arcadeGameMode: value })}
          options={[
            { id: 'campaign', label: t('Campaign') },
            { id: 'endless', label: t('Endless') },
          ]}
        />
      </div>
      <div className="rf-arcade-config" aria-label={t('Arcade settings')}>
        <label>
          {t('Language')}
          <select
            className="rf-select"
            aria-label={t('Arcade language')}
            value={prefs.practiceLanguage}
            onChange={(e) => onChangePrefs({ practiceLanguage: e.target.value })}
          >
            {practiceLanguages.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <div className="rf-arcade-config-group" role="group" aria-label={t('Arcade options')}>
          <button
            type="button"
            className={`rf-chip${prefs.practiceWordSet === 'common' ? ' is-active' : ''}`}
            aria-pressed={prefs.practiceWordSet === 'common'}
            onClick={() => onChangePrefs({ practiceWordSet: 'common' })}
          >
            {t('Common')}
          </button>
          <button
            type="button"
            className={`rf-chip${prefs.practiceWordSet === 'extended' ? ' is-active' : ''}`}
            aria-pressed={prefs.practiceWordSet === 'extended'}
            onClick={() => onChangePrefs({ practiceWordSet: 'extended' })}
          >
            {t('Extended')}
          </button>
          <button
            type="button"
            className={`rf-chip${prefs.arcadeSymbolWaves ? ' is-active' : ''}`}
            aria-pressed={prefs.arcadeSymbolWaves}
            onClick={() => onChangePrefs({ arcadeSymbolWaves: !prefs.arcadeSymbolWaves })}
          >
            {t('Symbol waves')}
          </button>
          <button
            type="button"
            className={`rf-chip${prefs.arcadeHints ? ' is-active' : ''}`}
            aria-pressed={prefs.arcadeHints}
            onClick={() => onChangePrefs({ arcadeHints: !prefs.arcadeHints })}
          >
            {t('Hints')}
          </button>
        </div>
      </div>
    </>
  );

  return (
    <main className="rf-main rf-main-arcade">
    <div className="rf-arcade-mode">
      <ArcadeGame
        words={words}
        symbolWaves={prefs.arcadeSymbolWaves}
        hints={prefs.arcadeHints}
        difficulty={prefs.arcadeDifficulty}
        gameMode={prefs.arcadeGameMode}
        layout={keyboard.layout}
        geometry={keyboard.geometry}
        t={t}
        autoFocusOnMount={autoFocusOnMount}
        bestScore={bestScore}
        onGameEnd={handleGameEnd}
        menu={menu}
        {...(volume !== undefined ? { volume } : {})}
        {...(muted !== undefined ? { muted } : {})}
        {...(onToggleMute !== undefined ? { onToggleMute } : {})}
      />
    </div>
    </main>
  );
}
