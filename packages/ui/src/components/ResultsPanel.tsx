// ResultsPanel.tsx — end-of-lesson screen: star rating against the course goals,
// statistics cards and retry / next actions (Enter, R and Esc shortcuts).
import { useEffect, useRef } from 'react';
import type { LessonGoals, LessonRating, LessonStats } from '@rafale/core';
import { msg } from '../i18n/i18n';
import type { Translator } from '../i18n/i18n';
import type { SpeedUnit } from '../settings';
import { useResultShortcuts } from '../hooks/useResultShortcuts';
import { formatClock, formatPercent, formatSpeed, speedUnitLabel } from '../utils/format';
import { Button } from './ui/Button';
import { Icon } from './ui/Icon';
import { StarRating } from './ui/StarRating';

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
}

const VERDICTS = [msg('Too many errors'), msg('Lesson complete'), msg('Well done!'), msg('Excellent!')];
const HINTS = [
  msg('Slow down and aim for accuracy.'),
  msg('Meet the accuracy goal to earn the second star.'),
  msg('Meet the speed goal to earn the third star.'),
  msg('All goals met. On to the next lesson!'),
];

export function ResultsPanel({ stats, rating, goals, speedUnit, t, onRetry, onNext, onClose }: ResultsPanelProps) {
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  const hasNext = onNext !== null;
  // Advancing is the natural next step only when the lesson was passed (2+ stars).
  const nextIsPrimary = hasNext && rating.stars >= 2;
  useEffect(() => {
    primaryRef.current?.focus();
  }, []);
  useResultShortcuts({ onRetry, onNext: nextIsPrimary ? onNext : null, onClose });

  const unit = speedUnitLabel(speedUnit);
  const cards: { label: string; value: string }[] = [
    { label: `${t('Speed')} (${unit})`, value: formatSpeed(stats.wpm, speedUnit) },
    { label: `${t('Raw speed')} (${unit})`, value: formatSpeed(stats.rawWpm, speedUnit) },
    { label: t('Accuracy'), value: `${formatPercent(stats.accuracy)}%` },
    { label: t('Errors'), value: String(stats.wrongKeystrokes) },
    { label: t('Corrections'), value: String(stats.backspaces) },
    { label: t('Time'), value: formatClock(stats.elapsedMs) },
  ];

  return (
    <div className="rf-results" role="dialog" aria-label={t('Lesson result')}>
      <div className="rf-results-head">
        <StarRating stars={rating.stars} label={`${rating.stars}/3`} size={34} />
        <div className="rf-results-verdict">
          <h2 className="rf-results-title">{t(VERDICTS[rating.stars]!)}</h2>
          <p className="rf-results-hint">{t(HINTS[rating.stars]!)}</p>
        </div>
      </div>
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
      <div className="rf-results-cards">
        {cards.map((c) => (
          <div className="rf-card" key={c.label}>
            <span className="rf-card-value">{c.value}</span>
            <span className="rf-card-label">{c.label}</span>
          </div>
        ))}
      </div>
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
  );
}
