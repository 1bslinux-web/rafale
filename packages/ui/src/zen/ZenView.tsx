// ZenView.tsx — no clock, no score, no penalty: words (or your own text) flow by in three calm
// lines, the caret glides, every key sounds like a good switch. Esc ends the sitting with a
// quiet summary; a wrong key does not move the caret, so one slip never shifts the line.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyInput, LogicalLayout } from '@rafale/core';
import type { Translator } from '../i18n/i18n';
import type { KeySoundProfile, PracticeWordSet, SpeedUnit } from '../settings';
import { KEY_SOUND_PROFILES } from '../settings';
import { useAutoPause } from '../hooks/useAutoPause';
import { useCapsLock } from '../hooks/useCapsLock';
import { useMetronome } from '../hooks/useMetronome';
import { useResultShortcuts } from '../hooks/useResultShortcuts';
import { CapsLockBadge } from '../components/CapsLockBadge';
import { useSmartTypingInput } from '../keyboards/useSmartTypingInput';
import { WordStream } from '../practice/WordStream';
import { keyVariantOf } from '../sound/typingSfx';
import type { KeyVariant, TypingSfxKind } from '../sound/typingSfx';
import { Button } from '../components/ui/Button';
import { Segmented } from '../components/ui/Segmented';
import { formatDuration, formatSpeed, speedUnitLabel } from '../utils/format';
import { createWordPicker } from '../utils/words';

export interface ZenSummary {
  activeMs: number;
  words: number;
  correct: number;
  keystrokes: number;
  wpm: number;
  accuracy: number;
}

export interface ZenViewProps {
  words: readonly string[];
  /** Your own text from the copy desk; null types endless words. */
  custom: { title: string; text: string } | null;
  onClearCustom: () => void;
  layout: LogicalLayout;
  t: Translator;
  speedUnit?: SpeedUnit;
  focusMode?: boolean;
  metronomeWpm?: number;
  wordSet?: PracticeWordSet;
  onWordSetChange?: (next: PracticeWordSet) => void;
  onSound?: (kind: TypingSfxKind, variant?: KeyVariant) => void;
  soundProfile: KeySoundProfile;
  onSoundProfile: (profile: KeySoundProfile) => void;
  languages: readonly { id: string; label: string }[];
  language: string;
  onLanguageChange: (id: string) => void;
  /** Called when a sitting ends (Esc, a new text); not called for a sitting with almost nothing typed. */
  onFinished?: (summary: ZenSummary) => void;
  onFocusChange?: (focused: boolean) => void;
  blocked?: boolean;
  autoFocusOnMount?: boolean;
}

/** A pause longer than this does not count as time spent typing. */
const IDLE_GAP_MS = 4000;
/** Keep the text short in memory: drop what is far behind the caret. */
const KEEP_BEHIND = 600;
const TRIM_AT = 2400;
const MIN_RECORD_CHARS = 20;

const PROFILE_LABELS: Record<KeySoundProfile, string> = {
  soft: 'Soft',
  thock: 'Thock',
  clicky: 'Clicky',
};

function wordsFrom(picker: () => string, count: number): string {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const w = picker();
    if (w.length > 0) out.push(w);
  }
  return out.join(' ');
}

