// TestConfigBar.tsx — mode, duration, word count, language, punctuation, numbers and word set bar.
import type { PracticeConfig, PracticeMode } from '@rafale/core';
import { identityTranslator, msg, type Translator } from '../i18n/i18n';

export interface PracticeConfigLanguage {
  id: string;
  label: string;
}

export interface TestConfigBarProps {
  config: PracticeConfig;
  onChange: (patch: Partial<PracticeConfig>) => void;
  languages: readonly PracticeConfigLanguage[];
  language: string;
  onLanguageChange: (language: string) => void;
  onRestart: () => void;
  t?: Translator;
}

const MODES: ReadonlyArray<{ id: PracticeMode; label: string }> = [
  { id: 'time', label: msg('Time') },
  { id: 'words', label: msg('Words') },
  { id: 'quote', label: msg('Quote') },
  { id: 'code', label: msg('Code') },
];
const DURATIONS = [15, 30, 60, 120] as const;
const WORD_COUNTS = [10, 25, 50, 100] as const;

export function TestConfigBar({
  config,
  onChange,
  languages,
  language,
  onLanguageChange,
  onRestart,
  t = identityTranslator,
}: TestConfigBarProps) {
  const mode = config.mode ?? 'time';
  const duration = config.durationSec ?? 30;
  const wordCount = config.wordCount ?? 25;
  const wordSet = config.wordSet ?? 'common';
  const punctuation = config.punctuation === true;
  const numbers = config.numbers === true;
  const showOptions = mode === 'time' || mode === 'words';

  return (
    <div className="rf-flow-configbar">
      <div className="rf-flow-config-group" role="group" aria-label={t('Test mode')}>
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`rf-chip${mode === m.id ? ' is-active' : ''}`}
            aria-pressed={mode === m.id}
            onClick={() => onChange({ mode: m.id })}
          >
            {t(m.label)}
          </button>
        ))}
      </div>

      {mode === 'time' && (
        <div className="rf-flow-config-group" role="group" aria-label={t('Duration')}>
          {DURATIONS.map((d) => (
            <button
              key={d}
              type="button"
              className={`rf-chip${duration === d ? ' is-active' : ''}`}
              aria-pressed={duration === d}
              onClick={() => onChange({ durationSec: d })}
            >
              {d}
            </button>
          ))}
        </div>
      )}

      {mode === 'words' && (
        <div className="rf-flow-config-group" role="group" aria-label={t('Word count')}>
          {WORD_COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              className={`rf-chip${wordCount === n ? ' is-active' : ''}`}
              aria-pressed={wordCount === n}
              onClick={() => onChange({ wordCount: n })}
            >
              {n}
            </button>
          ))}
        </div>
      )}

      {showOptions && (
        <>
          <div className="rf-flow-config-group" role="group" aria-label={t('Word list')}>
            <button
              type="button"
              className={`rf-chip${wordSet === 'common' ? ' is-active' : ''}`}
              aria-pressed={wordSet === 'common'}
              onClick={() => onChange({ wordSet: 'common' })}
            >
              {t('Common')}
            </button>
            <button
              type="button"
              className={`rf-chip${wordSet === 'extended' ? ' is-active' : ''}`}
              aria-pressed={wordSet === 'extended'}
              onClick={() => onChange({ wordSet: 'extended' })}
            >
              {t('Extended')}
            </button>
          </div>
          <div className="rf-flow-config-group">
            <button
              type="button"
              className={`rf-chip${punctuation ? ' is-active' : ''}`}
              aria-pressed={punctuation}
              onClick={() => onChange({ punctuation: !punctuation })}
            >
              {t('punctuation')}
            </button>
            <button
              type="button"
              className={`rf-chip${numbers ? ' is-active' : ''}`}
              aria-pressed={numbers}
              onClick={() => onChange({ numbers: !numbers })}
            >
              {t('numbers')}
            </button>
          </div>
        </>
      )}

      <label className="rf-flow-config-lang">
        <span>{t('Language')}</span>
        <select
          aria-label={t('Practice language')}
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
        >
          {languages.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>
      </label>

      <span className="rf-spacer" />
      <button type="button" className="rf-btn rf-flow-restart" onClick={onRestart}>
        {t('Restart')}
      </button>
    </div>
  );
}
