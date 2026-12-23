// LiveMeter.tsx — Flow live readout: time left or words done, speed, accuracy, raw speed,
// consistency, the lead over the ghost and a progress line with the ghost's position.
import { memo } from 'react';
import type { PracticeSnapshot } from '@rafale/core';
import { identityTranslator, type Translator } from '../i18n/i18n';
import type { SpeedUnit } from '../settings';
import { formatClock, formatLead, formatSpeed, speedUnitLabel } from '../utils/format';

export interface LiveMeterProps {
  snapshot: PracticeSnapshot;
  speedUnit?: SpeedUnit;
  t?: Translator;
  /** Lead over the ghost in milliseconds (positive: ahead). */
  ghostLeadMs?: number | null;
  /** The ghost's progress, 0..1. */
  ghostProgress?: number | null;
}

export const LiveMeter = memo(function LiveMeter({ snapshot, speedUnit = 'wpm', t = identityTranslator, ghostLeadMs, ghostProgress }: LiveMeterProps) {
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
      ? formatClock(remainingMs ?? 0)
      : mode === 'words'
        ? `${Math.min(completedWords, config.wordCount)}/${config.wordCount}`
        : formatClock(elapsedMs);
  const started = snapshot.status !== 'idle';
  const unit = speedUnitLabel(speedUnit);

  return (
    <div className="rf-flow-live">
      <div className="rf-flow-live-clock">
        <b>{leftLabel}</b>
        {mode === 'words' && <i>{t('words')}</i>}
      </div>
      <div className="rf-flow-metric rf-flow-metric-speed">
        <b>{started ? formatSpeed(stats.wpm, speedUnit) : '—'}</b>
        <i>{unit}</i>
      </div>
      <div className="rf-flow-metric">
        <b>{started ? `${stats.accuracy.toFixed(0)}%` : '—'}</b>
        <i>{t('Accuracy')}</i>
      </div>
      <div className="rf-flow-metric">
        <b>{started ? formatSpeed(stats.rawWpm, speedUnit) : '—'}</b>
        <i>{t('Raw')}</i>
      </div>
      <div className="rf-flow-metric">
        <b>{started ? `${Math.round(stats.consistency)}%` : '—'}</b>
        <i>{t('Consistency')}</i>
      </div>
      {ghostLeadMs !== null && ghostLeadMs !== undefined && (
        <div className={`rf-flow-metric rf-flow-metric-ghost${ghostLeadMs >= 0 ? ' is-ahead' : ' is-behind'}`}>
          <b>{formatLead(ghostLeadMs)}</b>
          <i>{ghostLeadMs >= 0 ? t('Ahead of your ghost') : t('Behind your ghost')}</i>
        </div>
      )}
      <div className="rf-flow-live-bar" aria-hidden="true">
        <i style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress)).toFixed(4)})` }} />
        {ghostProgress !== null && ghostProgress !== undefined && (
          <em style={{ left: `${Math.round(Math.min(1, Math.max(0, ghostProgress)) * 1000) / 10}%` }} />
        )}
      </div>
    </div>
  );
});
