// StatsBar.tsx — live lesson statistics: speed, accuracy, errors, time and progress.
import type { LessonStats } from '@rafale/core';
import type { Translator } from '../i18n/i18n';
import type { SpeedUnit } from '../settings';
import { formatClock, formatPercent, formatSpeed, speedUnitLabel } from '../utils/format';

export interface StatsBarProps {
  stats: LessonStats;
  speedUnit: SpeedUnit;
  t: Translator;
}

/** Speed and accuracy only mean something after a few characters or a couple of seconds. */
export const SPEED_REVEAL_MIN_CHARS = 5;
export const SPEED_REVEAL_MIN_MS = 2000;

export function StatsBar({ stats, speedUnit, t }: StatsBarProps) {
  const ready = stats.elapsedMs >= SPEED_REVEAL_MIN_MS || stats.correctChars >= SPEED_REVEAL_MIN_CHARS;
  const progress = Math.min(100, Math.max(0, stats.progress));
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
      <span className="rf-stat rf-stat-progress">
        <b>{progress.toFixed(0)}%</b>
        <i>{t('Lesson progress')}</i>
      </span>
      <div className="rf-progress-track" aria-hidden="true">
        <div className="rf-progress-fill" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
