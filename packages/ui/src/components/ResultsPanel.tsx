// ResultsPanel.tsx — end-of-lesson screen: stars against the course goals, the speed set large,
// the comparison with your best, where you slowed down, and retry / next (Enter, R, Esc).
import { useEffect, useRef } from 'react';
import type { LessonGoals, LessonRating, LessonStats, LogicalLayout, PersonalBest, StumbleReport } from '@rafale/core';
import { msg } from '../i18n/i18n';
import type { Translator } from '../i18n/i18n';
import type { SpeedUnit } from '../settings';
import { useResultShortcuts } from '../hooks/useResultShortcuts';
import { formatClock, formatPercent, formatSpeed, speedUnitLabel } from '../utils/format';
import { Button } from './ui/Button';
import { Icon } from './ui/Icon';
import { StarRating } from './ui/StarRating';
import { StumbleList } from './StumbleList';

export interface ResultsPanelProps {
  stats: LessonStats;
  rating: LessonRating;
  goals: LessonGoals;
  speedUnit: SpeedUnit;
  t: Translator;
  onRetry: () => void;
  /** null when this was the last lesson: the button is hidden. */
  onNext: (() => void) | null;
  /** Esc; defaults to onRetry. */
  onClose?: () => void;
  /** Analysis of this attempt; shows "where you slowed down". */
  report?: StumbleReport;
  /** Needed with `report`, to show key combinations. */
  layout?: LogicalLayout;
  /** Best of this lesson before this attempt. */
  previousBest?: PersonalBest;
  /** This attempt set a new best. */
  isBest?: boolean;
}

const VERDICTS = [msg('Too many errors'), msg('Lesson complete'), msg('Well done!'), msg('Excellent!')];
const HINTS = [
  msg('Slow down and aim for accuracy.'),
  msg('Meet the accuracy goal to earn the second star.'),
  msg('Meet the speed goal to earn the third star.'),
  msg('All goals met. On to the next lesson!'),
];

export function ResultsPanel({
  stats,
  rating,
  goals,
  speedUnit,
  t,
  onRetry,
  onNext,
  onClose,
  report,
  layout,
  previousBest,
  isBest = false,
}: ResultsPanelProps) {
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  const hasNext = onNext !== null;
  // Advancing is the natural next step only when the lesson was passed (2+ stars).
  const nextIsPrimary = hasNext && rating.stars >= 2;
  useEffect(() => {
    primaryRef.current?.focus();
  }, []);
  useResultShortcuts({ onRetry, onNext: nextIsPrimary ? onNext : null, onClose });

  const unit = speedUnitLabel(speedUnit);
  const facts: { label: string; value: string }[] = [
    { label: t('Accuracy'), value: `${formatPercent(stats.accuracy)}%` },
    { label: t('Errors'), value: String(stats.wrongKeystrokes) },
    { label: t('Corrections'), value: String(stats.backspaces) },
    { label: t('Raw speed'), value: `${formatSpeed(stats.rawWpm, speedUnit)} ${unit}` },
    { label: t('Time'), value: formatClock(stats.elapsedMs) },
  ];

  let bestLine: string | null = null;
  if (isBest && previousBest !== undefined) bestLine = t('New personal best');
  else if (previousBest !== undefined) {
    bestLine = `${t('Your best')} ${formatSpeed(previousBest.wpm, speedUnit)} ${unit}`;
  }

  return (
    <div className="rf-results" role="dialog" aria-label={t('Lesson result')}>
      <div className="rf-results-main">
        <div className="rf-results-head">
          <StarRating stars={rating.stars} label={`${rating.stars}/3`} size={30} />
          <div className="rf-results-verdict">
            <h2 className="rf-results-title">{t(VERDICTS[rating.stars]!)}</h2>
            <p className="rf-results-hint">{t(HINTS[rating.stars]!)}</p>
          </div>
        </div>
        <div className="rf-results-hero">
          <b className="rf-results-speed">{formatSpeed(stats.wpm, speedUnit)}</b>
          <span className="rf-results-unit">{unit}</span>
          {bestLine !== null && <em className={`rf-results-best${isBest ? ' is-new' : ''}`}>{bestLine}</em>}
        </div>
        <dl className="rf-results-facts">
          {facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
        <ul className="rf-results-goals" aria-label={t('Goals')}>
          <li className={rating.accuracyMet ? 'is-met' : undefined}>
            <Icon name={rating.accuracyMet ? 'check' : 'target'} size={16} />
            {t('Accuracy')} ≥ {goals.accuracy}%
          </li>
          <li className={rating.speedMet ? 'is-met' : undefined}>
            <Icon name={rating.speedMet ? 'check' : 'target'} size={16} />
            {t('Speed')} ≥ {formatSpeed(goals.wpm, speedUnit)} {unit}
          </li>
        </ul>
        <div className="rf-results-actions">
          <Button
            ref={nextIsPrimary ? undefined : primaryRef}
            variant={nextIsPrimary ? 'default' : 'primary'}
            onClick={onRetry}
            kbd={nextIsPrimary ? 'R' : 'Enter'}
          >
            {t('Retry')}
          </Button>
          {onNext !== null && (
            <Button
              ref={nextIsPrimary ? primaryRef : undefined}
              variant={nextIsPrimary ? 'primary' : 'default'}
              onClick={onNext}
              kbd={nextIsPrimary ? 'Enter' : undefined}
            >
              {t('Next lesson')}
            </Button>
          )}
        </div>
      </div>
      {report !== undefined && layout !== undefined && <StumbleList report={report} layout={layout} t={t} />}
    </div>
  );
}
