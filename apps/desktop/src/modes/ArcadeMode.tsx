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
  typeableWords,
} from '@rafale/ui';
import type { ArcadeBestTable, KeyboardEngine, ModePrefs, SpeedUnit, Translator } from '@rafale/ui';
import { practiceLanguageList, usePracticeLanguage } from '../practice-data';

export interface ArcadeModeProps {
  prefs: ModePrefs;
  onChangePrefs: (patch: Partial<ModePrefs>) => void;
  keyboard: KeyboardEngine;
  speedUnit: SpeedUnit;
  t: Translator;
  blocked?: boolean;
  autoFocusOnMount?: boolean;
  volume?: number;
  muted?: boolean;
  onToggleMute?: () => void;
}

export function ArcadeMode({
  prefs,
  onChangePrefs,
  keyboard,
  speedUnit,
  t,
  blocked = false,
  autoFocusOnMount = true,
  volume,
  muted,
  onToggleMute,
}: ArcadeModeProps) {
  const language = usePracticeLanguage(prefs.arcadeLanguage);
  const words = useMemo(() => {
    if (language === null) return [];
    const base =
      prefs.arcadeWordSet === 'extended'
        ? language.source.words
        : language.source.commonWords ?? language.source.words;
    const filtered = typeableWords(keyboard.layout, base);
    return filtered.length > 0 ? filtered : base;
  }, [language, prefs.arcadeWordSet, keyboard.layout]);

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
        track: arcadeTrack(prefs.arcadeDifficulty, prefs.arcadeGameMode, {
          language: language?.id ?? prefs.arcadeLanguage,
          wordSet: prefs.arcadeWordSet,
          symbolWaves: prefs.arcadeSymbolWaves,
        }),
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
    [
      bestId,
      prefs.arcadeDifficulty,
      prefs.arcadeGameMode,
      prefs.arcadeWordSet,
      prefs.arcadeSymbolWaves,
      prefs.arcadeLanguage,
      language,
      keyboard.layout.id,
    ],
  );

  const chip = (label: string, active: boolean, patch: Partial<ModePrefs>) => (
    <button type="button" className={`rf-chip${active ? ' is-active' : ''}`} aria-pressed={active} onClick={() => onChangePrefs(patch)}>
      {label}
    </button>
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
      <div className="rf-arcade-menu-row">
        <span className="rf-arcade-menu-label">{t('Words')}</span>
        <div className="rf-arcade-menu-group">
          <select
            className="rf-select"
            aria-label={t('Arcade language')}
            value={prefs.arcadeLanguage}
            onChange={(e) => onChangePrefs({ arcadeLanguage: e.target.value })}
          >
            {practiceLanguageList.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
          <span role="group" aria-label={t('Arcade options')}>
            {chip(t('Common'), prefs.arcadeWordSet === 'common', { arcadeWordSet: 'common' })}
            {chip(t('Extended'), prefs.arcadeWordSet === 'extended', { arcadeWordSet: 'extended' })}
          </span>
        </div>
      </div>
      <div className="rf-arcade-menu-row">
        <span className="rf-arcade-menu-label">{t('Options')}</span>
        <div className="rf-arcade-menu-group">
          {chip(t('Symbol waves'), prefs.arcadeSymbolWaves, { arcadeSymbolWaves: !prefs.arcadeSymbolWaves })}
          {chip(t('Hints'), prefs.arcadeHints, { arcadeHints: !prefs.arcadeHints })}
        </div>
      </div>
    </>
  );

  if (language === null) {
    return (
      <main className="rf-main rf-main-arcade">
        <div className="rf-loading" role="status">
          {t('Loading…')}
        </div>
      </main>
    );
  }

  return (
    <main className="rf-main rf-main-arcade">
      <ArcadeGame
        words={words}
        symbolWaves={prefs.arcadeSymbolWaves}
        hints={prefs.arcadeHints}
        difficulty={prefs.arcadeDifficulty}
        gameMode={prefs.arcadeGameMode}
        layout={keyboard.layout}
        geometry={keyboard.geometry}
        speedUnit={speedUnit}
        t={t}
        blocked={blocked}
        autoFocusOnMount={autoFocusOnMount}
        bestScore={bestScore}
        onGameEnd={handleGameEnd}
        menu={menu}
        {...(volume !== undefined ? { volume } : {})}
        {...(muted !== undefined ? { muted } : {})}
        {...(onToggleMute !== undefined ? { onToggleMute } : {})}
      />
    </main>
  );
}
