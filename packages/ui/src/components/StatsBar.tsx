// StatsBar.tsx — live lesson readout: speed, accuracy, errors, time, the lead over the ghost and
// progress (with the ghost's position on the same line).
import { memo } from 'react';
import type { LessonStats } from '@rafale/core';
import type { Translator } from '../i18n/i18n';
import type { SpeedUnit } from '../settings';
import { formatClock, formatLead, formatPercent, formatSpeed, speedUnitLabel } from '../utils/format';

export interface StatsBarProps {
  stats: LessonStats;
  speedUnit: SpeedUnit;
  t: Translator;
  /** Lead over the ghost in milliseconds (positive: ahead); null or undefined hides it. */
  ghostLeadMs?: number | null;
  /** The ghost's progress through the lesson, 0–100. */
  ghostProgress?: number | null;
}

/** Speed and accuracy only mean something after a few characters or a couple of seconds. */
export const SPEED_REVEAL_MIN_CHARS = 5;
export const SPEED_REVEAL_MIN_MS = 2000;

export const StatsBar = memo(function StatsBar({ stats, speedUnit, t, ghostLeadMs, ghostProgress }: StatsBarProps) {
  const ready = stats.elapsedMs >= SPEED_REVEAL_MIN_MS || stats.correctChars >= SPEED_REVEAL_MIN_CHARS;
  const progress = Math.min(100, Math.max(0, stats.progress));
  const showGhost = ghostLeadMs !== null && ghostLeadMs !== undefined;
  return (
    <div className="rf-stats" role="group" aria-label={t('Live statistics')}>
      <span className="rf-stat rf-stat-speed">
        <b>{ready ? formatSpeed(stats.wpm, speedUnit) : '—'}</b>
        <i>{speedUnitLabel(speedUnit)}</i>
      </span>
      <span className="rf-stat">
        <b>{ready ? `${formatPercent(stats.accuracy)}%` : '—'}</b>
        <i>{t('Accuracy')}</i>
      </span>
      <span className="rf-stat">
        <b>{ready ? stats.wrongKeystrokes : '—'}</b>
        <i>{t('Errors')}</i>
      </span>
      <span className="rf-stat">
        <b>{formatClock(stats.elapsedMs)}</b>
        <i>{t('Time')}</i>
      </span>
      {showGhost && (
        <span className={`rf-stat rf-stat-ghost${ghostLeadMs >= 0 ? ' is-ahead' : ' is-behind'}`}>
          <b>{formatLead(ghostLeadMs)}</b>
          <i>{ghostLeadMs >= 0 ? t('Ahead of your ghost') : t('Behind your ghost')}</i>
        </span>
      )}
      <span className="rf-stat rf-stat-progress">
        <b>{progress.toFixed(0)}%</b>
        <i>{t('Lesson progress')}</i>
      </span>
      <div className="rf-progress-track" aria-hidden="true">
        <div className="rf-progress-fill" style={{ transform: `scaleX(${(progress / 100).toFixed(4)})` }} />
        {ghostProgress !== null && ghostProgress !== undefined && (
          <i className="rf-progress-ghost" style={{ left: `${Math.min(100, Math.max(0, ghostProgress))}%` }} />
        )}
      </div>
    </div>
  );
});
