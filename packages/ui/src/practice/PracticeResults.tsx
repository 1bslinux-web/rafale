// PracticeResults.tsx — test result screen: the speed set large, the comparison with your best,
// the facts, the speed over the test and where you slowed down.
// Enter (new test) / R (retry) / Esc (close) shortcuts.
import { useEffect, useRef } from 'react';
import type { LogicalLayout, PersonalBest, PracticeSnapshot, StumbleReport } from '@rafale/core';
import { ConsistencyChart } from './ConsistencyChart';
import { identityTranslator, type Translator } from '../i18n/i18n';
import type { SpeedUnit } from '../settings';
import { useResultShortcuts } from '../hooks/useResultShortcuts';
import { formatSpeed, speedUnitLabel } from '../utils/format';
import { Button } from '../components/ui/Button';
import { StumbleList } from '../components/StumbleList';

export interface PracticeResultsProps {
  snapshot: PracticeSnapshot;
  speedUnit?: SpeedUnit;
  onRetry: () => void;
  onNext: () => void;
  /** Esc or close: defaults to onRetry. */
  onClose?: () => void;
  t?: Translator;
  report?: StumbleReport;
  layout?: LogicalLayout;
  previousBest?: PersonalBest;
  isBest?: boolean;
}

export function PracticeResults({
  snapshot,
  speedUnit = 'wpm',
  onRetry,
  onNext,
  onClose,
  t = identityTranslator,
  report,
  layout,
  previousBest,
  isBest = false,
}: PracticeResultsProps) {
  const { stats, quote, code } = snapshot;
  const seconds = (stats.elapsedMs / 1000).toFixed(1);
  const unit = speedUnitLabel(speedUnit);
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    primaryRef.current?.focus();
  }, []);
  useResultShortcuts({ onRetry, onNext, onClose });

  let bestLine: string | null = null;
  if (isBest && previousBest !== undefined) bestLine = t('New personal best');
  else if (previousBest !== undefined) bestLine = `${t('Your best')} ${formatSpeed(previousBest.wpm, speedUnit)} ${unit}`;

  return (
    <section className="rf-flow-results" aria-label={t('Test results')}>
      <div className="rf-flow-results-main">
        <div className="rf-results-hero">
          <b className="rf-results-speed">{formatSpeed(stats.wpm, speedUnit)}</b>
          <span className="rf-results-unit">{unit}</span>
          {bestLine !== null && <em className={`rf-results-best${isBest ? ' is-new' : ''}`}>{bestLine}</em>}
        </div>
        <dl className="rf-results-facts">
          <div>
            <dt>{t('Accuracy')}</dt>
            <dd>{stats.accuracy.toFixed(1)}%</dd>
          </div>
          <div>
            <dt>{t('Raw speed')}</dt>
            <dd>{formatSpeed(stats.rawWpm, speedUnit)} {unit}</dd>
          </div>
          <div>
            <dt>{t('Consistency')}</dt>
            <dd>{Math.round(stats.consistency)}%</dd>
          </div>
          <div>
            <dt>{t('Time')}</dt>
            <dd>{seconds} s</dd>
          </div>
          <div>
            <dt>{t('Correct')}</dt>
            <dd>{stats.correctChars}</dd>
          </div>
          <div>
            <dt>{t('Errors')}</dt>
            <dd>{stats.wrongChars + stats.extraChars}</dd>
          </div>
        </dl>
        <ConsistencyChart samples={snapshot.samples} t={t} />
        {quote !== undefined && (
          <blockquote className="rf-flow-quote">
            {quote.text}
            <cite>{quote.source}</cite>
          </blockquote>
        )}
        {code !== undefined && <div className="rf-flow-result-code-title">{code.title}</div>}
        <div className="rf-flow-results-actions">
          <Button onClick={onRetry} kbd="R">
            {t('Try again')}
          </Button>
          <Button ref={primaryRef} variant="primary" onClick={onNext} kbd="Enter">
            {t('New test')}
          </Button>
        </div>
      </div>
      {report !== undefined && layout !== undefined && <StumbleList report={report} layout={layout} t={t} />}
    </section>
  );
}
