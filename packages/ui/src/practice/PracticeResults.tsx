// PracticeResults.tsx — test result screen with consistency chart and retry / new test.
// Kbd hints and Enter (new test) / R (retry) / Esc (close) shortcuts.
import { useEffect, useRef } from 'react';
import type { PracticeSnapshot } from '@rafale/core';
import { ConsistencyChart } from './ConsistencyChart';
import { identityTranslator, type Translator } from '../i18n/i18n';
import { useResultShortcuts } from '../hooks/useResultShortcuts';
import { Button } from '../components/ui/Button';

export interface PracticeResultsProps {
  snapshot: PracticeSnapshot;
  onRetry: () => void;
  onNext: () => void;
  /** Esc or close: defaults to onRetry. */
  onClose?: () => void;
  t?: Translator;
}

export function PracticeResults({ snapshot, onRetry, onNext, onClose, t = identityTranslator }: PracticeResultsProps) {
  const { stats, quote, code } = snapshot;
  const seconds = (stats.elapsedMs / 1000).toFixed(1);
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    primaryRef.current?.focus();
  }, []);
  useResultShortcuts({ onRetry, onNext, onClose });

  return (
    <section className="rf-flow-results" aria-label={t('Test results')}>
      <div className="rf-flow-results-badge">{t('Test complete')}</div>
      <div className="rf-flow-results-hero">
        <span>WPM</span>
        <b>{Math.round(stats.wpm)}</b>
      </div>
      <div className="rf-flow-results-grid">
        <div>
          <span>{t('Accuracy')}</span>
          <b>{stats.accuracy.toFixed(1)}%</b>
        </div>
        <div>
          <span>{t('Raw WPM')}</span>
          <b>{Math.round(stats.rawWpm)}</b>
        </div>
        <div>
          <span>{t('Consistency')}</span>
          <b>{Math.round(stats.consistency)}%</b>
        </div>
        <div>
          <span>{t('Time')}</span>
          <b>{seconds}s</b>
        </div>
        <div>
          <span>{t('Characters')}</span>
          <b>
            {stats.correctChars}/{stats.wrongChars}/{stats.typedChars}
          </b>
        </div>
      </div>
      <ConsistencyChart samples={snapshot.samples} />
      {quote !== undefined && (
        <blockquote className="rf-flow-quote">
          &ldquo;{quote.text}&rdquo;
          <cite>— {quote.source}</cite>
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
    </section>
  );
}