export function ZenView({
  words,
  custom,
  onClearCustom,
  layout,
  t,
  speedUnit = 'wpm',
  focusMode = true,
  metronomeWpm = 0,
  wordSet,
  onWordSetChange,
  onSound,
  soundProfile,
  onSoundProfile,
  languages,
  language,
  onLanguageChange,
  onFinished,
  onFocusChange,
  blocked = false,
  autoFocusOnMount = true,
}: ZenViewProps) {
  const [sitting, setSitting] = useState(0);
  const picker = useMemo(
    () => createWordPicker(words),
    // A new sitting reshuffles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [words, sitting],
  );
  const [target, setTarget] = useState(() => (custom !== null ? custom.text : wordsFrom(picker, 60)));
  const [typed, setTyped] = useState('');
  const [summary, setSummary] = useState<ZenSummary | null>(null);
  const [focusLost, setFocusLost] = useState(false);
  const stats = useRef({ activeMs: 0, lastKey: 0, correct: 0, keystrokes: 0, words: 0 });
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    setTarget(custom !== null ? custom.text : wordsFrom(picker, 60));
    setTyped('');
    stats.current = { activeMs: 0, lastKey: 0, correct: 0, keystrokes: 0, words: 0 };
  }, [picker, custom]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const focusRoot = useCallback(() => {
    requestAnimationFrame(() => rootRef.current?.focus());
  }, []);
  useEffect(() => {
    if (autoFocusOnMount && !blocked) focusRoot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const typing = typed.length > 0 && summary === null && !focusLost;
  const capsLock = useCapsLock();
  useMetronome(typing, metronomeWpm, () => onSound?.('beat'));
  useEffect(() => {
    onFocusChange?.(focusMode && typing);
  }, [focusMode, typing, onFocusChange]);
  useEffect(() => () => onFocusChange?.(false), [onFocusChange]);
  useAutoPause({ active: typing, blocked, onPause: () => setFocusLost(true) });
  useEffect(() => {
    if (focusLost || summary !== null) stats.current.lastKey = 0;
  }, [focusLost, summary]);
  useEffect(() => {
    if (!focusLost) return;
    const onWindowKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]') !== null) return;
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape'].includes(e.key)) return;
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d{1,2}$/.test(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      setFocusLost(false);
      focusRoot();
    };
    window.addEventListener('keydown', onWindowKey, true);
    return () => window.removeEventListener('keydown', onWindowKey, true);
  }, [focusLost, focusRoot]);

  const buildSummary = useCallback((): ZenSummary => {
    const s = stats.current;
    const minutes = s.activeMs / 60_000;
    return {
      activeMs: s.activeMs,
      words: s.words,
      correct: s.correct,
      keystrokes: s.keystrokes,
      wpm: minutes > 0 ? s.correct / 5 / minutes : 0,
      accuracy: s.keystrokes > 0 ? (s.correct / s.keystrokes) * 100 : 100,
    };
  }, []);

  const end = useCallback(() => {
    const result = buildSummary();
    if (result.correct >= MIN_RECORD_CHARS) onFinished?.(result);
    setSummary(result);
  }, [buildSummary, onFinished]);

  const handleInput = useCallback(
    (input: KeyInput) => {
      if (summary !== null) return;
      if (focusLost) {
        setFocusLost(false);
        return;
      }
      const now = performance.now();
      const s = stats.current;
      if (s.lastKey > 0) s.activeMs += Math.min(IDLE_GAP_MS, now - s.lastKey);
      s.lastKey = now;
      if (input.kind === 'backspace') {
        if (typed.length > 0) {
          const removed = typed[typed.length - 1];
          if (s.correct > 0) s.correct--;
          if ((removed === ' ' || removed === '\n') && s.words > 0) s.words--;
          setTyped((prev) => prev.slice(0, -1));
        }
        onSound?.('key', 'back');
        return;
      }
      const ch = input.char ?? '';
      if (ch.length !== 1) return;
      const expected = target[typed.length];
      if (expected === undefined) return;
      s.keystrokes++;
      // No error sound in Zen: every key sounds the same. A wrong key does not move the caret,
      // so one slip never throws the rest of the line off.
      onSound?.('key', keyVariantOf(ch));
      if (ch !== expected) return;
      s.correct++;
      if (ch === ' ' || ch === '\n') s.words++;
      const nextTyped = typed + ch;
      let nextTarget = target;
      if (custom === null && nextTarget.length - nextTyped.length < 160) {
        nextTarget = `${nextTarget} ${wordsFrom(picker, 30)}`;
      }
      if (nextTyped.length > TRIM_AT) {
        // Drop the part far behind the caret at a word boundary.
        const cut = nextTarget.indexOf(' ', nextTyped.length - KEEP_BEHIND) + 1;
        if (cut > 0) {
          setTarget(nextTarget.slice(cut));
          setTyped(nextTyped.slice(cut));
          return;
        }
      }
      if (nextTarget !== target) setTarget(nextTarget);
      setTyped(nextTyped);
      if (custom !== null && nextTyped.length >= nextTarget.length) {
        s.words++;
        const result = buildSummary();
        if (result.correct >= MIN_RECORD_CHARS) onFinished?.(result);
        setSummary(result);
      }
    },
    [summary, focusLost, target, typed, custom, picker, onSound, buildSummary, onFinished],
  );
  const smartInput = useSmartTypingInput({ layout, onKey: handleInput });

  const continueSitting = useCallback(() => {
    stats.current = { activeMs: 0, lastKey: 0, correct: 0, keystrokes: 0, words: 0 };
    setSummary(null);
    focusRoot();
  }, [focusRoot]);
  const newSitting = useCallback(() => {
    setSummary(null);
    smartInput.reset();
    setSitting((n) => n + 1);
    focusRoot();
  }, [smartInput, focusRoot]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (summary !== null) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (typed.length > 0) end();
      return;
    }
    if (e.key === 'Tab') return;
    smartInput.handleKeyDown(e);
  };

  return (
    <>
      <header className="rf-context">
        <h2 className="rf-context-title">{t('Zen')}</h2>
        {custom !== null ? (
          <div className="rf-custom-chip" role="group" aria-label={t('Your text')}>
            <span className="rf-custom-chip-title" title={custom.title}>
              {custom.title}
            </span>
            <button type="button" className="rf-custom-chip-close" onClick={onClearCustom} aria-label={t('Close your text')}>
              ×
            </button>
          </div>
        ) : (
          <>
            <select
              className="rf-select"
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
            {wordSet !== undefined && onWordSetChange !== undefined && (
              <Segmented
                ariaLabel={t('Word set')}
                value={wordSet}
                onChange={onWordSetChange}
                options={[
                  { id: 'common', label: t('Common') },
                  { id: 'extended', label: t('Extended') },
                ]}
              />
            )}
          </>
        )}
        <span className="rf-spacer" />
        <Segmented
          ariaLabel={t('Key sound')}
          value={soundProfile}
          onChange={(v) => {
            onSoundProfile(v);
            focusRoot();
          }}
          options={KEY_SOUND_PROFILES.map((id) => ({ id, label: t(PROFILE_LABELS[id]) }))}
        />
      </header>
      <main className="rf-main rf-main-zen">
        <div
          ref={rootRef}
          className={`rf-zen${typing ? ' is-typing' : ''}`}
          tabIndex={0}
          aria-label={t('Zen')}
          onKeyDown={onKeyDown}
          onFocus={() => setFocusLost(false)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null) && typed.length > 0) setFocusLost(true);
          }}
          onMouseDown={(e) => {
            if ((e.target as HTMLElement).closest('button, select, a') === null) focusRoot();
          }}
        >
          <div className="rf-zen-light" aria-hidden="true" />
          {summary !== null ? (
            <ZenSummaryView summary={summary} speedUnit={speedUnit} t={t} onContinue={continueSitting} onNew={newSitting} custom={custom !== null} />
          ) : (
            <>
              <WordStream
                className="rf-zen-stream"
                targetText={target}
                typed={typed}
                status="running"
                ariaLabel={t('Zen text')}
              />
              <p className="rf-zen-hint">
                <CapsLockBadge active={capsLock} t={t} />{' '}
                {typed.length === 0 ? t('Start typing whenever you like') : t('Press Esc to stop')}
              </p>
              {focusLost && (
                <button type="button" className="rf-flow-focus-overlay" onClick={() => { setFocusLost(false); focusRoot(); }}>
                  {t('Click or press any key to continue')}
                </button>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}

function ZenSummaryView({
  summary,
  speedUnit,
  t,
  onContinue,
  onNew,
  custom,
}: {
  summary: ZenSummary;
  speedUnit: SpeedUnit;
  t: Translator;
  onContinue: () => void;
  onNew: () => void;
  custom: boolean;
}) {
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    primaryRef.current?.focus();
  }, []);
  useResultShortcuts({ onRetry: onNew, onNext: custom ? onNew : onContinue });
  return (
    <section className="rf-zen-summary" aria-label={t('Sitting summary')}>
      <p className="rf-zen-summary-line">
        {summary.words} {summary.words === 1 ? t('word') : t('words')}, {formatDuration(summary.activeMs, t)}.
      </p>
      <p className="rf-zen-summary-sub">
        {formatSpeed(summary.wpm, speedUnit)} {speedUnitLabel(speedUnit)}, {Math.round(summary.accuracy)}% {t('accuracy')}
      </p>
      <div className="rf-results-actions">
        {!custom && (
          <Button ref={primaryRef} variant="primary" onClick={onContinue} kbd="Enter">
            {t('Keep typing')}
          </Button>
        )}
        <Button ref={custom ? primaryRef : undefined} variant={custom ? 'primary' : 'default'} onClick={onNew} kbd={custom ? 'Enter' : 'R'}>
          {t('Start over')}
        </Button>
      </div>
    </section>
  );
}
