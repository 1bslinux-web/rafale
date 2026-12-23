// SurvivalView.tsx — "Buy time": the clock starts with six seconds, every clean word buys more,
// every mistake costs a second. The words run past a fixed caret like a tape. The faster and
// cleaner you type, the hotter the screen gets: streaks fly out of the tunnel, the edges blur,
// the line grows and colours split. A mistake cools it down at once.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SurvivalEngine, analyzeKeystrokes } from '@rafale/core';
import type { KeyInput, LogicalLayout, PersonalBest, SurvivalSnapshot } from '@rafale/core';
import type { Translator } from '../i18n/i18n';
import { useAutoPause } from '../hooks/useAutoPause';
import { useCapsLock } from '../hooks/useCapsLock';
import { useResultShortcuts } from '../hooks/useResultShortcuts';
import { CapsLockBadge } from '../components/CapsLockBadge';
import { useSmartTypingInput } from '../keyboards/useSmartTypingInput';
import { keyVariantOf } from '../sound/typingSfx';
import type { KeyVariant, TypingSfxKind } from '../sound/typingSfx';
import type { EffectsMode } from '../settings';
import { Button } from '../components/ui/Button';
import { StumbleList } from '../components/StumbleList';
import { formatClock, formatPercent, formatSpeed, speedUnitLabel } from '../utils/format';
import { useReducedMotion } from '../utils/useReducedMotion';
import { createWordPicker } from '../utils/words';
import type { PracticeWordSet, SpeedUnit } from '../settings';
import { Segmented } from '../components/ui/Segmented';
import { WarpField } from './WarpField';
import { LensFilter } from './Lens';

export interface SurvivalLanguage {
  id: string;
  label: string;
}

export interface SurvivalFinishInfo {
  previousBest?: PersonalBest;
  isBest: boolean;
}

export interface SurvivalViewProps {
  words: readonly string[];
  layout: LogicalLayout;
  t: Translator;
  speedUnit?: SpeedUnit;
  focusMode?: boolean;
  wordSet?: PracticeWordSet;
  onWordSetChange?: (next: PracticeWordSet) => void;
  /** Speed effects: 'auto' follows the system's reduced-motion preference. */
  effects: EffectsMode;
  /** Best score on this language before this round. */
  best?: PersonalBest;
  languages: readonly SurvivalLanguage[];
  language: string;
  onLanguageChange: (id: string) => void;
  onSound?: (kind: TypingSfxKind, variant?: KeyVariant, level?: number) => void;
  /** Called once per round; returns the comparison with the previous best. */
  onFinished?: (snapshot: SurvivalSnapshot) => SurvivalFinishInfo | void;
  onFocusChange?: (focused: boolean) => void;
  /** A dialog is open: pause and do not take focus. */
  blocked?: boolean;
  autoFocusOnMount?: boolean;
}

/** Characters kept on the tape before the caret, and after it. */
const TAPE_BEFORE = 28;
const TAPE_AFTER = 90;
const LOW_TIME_MS = 3000;

function seconds(ms: number): string {
  return (Math.max(0, ms) / 1000).toFixed(1);
}

function signedSeconds(ms: number): string {
  const v = (Math.abs(ms) / 1000).toFixed(1);
  return ms >= 0 ? `+${v} s` : `\u2212${v} s`;
}

