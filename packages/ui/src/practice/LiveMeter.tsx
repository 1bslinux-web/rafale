// LiveMeter.tsx — Flow live metric bar (time or words, WPM, accuracy, raw, consistency).
import type { PracticeSnapshot } from '@rafale/core';
import { identityTranslator, type Translator } from '../i18n/i18n';

export interface LiveMeterProps {
  snapshot: PracticeSnapshot;
  t?: Translator;
}

function fmtClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function LiveMeter({ snapshot, t = identityTranslator }: LiveMeterProps) {
  const { stats, mode, config, typed, targetText, remainingMs, elapsedMs } = snapshot;
  const completedWords = (typed.match(/ /g) ?? []).length;
  const progress =
    mode === 'time'
      ? remainingMs !== null
        ? 1 - remainingMs / (config.durationSec * 1000)
        : 0
      : targetText.length > 0
        ? Math.min(1, typed.length / targetText.length)
        : 0;
  const leftLabel =
    mode === 'time'
      ? fmtClock(remainingMs ?? 0)
      : mode === 'words'
        ? `${Math.min(completedWords, config.wordCount)}/${config.wordCount} ${t('words')}`
        : fmtClock(elapsedMs);

  return (
    <div className="rf-flow-live">
      <div className="rf-flow-live-clock">{leftLabel}</div>
      <div className="rf-flow-metric">
        <span>WPM</span>
        <b>{Math.round(stats.wpm)}</b>
      </div>
      <div className="rf-flow-metric">
        <span>{t('Accuracy')}</span>
        <b>{stats.accuracy.toFixed(0)}%</b>
      </div>
      <div className="rf-flow-metric">
        <span>{t('Raw')}</span>
        <b>{Math.round(stats.rawWpm)}</b>
      </div>
      <div className="rf-flow-metric">
        <span>{t('Consistency')}</span>
        <b>{Math.round(stats.consistency)}%</b>
      </div>
      <div className="rf-flow-live-bar" aria-hidden="true">
        <i style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }} />
      </div>
    </div>
  );
}
