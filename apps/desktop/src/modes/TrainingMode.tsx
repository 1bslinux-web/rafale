// TrainingMode.tsx — structured lessons: the lesson picker in the context bar, the line to type
// with the caret, its speed trail and the ghost of your best attempt, the live readout, the
// on-screen keyboard, and the result with the keys that slowed you down. Every finished lesson
// is recorded in the history. A text from the copy desk can stand in for a lesson.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ghostLeadMs, ghostPosition, lessonStars, rateLesson, readGhost } from '@rafale/core';
import type { CleanKind, Curriculum, LessonGoals, PersonalBest, PressOutcome, StumbleReport } from '@rafale/core';
import {
  ComboHint,
  HintBar,
  Icon,
  LessonPicker,
  ResultsPanel,
  SmartKeyboard,
  StatsBar,
  TypingArea,
  comboHighlightKeys,
  customLessonTrack,
  findCourse,
  findLesson,
  historyStore,
  keyVariantOf,
  msg,
  nextLessonRef,
  recordSession,
  resolveLessonRef,
  tipsForKeys,
  trainingTrack,
  useAutoPause,
  useCapsLock,
  useHistory,
  useLessonSession,
  useMetronome,
  useSmartTypingInput,
} from '@rafale/ui';
import type { AppSettings, KeyboardEngine, KeyVariant, LessonRef, Translator, TypingSfxKind } from '@rafale/ui';

const HOME_ROW_CODES = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'] as const;
/** Goals for your own text: there is no course to take them from. */
const CUSTOM_GOALS: LessonGoals = { accuracy: 94, wpm: 30 };
/** Correct keys counted over this window for the caret's speed trail. */
const SPEED_WINDOW_MS = 2500;

export interface CustomLesson {
  title: string;
  text: string;
  /** Code is typed position by position in Flow; prose realigns on Space. */
  kind?: CleanKind;
}

export interface TrainingModeProps {
  settings: AppSettings;
  keyboard: KeyboardEngine;
  curriculum: Curriculum;
  onSelectLesson: (ref: LessonRef) => void;
  onSound: (kind: TypingSfxKind, variant?: KeyVariant) => void;
  t: Translator;
  /** A dialog or card is open: do not take focus, pause the lesson. */
  modalBlocking: boolean;
  /** The settings drawer or the keyboard picker is open (focus returns when it closes). */
  dialogOpen: boolean;
  onFocusChange: (focused: boolean) => void;
  custom: CustomLesson | null;
  onClearCustom: () => void;
  autoFocusOnMount: boolean;
}

/** 0..1 speed of the last few seconds, from correct keys per minute. */
function recentSpeed(log: readonly { t: number; ok: boolean; typed: string }[], now: number): number {
  let count = 0;
  for (let i = log.length - 1; i >= 0; i--) {
    const k = log[i]!;
    if (now - k.t > SPEED_WINDOW_MS) break;
    if (k.ok && k.typed !== '\b') count++;
  }
  const wpm = (count / 5) * (60_000 / SPEED_WINDOW_MS);
  return Math.min(1, Math.max(0, (wpm - 12) / 70));
}