export function SurvivalView({
  words,
  layout,
  t,
  speedUnit = 'wpm',
  focusMode = true,
  wordSet,
  onWordSetChange,
  effects,
  best,
  languages,
  language,
  onLanguageChange,
  onSound,
  onFinished,
  onFocusChange,
  blocked = false,
  autoFocusOnMount = true,
}: SurvivalViewProps) {
  const reduced = useReducedMotion();
  const fx = effects === 'on' || (effects === 'auto' && !reduced);
  const [round, setRound] = useState(0);
  const engine = useMemo(
    () => new SurvivalEngine(createWordPicker(words)),
    // A new round builds a new engine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [words, round],
  );
  const [snap, setSnap] = useState<SurvivalSnapshot>(() => engine.snapshot());
  const refresh = useCallback(() => setSnap(engine.snapshot()), [engine]);
  useEffect(() => {
    setSnap(engine.snapshot());
  }, [engine]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const clockRef = useRef<HTMLElement | null>(null);
  const pulseRef = useRef<HTMLDivElement | null>(null);
  const heatRef = useRef(0);
  const lensRef = useRef<HTMLDivElement | null>(null);
  const lensScaleRef = useRef<SVGFEDisplacementMapElement | null>(null);
  const onSoundRef = useRef(onSound);
  onSoundRef.current = onSound;
  const [hit, setHit] = useState(0);
  const capsLock = useCapsLock();
  const running = snap.status === 'running' && !snap.paused;

  const focusRoot = useCallback(() => {
    requestAnimationFrame(() => rootRef.current?.focus());
  }, []);
  useEffect(() => {
    if (autoFocusOnMount && !blocked) focusRoot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine]);

  // ---- The frame loop: clock, heat and the end of the round ----
  useEffect(() => {
    const root = rootRef.current;
    if (!running) {
      heatRef.current = 0;
      root?.style.setProperty('--heat', '0');
      root?.style.setProperty('--chroma', '0');
      root?.classList.remove('has-lens', 'is-low');
      lensScaleRef.current?.setAttribute('scale', '0');
      return;
    }
    let raf = 0;
    let last = performance.now();
    let shownHeat = -1;
    let nextBeat = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const f = engine.frameState();
      if (clockRef.current !== null) clockRef.current.textContent = seconds(f.remainingMs);
      root?.classList.toggle('is-low', f.remainingMs < LOW_TIME_MS);
      const target = fx ? f.momentum : 0;
      const rate = target > heatRef.current ? 1.6 : 4;
      heatRef.current += (target - heatRef.current) * Math.min(1, dt * rate);
      const q = Math.round(heatRef.current * 50) / 50;
      if (q !== shownHeat && root !== null) {
        shownHeat = q;
        root.style.setProperty('--heat', q.toFixed(2));
        root.style.setProperty('--chroma', Math.max(0, (q - 0.45) / 0.55).toFixed(2));
        // Fisheye: off at rest (no filter cost), growing with the heat.
        root.classList.toggle('has-lens', q > 0.08);
        lensScaleRef.current?.setAttribute('scale', (Math.pow(q, 1.4) * 0.09).toFixed(4));
      }
      // Heartbeat: starts once the run is warm and quickens with it.
      const h = heatRef.current;
      if (fx && h > 0.28) {
        if (nextBeat === 0) nextBeat = now;
        if (now >= nextBeat) {
          const bpm = 64 + h * 96;
          nextBeat = now + 60000 / bpm;
          onSoundRef.current?.('heart', undefined, h);
          const amp = 0.012 + h * 0.03;
          lensRef.current?.animate(
            [
              { transform: 'scale(1)' },
              { transform: `scale(${1 + amp})`, offset: 0.14 },
              { transform: 'scale(1)', offset: 0.34 },
              { transform: `scale(${1 + amp * 0.6})`, offset: 0.48 },
              { transform: 'scale(1)' },
            ],
            { duration: Math.min(560, 60000 / (64 + h * 96)), easing: 'ease-out' },
          );
          const peak = Math.min(1, 0.35 + h * 0.65);
          pulseRef.current?.animate(
            [{ opacity: 0 }, { opacity: peak, offset: 0.15 }, { opacity: 0 }],
            { duration: 520, easing: 'ease-out' },
          );
        }
      } else nextBeat = 0;
      if (f.status !== 'running') setSnap(engine.snapshot());
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [running, engine, fx]);

  // ---- Round over: record once ----
  const [finish, setFinish] = useState<SurvivalFinishInfo | null>(null);
  const finishedRound = useRef(-1);
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  useEffect(() => {
    if (snap.status !== 'over' || finishedRound.current === round) return;
    finishedRound.current = round;
    onSound?.('complete');
    const info = snap.keystrokes.length > 0 ? onFinishedRef.current?.(snap) : undefined;
    setFinish(info ?? { isBest: false });
  }, [snap, round, onSound]);
  const report = useMemo(
    () => (snap.status === 'over' ? analyzeKeystrokes(snap.keystrokes) : null),
    [snap.status, snap.keystrokes],
  );

  // ---- Pause: focus lost, window hidden or a dialog ----
  const pause = useCallback(() => {
    if (engine.state !== 'running') return;
    engine.pause();
    refresh();
  }, [engine, refresh]);
  useAutoPause({ active: running, blocked, onPause: pause });
  useEffect(() => {
    if (!snap.paused) return;
    const onWindowKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]') !== null) return;
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape'].includes(e.key)) return;
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d{1,2}$/.test(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      engine.resume();
      refresh();
      focusRoot();
    };
    window.addEventListener('keydown', onWindowKey, true);
    return () => window.removeEventListener('keydown', onWindowKey, true);
  }, [snap.paused, engine, refresh, focusRoot]);
  useEffect(() => {
    onFocusChange?.(focusMode && snap.status === 'running' && !snap.paused);
  }, [focusMode, snap.status, snap.paused, onFocusChange]);
  useEffect(() => () => onFocusChange?.(false), [onFocusChange]);

  // ---- Keys ----
  const lastEventId = useRef(0);
  const handleInput = useCallback(
    (input: KeyInput) => {
      if (input.kind === 'backspace' || engine.state === 'over') return;
      const ch = input.char ?? '';
      if (ch.length !== 1) return;
      const before = engine.snapshot();
      if (before.paused) {
        // The first key after a pause only resumes; it is not typed.
        engine.resume();
        refresh();
        return;
      }
      const result = engine.pressChar(ch);
      const after = engine.snapshot();
      if (result === 'correct') onSound?.('key', keyVariantOf(ch));
      else if (result === 'wrong') {
        onSound?.('penalty');
        // A mistake drops the run back to normal at once.
        heatRef.current = 0;
        setHit((h) => h + 1);
      }
      if (after.lastEvent !== null && after.lastEvent.id !== lastEventId.current) {
        lastEventId.current = after.lastEvent.id;
        if (after.lastEvent.kind === 'bonus') onSound?.('bonus', undefined, heatRef.current);
      }
      setSnap(after);
    },
    [engine, onSound, refresh],
  );
  const smartInput = useSmartTypingInput({ layout, onKey: handleInput });

  const restart = useCallback(() => {
    smartInput.reset();
    setFinish(null);
    lastEventId.current = 0;
    setRound((r) => r + 1);
    focusRoot();
  }, [smartInput, focusRoot]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (snap.status === 'over') return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (snap.status === 'running' && !snap.paused) pause();
      return;
    }
    if (e.key === 'Tab') return;
    smartInput.handleKeyDown(e);
  };

  // Shake class for 220 ms after a mistake.
  const [shaking, setShaking] = useState(false);
  useEffect(() => {
    if (hit === 0) return;
    setShaking(true);
    const id = window.setTimeout(() => setShaking(false), 220);
    return () => window.clearTimeout(id);
  }, [hit]);

  // ---- Tape ----
  const start = Math.max(0, snap.position - TAPE_BEFORE);
  const end = Math.min(snap.target.length, snap.position + TAPE_AFTER);
  const wordStart = snap.target.lastIndexOf(' ', snap.position - 1) + 1;
  const nextSpace = snap.target.indexOf(' ', snap.position);
  const wordEnd = nextSpace < 0 ? snap.target.length : nextSpace;
  const chars = [];
  for (let i = start; i < end; i++) {
    const ch = snap.target[i]!;
    const cls = ['rf-surv-ch'];
    if (i < snap.position) cls.push('is-done');
    else if (i >= wordStart && i < wordEnd) cls.push('is-word');
    chars.push(
      <span key={i} className={cls.join(' ')} style={i === start ? { marginLeft: `${start}ch` } : undefined}>
        {ch === ' ' ? '\u00a0' : ch}
      </span>,
    );
  }

  const ev = snap.status === 'running' ? snap.lastEvent : null;
  const isBestRound = finish?.isBest === true && best !== undefined;

  return (
    <>
      <header className="rf-context">
        <h2 className="rf-context-title">{t('Survival')}</h2>
        <select
          className="rf-select"
          aria-label={t('Practice language')}
          value={language}
          disabled={snap.status === 'running'}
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
            onChange={(next) => {
              if (snap.status !== 'running') onWordSetChange(next);
            }}
            options={[
              { id: 'common', label: t('Common') },
              { id: 'extended', label: t('Extended') },
            ]}
          />
        )}
        <span className="rf-spacer" />
        {best?.score !== undefined && (
          <span className="rf-context-note">
            {t('Your best')} <b className="rf-num">{best.score}</b> {t('clean words')}
          </span>
        )}
      </header>
      <main className="rf-main rf-main-survival">
        <div
          ref={rootRef}
          className={`rf-surv${shaking ? ' is-hit' : ''}${fx ? ' has-fx' : ''}`}
          data-status={snap.paused ? 'paused' : snap.status}
          tabIndex={0}
          aria-label={t('Survival')}
          onKeyDown={onKeyDown}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) pause();
          }}
          onMouseDown={(e) => {
            if ((e.target as HTMLElement).closest('button, select, a') === null) focusRoot();
          }}
        >
          {fx && <LensFilter scaleRef={lensScaleRef} />}
          {fx && <WarpField heatRef={heatRef} active={running} focusX={0.52} focusY={0.44} />}
          {fx && <div className="rf-surv-bloom" aria-hidden="true" />}
          {fx && <div className="rf-surv-blur" aria-hidden="true" />}
          <div className="rf-surv-vignette" aria-hidden="true" />
          <div ref={pulseRef} className="rf-surv-pulse" aria-hidden="true" />

          {snap.status === 'over' ? (
            <section className="rf-results rf-surv-results" aria-label={t('Round over')}>
              <SurvivalResults
                snap={snap}
                speedUnit={speedUnit}
                t={t}
                best={best}
                isBest={isBestRound}
                onRetry={restart}
              />
              {report !== null && <StumbleList report={report} layout={layout} t={t} />}
            </section>
          ) : (
            <>
              <div ref={lensRef} className="rf-surv-lens">
              <div className="rf-surv-clock" aria-live="off">
                <b ref={clockRef} className="rf-num">
                  {seconds(snap.remainingMs)}
                </b>
                <i>s</i>
                {ev !== null && (
                  <span key={ev.id} className={`rf-surv-pop is-${ev.kind}`} aria-hidden="true">
                    {signedSeconds(ev.deltaMs)}
                  </span>
                )}
              </div>
              <div className="rf-surv-meta">
                <span>
                  <b className="rf-num">{snap.cleanWords}</b> {t('clean words')}
                </span>
                <span>
                  <b className="rf-num">{snap.streak}</b> {t('in a row')}
                </span>
                <span>
                  {t('A clean word buys')} <b className="rf-num">{seconds(snap.currentBonusMs)} s</b>
                </span>
                <CapsLockBadge active={capsLock} t={t} />
              </div>
              <div className="rf-surv-strip" aria-label={t('Words')}>
                <div className="rf-surv-tape" style={{ transform: `translateX(-${snap.position}ch)` }}>
                  {chars}
                </div>
                <span className="rf-surv-caret" aria-hidden="true" />
              </div>
              </div>
              {snap.status === 'idle' && (
                <div className="rf-surv-intro">
                  <p>
                    {t('You start with 6 seconds. Every word typed without a mistake buys more time; every mistake costs a second.')}
                  </p>
                  <p className="rf-surv-intro-go">{t('Type the first word to start')}</p>
                </div>
              )}
              {snap.paused && (
                <button type="button" className="rf-surv-paused" onClick={() => { engine.resume(); refresh(); focusRoot(); }}>
                  {t('Paused. Press any key to continue')}
                </button>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}

interface SurvivalResultsProps {
  snap: SurvivalSnapshot;
  speedUnit: SpeedUnit;
  t: Translator;
  best: PersonalBest | undefined;
  isBest: boolean;
  onRetry: () => void;
}

function SurvivalResults({ snap, speedUnit, t, best, isBest, onRetry }: SurvivalResultsProps) {
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    primaryRef.current?.focus();
  }, []);
  useResultShortcuts({ onRetry, onNext: onRetry });
  let bestLine: string | null = null;
  if (isBest) bestLine = t('New personal best');
  else if (best?.score !== undefined) bestLine = `${t('Your best')} ${best.score} ${t('clean words')}`;
  return (
    <div className="rf-results-main">
      <div className="rf-results-verdict">
        <h2 className="rf-results-title">{t('Time is up')}</h2>
        <p className="rf-results-hint">
          {t('You kept the clock running for')} {formatClock(snap.elapsedMs)}
        </p>
      </div>
      <div className="rf-results-hero">
        <b className="rf-results-speed">{snap.cleanWords}</b>
        <span className="rf-results-unit">{t('clean words')}</span>
        {bestLine !== null && <em className={`rf-results-best${isBest ? ' is-new' : ''}`}>{bestLine}</em>}
      </div>
      <dl className="rf-results-facts">
        <div>
          <dt>{t('Speed')}</dt>
          <dd>{formatSpeed(snap.wpm, speedUnit)} {speedUnitLabel(speedUnit)}</dd>
        </div>
        <div>
          <dt>{t('Accuracy')}</dt>
          <dd>{formatPercent(snap.accuracy)}%</dd>
        </div>
        <div>
          <dt>{t('Longest run')}</dt>
          <dd>{snap.bestStreak}</dd>
        </div>
        <div>
          <dt>{t('Errors')}</dt>
          <dd>{snap.errors}</dd>
        </div>
      </dl>
      <div className="rf-results-actions">
        <Button ref={primaryRef} variant="primary" onClick={onRetry} kbd="Enter">
          {t('Play again')}
        </Button>
      </div>
    </div>
  );
}