export function TrainingMode({
  settings,
  keyboard,
  curriculum,
  onSelectLesson,
  onSound,
  t,
  modalBlocking,
  dialogOpen,
  onFocusChange,
  custom,
  onClearCustom,
  autoFocusOnMount,
}: TrainingModeProps) {
  const history = useHistory();
  const layoutId = keyboard.layout.id;
  const selection = resolveLessonRef(curriculum, settings.modePrefs.lastCourseId, settings.modePrefs.lastLessonId);
  const course = selection !== null ? findCourse(curriculum, selection.courseId) : undefined;
  const lesson = selection !== null ? findLesson(course, selection.lessonId) : undefined;
  const stars = useMemo(() => lessonStars(history, layoutId), [history, layoutId]);

  const text = custom?.text ?? lesson?.text ?? '';
  const goals = custom !== null ? CUSTOM_GOALS : (course?.goals ?? CUSTOM_GOALS);
  const track =
    custom !== null
      ? customLessonTrack(layoutId, custom.text)
      : selection !== null
        ? trainingTrack(layoutId, selection.courseId, selection.lessonId)
        : '';

  // ---- Session and sounds ----
  const expectedRef = useRef<string | null>(null);
  const onFeedback = useCallback(
    (event: PressOutcome | 'finished') => {
      if (event === 'correct') onSound('key', keyVariantOf(expectedRef.current));
      else if (event === 'wrong') onSound('error');
      else if (event === 'finished') onSound('complete');
    },
    [onSound],
  );
  const session = useLessonSession({
    text,
    errorMode: settings.errorMode,
    allowBackspace: settings.backspace,
    onFeedback,
  });
  const capsLock = useCapsLock();
  useMetronome(session.state === 'active', settings.metronomeWpm, () => onSound('beat'));
  expectedRef.current = session.expectedChar;
  const rating = rateLesson(session.stats, goals);

  // ---- Ghost of the best attempt ----
  const ghost = useMemo(
    () => (settings.ghost && track !== '' ? readGhost(history, track) : undefined),
    // The ghost is read once per attempt, so a new best does not replace it mid-lesson.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings.ghost, track, session.state === 'idle'],
  );
  const [ghostIndex, setGhostIndex] = useState<number | null>(null);
  const [speed, setSpeed] = useState(0);
  const elapsed = session.elapsed;
  const keyLogRef = useRef(session.keyLog);
  keyLogRef.current = session.keyLog;
  useEffect(() => {
    if (session.state !== 'active') {
      if (session.state === 'idle') {
        setGhostIndex(ghost !== undefined ? 0 : null);
        setSpeed(0);
      }
      return;
    }
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 50) return;
      last = now;
      const ms = elapsed();
      if (ghost !== undefined) {
        const i = Math.min(ghostPosition(ghost.marks, ms), text.length);
        setGhostIndex((prev) => (prev === i ? prev : i));
      }
      const s = Math.round(recentSpeed(keyLogRef.current, ms) * 20) / 20;
      setSpeed((prev) => (prev === s ? prev : s));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [session.state, ghost, elapsed, text.length]);
  const lead =
    ghost !== undefined && session.state !== 'idle'
      ? ghostLeadMs(ghost.marks, session.position, session.stats.elapsedMs)
      : null;

  // ---- Recording: once per finished attempt ----
  const [outcome, setOutcome] = useState<{
    report?: StumbleReport;
    previousBest?: PersonalBest;
    isBest: boolean;
  } | null>(null);
  const prevState = useRef(session.state);
  useEffect(() => {
    const was = prevState.current;
    prevState.current = session.state;
    if (session.state !== 'finished') {
      if (outcome !== null) setOutcome(null);
      return;
    }
    if (was === 'finished') return;
    const stats = session.stats;
    if (stats.correctChars === 0) return;
    const result = recordSession(historyStore(), {
      mode: 'training',
      track,
      layoutId,
      startedAt: Date.now() - stats.elapsedMs,
      durationMs: stats.elapsedMs,
      wpm: stats.wpm,
      accuracy: stats.accuracy,
      chars: stats.correctChars,
      errors: stats.wrongKeystrokes,
      stars: rating.stars,
      ...(custom === null && selection !== null
        ? { lesson: { courseId: selection.courseId, lessonId: selection.lessonId } }
        : {}),
      keystrokes: session.keyLog,
      ghost: true,
    });
    setOutcome({
      ...(result.report !== undefined ? { report: result.report } : {}),
      ...(result.previousBest !== undefined ? { previousBest: result.previousBest } : {}),
      isBest: result.isBest,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.state]);

  // ---- Pausing and focus ----
  useAutoPause({ active: session.state === 'active', blocked: modalBlocking, onPause: session.pause });
  useEffect(() => {
    onFocusChange(settings.modePrefs.focusMode && session.state === 'active');
  }, [settings.modePrefs.focusMode, session.state, onFocusChange]);
  useEffect(() => () => onFocusChange(false), [onFocusChange]);

  const [announcement, setAnnouncement] = useState('');
  const prevAnnounced = useRef(session.state);
  useEffect(() => {
    const prev = prevAnnounced.current;
    if (prev === session.state) return;
    if (session.state === 'active' && prev === 'idle') setAnnouncement(t('Lesson started'));
    else if (session.state === 'active' && prev === 'paused') setAnnouncement(t('Resumed'));
    else if (session.state === 'paused') setAnnouncement(t('Paused'));
    else if (session.state === 'finished') setAnnouncement(t('Lesson finished'));
    prevAnnounced.current = session.state;
  }, [session.state, t]);

  const smartInput = useSmartTypingInput({ layout: keyboard.layout, onKey: session.press });
  const resetSmartInput = smartInput.reset;
  useEffect(() => {
    resetSmartInput();
  }, [text, resetSmartInput]);
  const combo = keyboard.comboFor(session.expectedChar);
  let activeStep = 0;
  if (smartInput.pendingDead !== null && combo !== null && combo.length > 1) {
    const first = combo[0];
    if (first !== undefined && 'dead' in first && first.dead === smartInput.pendingDead) activeStep = 1;
  }
  const comboNeedsHint = combo !== null && combo.some((step) => step.modifiers.length > 0 || 'dead' in step);
  const activeKeySig = useMemo(
    () => (combo === null ? '' : [...comboHighlightKeys(keyboard.geometry, combo, activeStep).keys()].join(',')),
    [keyboard.geometry, combo, activeStep],
  );
  const activeTips = useMemo(
    () => tipsForKeys(keyboard.geometry, activeKeySig === '' ? [] : activeKeySig.split(',')),
    [keyboard.geometry, activeKeySig],
  );
  const homeChars = useMemo(
    () => HOME_ROW_CODES.map((code) => keyboard.layout.keys[code]?.normal ?? ''),
    [keyboard.layout],
  );

  const mainRef = useRef<HTMLElement | null>(null);
  const focusTyping = useCallback(() => {
    requestAnimationFrame(() => mainRef.current?.querySelector<HTMLElement>('.rf-typing')?.focus());
  }, []);
  const wasDialogOpen = useRef(false);
  useEffect(() => {
    if (wasDialogOpen.current && !dialogOpen && session.state === 'paused') focusTyping();
    wasDialogOpen.current = dialogOpen;
  }, [dialogOpen, session.state, focusTyping]);
  const pauseOnFocusLoss = useCallback(() => {
    if (session.state === 'active') session.pause();
  }, [session]);
  const resume = useCallback(() => {
    session.resume();
    focusTyping();
  }, [session, focusTyping]);
  const restart = useCallback(() => {
    resetSmartInput();
    session.restart();
    focusTyping();
  }, [session, focusTyping, resetSmartInput]);
  const next = custom === null && selection !== null ? nextLessonRef(curriculum, selection) : null;
  const goNext =
    next !== null
      ? () => {
          onSelectLesson(next);
          focusTyping();
        }
      : null;

  if (text.length === 0) {
    return (
      <main className="rf-main">
        <p>{t('No lessons available.')}</p>
      </main>
    );
  }

  const ghostProgress =
    ghost !== undefined && ghostIndex !== null && session.state !== 'idle' ? (ghostIndex / text.length) * 100 : null;

  return (
    <>
      <header className="rf-context">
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
          selection !== null && (
            <LessonPicker
              curriculum={curriculum}
              courseId={selection.courseId}
              lessonId={selection.lessonId}
              onSelect={onSelectLesson}
              t={t}
              stars={stars}
            />
          )
        )}
        <div className="rf-context-actions">
          <button
            type="button"
            className="rf-btn rf-btn-ghost"
            disabled={session.state === 'idle' || session.state === 'finished'}
            onClick={session.state === 'paused' ? resume : session.pause}
          >
            <Icon name={session.state === 'paused' ? 'play' : 'pause'} size={16} />
            <span className="rf-btn-label">{session.state === 'paused' ? t('Resume') : t('Pause')}</span>
          </button>
          <button type="button" className="rf-btn rf-btn-ghost" onClick={restart}>
            <Icon name="restart" size={16} />
            <span className="rf-btn-label">{t('Restart')}</span>
          </button>
        </div>
      </header>

      <span className="rf-sr-only" role="status" aria-live="polite">
        {announcement}
      </span>

      <main className="rf-main" ref={mainRef}>
        {session.state === 'finished' ? (
          <ResultsPanel
            stats={session.stats}
            rating={rating}
            goals={goals}
            speedUnit={settings.speedUnit}
            t={t}
            onRetry={restart}
            onNext={goNext}
            onClose={restart}
            layout={keyboard.layout}
            {...(outcome?.report !== undefined ? { report: outcome.report } : {})}
            {...(outcome?.previousBest !== undefined ? { previousBest: outcome.previousBest } : {})}
            isBest={outcome?.isBest ?? false}
          />
        ) : (
          <>
            <div className="rf-train">
              <TypingArea
                text={text}
                results={session.results}
                position={session.position}
                fontScale={settings.fontScale}
                paused={session.state === 'paused'}
                pausedHint={t('Paused. Press any key to resume')}
                focusLostHint={t('Click or press any key to continue')}
                onFocusLost={pauseOnFocusLoss}
                onResume={resume}
                wrongTick={session.wrongTick}
                autoFocus={autoFocusOnMount && !modalBlocking}
                ariaLabel={t('Typing area')}
                onKey={session.press}
                onKeyEvent={smartInput.handleKeyDown}
                ghostIndex={ghost !== undefined && session.state !== 'idle' ? ghostIndex : null}
                speed={session.state === 'active' ? speed : 0}
              />
              <StatsBar
                stats={session.stats}
                speedUnit={settings.speedUnit}
                t={t}
                ghostLeadMs={lead}
                ghostProgress={ghostProgress}
              />
              <HintBar
                state={session.state}
                idleHint={
                  ghost !== undefined ? msg('Your ghost is waiting. Press any key to start') : msg('Start by pressing any key')
                }
                pausedHint={msg('Paused')}
                capsLock={capsLock}
                homeChars={homeChars}
                t={t}
              />
            </div>
            {comboNeedsHint && (
              <div className="rf-combo-row">
                <ComboHint steps={combo} activeStep={activeStep} layout={keyboard.layout} platform={keyboard.geometry.options.platform} t={t} />
              </div>
            )}
            <div className="rf-lower">
              <div className="rf-lower-kbd">
                <SmartKeyboard
                  layout={keyboard.layout}
                  geometry={keyboard.geometry}
                  combo={combo}
                  activeStep={activeStep}
                  trackPressed
                  showFingerColors={settings.fingerColors}
                  showHands={settings.handGuide}
                  activeTips={activeTips}
                  fit
                  t={t}
                />
              </div>
            </div>
          </>
        )}
      </main>
    </>
  );
}
