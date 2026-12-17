// App.tsx — composition root: settings, translations, sounds, the keyboard engine, the
// generated curriculum and the three modes (training, flow, arcade).
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from 'react';
import { rateLesson } from '@rafale/core';
import type { PressOutcome } from '@rafale/core';
import {
  ComboHint,
  FirstRunCard,
  HintBar,
  Icon,
  KeyboardPicker,
  LessonPicker,
  ResultsPanel,
  SettingsDrawer,
  SmartKeyboard,
  StatsBar,
  TypingArea,
  applyTheme,
  comboHighlightKeys,
  createTypingSfx,
  findCourse,
  findLesson,
  keyboardShortLabel,
  msg,
  nextLessonRef,
  resolveLessonRef,
  tipsForKeys,
  translatorFor,
  useAutoPause,
  useKeyboardEngine,
  useLessonSession,
  useSettings,
  useSmartTypingInput,
} from '@rafale/ui';
import type { KeyboardSelection, LessonRef, ModeId, ModePrefs, TypingSfx, TypingSfxKind } from '@rafale/ui';
import { curriculumFor } from './curriculum-data';
import { keyboardLayouts } from './keyboard-data';
import { ErrorBoundary } from './ErrorBoundary';

// Flow and Arcade live in their own chunks, loaded on first use.
const FlowMode = lazy(() => import('./modes/FlowMode').then((m) => ({ default: m.FlowMode })));
const ArcadeMode = lazy(() => import('./modes/ArcadeMode').then((m) => ({ default: m.ArcadeMode })));

const MODE_TABS: ReadonlyArray<{ id: ModeId; label: string; color: string }> = [
  { id: 'training', label: msg('Training'), color: 'var(--mode-training)' },
  { id: 'flow', label: msg('Flow'), color: 'var(--mode-flow)' },
  { id: 'arcade', label: msg('Arcade'), color: 'var(--mode-arcade)' },
];

const HOME_ROW_CODES = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'] as const;

/** Logo: a keycap with a lightning bolt, in the brand gradient. */
function LogoMark() {
  return (
    <svg className="rf-logo-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="rf-logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E3D9FC" />
          <stop offset="0.55" stopColor="#BF40FA" />
          <stop offset="1" stopColor="#6A47E8" />
        </linearGradient>
      </defs>
      <rect className="rf-logo-cap" x="3" y="4" width="26" height="24" rx="7" strokeWidth="1.6" />
      <path className="rf-logo-bolt" d="M17.6 8.5 11 17.4h4.6l-1.4 6.1 6.8-9.2h-4.7l1.3-5.8Z" />
    </svg>
  );
}

/** Measures the active tab and exposes its position to the sliding indicator. */
function useTabIndicator(activeKey: string, labelKey: string) {
  const navRef = useRef<HTMLElement | null>(null);
  const [style, setStyle] = useState<CSSProperties>({});
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (nav === null) return;
    const measure = () => {
      const active = nav.querySelector<HTMLElement>('[aria-selected="true"]');
      if (active === null || active.offsetWidth === 0) return;
      setStyle({ ['--ind-x' as string]: `${active.offsetLeft}px`, ['--ind-w' as string]: `${active.offsetWidth}px` });
      setReady(true);
    };
    measure();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(nav);
    }
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [activeKey, labelKey]);
  return { navRef, style, ready };
}

export function App() {
  const [settings, updateSettings] = useSettings();
  const t = useMemo(() => translatorFor(settings.locale), [settings.locale]);

  useEffect(() => {
    applyTheme();
    document.documentElement.lang = settings.locale;
  }, [settings.locale]);

  // ---- Keyboard engine (shared by every mode) ----
  const keyboard = useKeyboardEngine({
    layouts: keyboardLayouts,
    selection: settings.keyboard,
    onChange: (next: KeyboardSelection) => updateSettings({ keyboard: next }),
  });
  const [keyboardPickerOpen, setKeyboardPickerOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [onboardingHidden, setOnboardingHidden] = useState(false);
  // The first-run card can be dismissed for good (setting) or just for this session.
  const onboardingOpen = !settings.onboardingDismissed && !onboardingHidden && !drawerOpen && !keyboardPickerOpen;
  // While a dialog or card is open, typing areas must not steal focus.
  const modalBlocking = drawerOpen || keyboardPickerOpen || onboardingOpen;
  const homeChars = useMemo(
    () => HOME_ROW_CODES.map((code) => keyboard.layout.keys[code]?.normal ?? ''),
    [keyboard.layout],
  );

  // ---- Curriculum and lesson selection (remembered in settings) ----
  const curriculum = useMemo(() => curriculumFor(keyboard.layout), [keyboard.layout]);
  const selection = resolveLessonRef(
    curriculum,
    settings.modePrefs.lastCourseId,
    settings.modePrefs.lastLessonId,
  );
  const course = selection !== null ? findCourse(curriculum, selection.courseId) : undefined;
  const lesson = selection !== null ? findLesson(course, selection.lessonId) : undefined;

  const selectLesson = useCallback(
    (ref: LessonRef) => {
      updateSettings({
        modePrefs: { ...settings.modePrefs, lastCourseId: ref.courseId, lastLessonId: ref.lessonId },
      });
    },
    [settings.modePrefs, updateSettings],
  );

  // ---- Sounds: synthesized on demand, nothing to preload ----
  const sfxRef = useRef<TypingSfx | null>(null);
  if (sfxRef.current === null) sfxRef.current = createTypingSfx({ volume: settings.volume, muted: settings.muted });
  useEffect(() => {
    sfxRef.current?.setVolume(settings.volume);
    sfxRef.current?.setMuted(settings.muted);
  }, [settings.volume, settings.muted]);
  useEffect(() => () => sfxRef.current?.dispose(), []);
  const keySoundsRef = useRef(settings.keySounds);
  keySoundsRef.current = settings.keySounds;
  const playSound = useCallback((kind: TypingSfxKind) => {
    if (kind === 'key' && !keySoundsRef.current) return;
    sfxRef.current?.play(kind);
  }, []);
  const toggleMute = useCallback(() => updateSettings({ muted: !settings.muted }), [settings.muted, updateSettings]);

  // ---- Modes ----
  const activeMode = settings.modePrefs.activeMode;
  const tabs = useTabIndicator(activeMode, settings.locale);
  const [flowFocus, setFlowFocus] = useState(false);
  // When the mode is switched from the tab bar with arrow keys, the new mode must not take focus.
  const autoFocusModeOnMount = useRef(true);
  const updateModePrefs = useCallback(
    (patch: Partial<ModePrefs>) => updateSettings({ modePrefs: { ...settings.modePrefs, ...patch } }),
    [settings.modePrefs, updateSettings],
  );
  const changeMode = useCallback(
    (mode: ModeId) => {
      setFlowFocus(false);
      updateSettings({ modePrefs: { ...settings.modePrefs, activeMode: mode } });
    },
    [settings.modePrefs, updateSettings],
  );

  const handleModeKeys = useCallback(
    (e: ReactKeyboardEvent<HTMLElement>) => {
      const i = MODE_TABS.findIndex((m) => m.id === activeMode);
      if (i < 0) return;
      let next = -1;
      if (e.key === 'ArrowRight') next = (i + 1) % MODE_TABS.length;
      else if (e.key === 'ArrowLeft') next = (i - 1 + MODE_TABS.length) % MODE_TABS.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = MODE_TABS.length - 1;
      if (next < 0) return;
      e.preventDefault();
      const target = MODE_TABS[next]!;
      autoFocusModeOnMount.current = false;
      changeMode(target.id);
      // Keep focus on the tab bar once the new mode has mounted.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => document.getElementById(`rf-mode-${target.id}`)?.focus());
      });
    },
    [activeMode, changeMode],
  );

  // ---- Lesson session ----
  const text = lesson?.text ?? '';
  const onFeedback = useCallback(
    (event: PressOutcome | 'finished') => {
      if (event === 'correct') playSound('key');
      else if (event === 'wrong') playSound('error');
      else if (event === 'finished') playSound('complete');
    },
    [playSound],
  );
  const session = useLessonSession({
    text,
    errorMode: settings.errorMode,
    allowBackspace: settings.backspace,
    onFeedback,
  });
  const rating = course !== undefined ? rateLesson(session.stats, course.goals) : null;

  // Auto-pause while a dialog is open, when the window loses focus or the app is hidden.
  useAutoPause({
    active: activeMode === 'training' && session.state === 'active',
    blocked: modalBlocking,
    onPause: session.pause,
  });
  // Leaving the training mode pauses the lesson; it resumes where it stopped.
  useEffect(() => {
    if (activeMode !== 'training' && session.state === 'active') session.pause();
  }, [activeMode, session.state, session.pause]);

  // Screen readers only hear state changes, never every key.
  const [announcement, setAnnouncement] = useState('');
  const prevSessionState = useRef(session.state);
  useEffect(() => {
    const prev = prevSessionState.current;
    if (prev !== session.state) {
      if (session.state === 'active' && prev === 'idle') setAnnouncement(t('Lesson started'));
      else if (session.state === 'active' && prev === 'paused') setAnnouncement(t('Resumed'));
      else if (session.state === 'paused') setAnnouncement(t('Paused'));
      else if (session.state === 'finished') setAnnouncement(t('Lesson finished'));
      prevSessionState.current = session.state;
    }
  }, [session.state, t]);

  // ---- Layout-aware input (physical key → selected layout, dead keys) ----
  const smartInput = useSmartTypingInput({ layout: keyboard.layout, onKey: session.press });
  const resetSmartInput = smartInput.reset;
  useEffect(() => {
    resetSmartInput();
  }, [text, resetSmartInput]);

  // Physical keys held down → key press animation on the on-screen keyboard.
  const [pressedKeys, setPressedKeys] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      setPressedKeys((prev) => {
        if (prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });
    };
    const up = (e: KeyboardEvent) => {
      setPressedKeys((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };
    const clear = () => setPressedKeys(new Set());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, []);

  // ---- Target key highlight and finger hints ----
  const combo = keyboard.comboFor(session.expectedChar);
  let activeStep = 0;
  if (smartInput.pendingDead !== null && combo !== null && combo.length > 1) {
    const first = combo[0];
    if (first !== undefined && 'dead' in first && first.dead === smartInput.pendingDead) activeStep = 1;
  }
  const comboNeedsHint = combo !== null && combo.some((step) => step.modifiers.length > 0 || 'dead' in step);
  const activeKeys = combo === null ? [] : [...comboHighlightKeys(keyboard.geometry, combo, activeStep).keys()];
  const activeTips = tipsForKeys(keyboard.geometry, activeKeys);

  // ---- Focus and actions ----
  const mainRef = useRef<HTMLElement | null>(null);
  const focusTyping = useCallback(() => {
    requestAnimationFrame(() => {
      mainRef.current?.querySelector<HTMLElement>('.rf-typing')?.focus();
    });
  }, []);
  // After a dialog closes, give focus back to a paused lesson so "press any key" works. Only on
  // the open → closed transition, so a lesson paused by focus loss is not grabbed back.
  const wasModalOpenRef = useRef(false);
  useEffect(() => {
    const modalOpen = drawerOpen || keyboardPickerOpen;
    if (wasModalOpenRef.current && !modalOpen && activeMode === 'training' && session.state === 'paused') {
      focusTyping();
    }
    wasModalOpenRef.current = modalOpen;
  }, [drawerOpen, keyboardPickerOpen, activeMode, session.state, focusTyping]);
  const pauseOnTypingFocusLoss = useCallback(() => {
    if (session.state === 'active') session.pause();
  }, [session.state, session.pause]);
  const focusActiveArea = useCallback(() => {
    requestAnimationFrame(() => {
      const selector = activeMode === 'training' ? '.rf-typing' : activeMode === 'flow' ? '.rf-flow' : '.rf-arcade';
      mainRef.current?.querySelector<HTMLElement>(selector)?.focus();
    });
  }, [activeMode]);
  const finishOnboarding = useCallback(
    (dontShowAgain: boolean) => {
      if (dontShowAgain) updateSettings({ onboardingDismissed: true });
      setOnboardingHidden(true);
      focusActiveArea();
    },
    [updateSettings, focusActiveArea],
  );
  const resumeSession = useCallback(() => {
    session.resume();
    focusTyping();
  }, [session, focusTyping]);
  const restart = useCallback(() => {
    resetSmartInput();
    session.restart();
    focusTyping();
  }, [session, focusTyping, resetSmartInput]);
  const next = selection !== null ? nextLessonRef(curriculum, selection) : null;
  const goNext =
    next !== null
      ? () => {
          selectLesson(next);
          focusTyping();
        }
      : null;

  if (selection === null || lesson === undefined || course === undefined) {
    return (
      <div className="rf-app">
        <p>{t('No lessons available.')}</p>
      </div>
    );
  }

  return (
    <div className={`rf-app${flowFocus ? ' rf-focus' : ''}`} data-mode={activeMode}>
      <header className="rf-head">
        <h1 className="rf-logo">
          <LogoMark />
          <span className="rf-logo-text">Rafale</span>
        </h1>
        <nav
          ref={tabs.navRef}
          className="rf-modes"
          role="tablist"
          aria-label={t('Modes')}
          onKeyDown={handleModeKeys}
          style={tabs.style}
          data-ready={tabs.ready ? 'true' : 'false'}
        >
          {MODE_TABS.map((m) => (
            <button
              key={m.id}
              id={`rf-mode-${m.id}`}
              type="button"
              role="tab"
              className={`rf-mode-tab${activeMode === m.id ? ' is-active' : ''}`}
              aria-selected={activeMode === m.id}
              tabIndex={activeMode === m.id ? 0 : -1}
              style={{ ['--tab-color' as string]: m.color }}
              onClick={() => {
                autoFocusModeOnMount.current = true;
                changeMode(m.id);
              }}
            >
              <span className="rf-mode-tab-dot" aria-hidden="true" />
              {t(m.label)}
            </button>
          ))}
        </nav>
        {activeMode === 'training' && (
          <div className="rf-course-slot">
            <LessonPicker
              curriculum={curriculum}
              courseId={selection.courseId}
              lessonId={selection.lessonId}
              onSelect={selectLesson}
              t={t}
            />
          </div>
        )}
        <div className="rf-head-actions">
          <button
            type="button"
            className="rf-btn rf-head-kbd"
            onClick={() => setKeyboardPickerOpen(true)}
            aria-label={t('Select keyboard')}
            title={keyboard.label}
          >
            <Icon name="keyboard" size={16} />
            <span className="rf-head-kbd-label">{keyboardShortLabel(keyboard.layout)}</span>
          </button>
          {activeMode === 'training' && (
            <>
              <button
                type="button"
                className="rf-btn rf-head-pause"
                disabled={session.state === 'idle' || session.state === 'finished'}
                onClick={session.state === 'paused' ? resumeSession : session.pause}
                aria-label={session.state === 'paused' ? t('Resume') : t('Pause')}
              >
                <Icon name={session.state === 'paused' ? 'play' : 'pause'} size={16} />
                <span className="rf-btn-label">{session.state === 'paused' ? t('Resume') : t('Pause')}</span>
              </button>
              <button type="button" className="rf-btn rf-head-restart" onClick={restart} aria-label={t('Restart')}>
                <Icon name="restart" size={16} />
                <span className="rf-btn-label">{t('Restart')}</span>
              </button>
            </>
          )}
          <button
            type="button"
            className="rf-btn rf-btn-icon"
            onClick={() => setDrawerOpen(true)}
            aria-label={t('Settings')}
            title={t('Settings')}
          >
            <Icon name="settings" />
          </button>
        </div>
      </header>

      <span className="rf-sr-only" role="status" aria-live="polite">
        {announcement}
      </span>

      <main className="rf-main" ref={mainRef}>
        {activeMode === 'training' ? (
          session.state === 'finished' && rating !== null ? (
            <ResultsPanel
              stats={session.stats}
              rating={rating}
              goals={course.goals}
              speedUnit={settings.speedUnit}
              t={t}
              onRetry={restart}
              onNext={goNext}
              onClose={restart}
            />
          ) : (
            <>
              <TypingArea
                text={text}
                results={session.results}
                position={session.position}
                paused={session.state === 'paused'}
                pausedHint={t('Paused — press any key to resume')}
                focusLostHint={t('Click or press any key to continue')}
                onFocusLost={pauseOnTypingFocusLoss}
                onResume={resumeSession}
                wrongTick={session.wrongTick}
                autoFocus={!modalBlocking}
                ariaLabel={t('Typing area')}
                onKey={session.press}
                onKeyEvent={smartInput.handleKeyDown}
              />
              <StatsBar stats={session.stats} speedUnit={settings.speedUnit} t={t} />
              <HintBar
                state={session.state}
                idleHint={msg('Start by pressing any key')}
                pausedHint={msg('Paused')}
                homeChars={homeChars}
                t={t}
              />
              {comboNeedsHint && (
                <div className="rf-combo-row">
                  <ComboHint steps={combo} activeStep={activeStep} layout={keyboard.layout} />
                </div>
              )}
              <div className="rf-lower">
                <div className="rf-lower-kbd">
                  <SmartKeyboard
                    layout={keyboard.layout}
                    geometry={keyboard.geometry}
                    combo={combo}
                    activeStep={activeStep}
                    pressedKeys={pressedKeys}
                    showFingerColors={settings.fingerColors}
                    showHands={settings.handGuide}
                    activeTips={activeTips}
                    fit
                    t={t}
                  />
                </div>
              </div>
            </>
          )
        ) : (
          <Suspense
            fallback={
              <div className="rf-loading" role="status">
                {t('Loading…')}
              </div>
            }
          >
            <ErrorBoundary key={activeMode} title={t('Mode failed to load')} retryLabel={t('Reload mode')}>
              {activeMode === 'flow' ? (
                <FlowMode
                  prefs={settings.modePrefs}
                  onChangePrefs={updateModePrefs}
                  keyboard={keyboard}
                  onFocusChange={setFlowFocus}
                  onSound={playSound}
                  t={t}
                  autoFocusOnMount={autoFocusModeOnMount.current && !onboardingOpen}
                />
              ) : (
                <ArcadeMode
                  prefs={settings.modePrefs}
                  onChangePrefs={updateModePrefs}
                  keyboard={keyboard}
                  volume={settings.volume}
                  muted={settings.muted}
                  onToggleMute={toggleMute}
                  t={t}
                  autoFocusOnMount={autoFocusModeOnMount.current && !onboardingOpen}
                />
              )}
            </ErrorBoundary>
          </Suspense>
        )}
      </main>

      <SettingsDrawer
        open={drawerOpen}
        settings={settings}
        onChange={updateSettings}
        onClose={() => setDrawerOpen(false)}
        onTestSound={() => sfxRef.current?.play('complete')}
        t={t}
      />

      <KeyboardPicker
        open={keyboardPickerOpen}
        onClose={() => setKeyboardPickerOpen(false)}
        layouts={keyboardLayouts}
        selection={settings.keyboard}
        onChange={(nextKeyboard) => updateSettings({ keyboard: nextKeyboard })}
        t={t}
      />

      <FirstRunCard
        open={onboardingOpen}
        keyboardLabel={keyboard.layout.name}
        mode={activeMode}
        onModeChange={(mode) => {
          autoFocusModeOnMount.current = true;
          changeMode(mode);
        }}
        onChooseKeyboard={() => setKeyboardPickerOpen(true)}
        onFinish={finishOnboarding}
        onClose={() => {
          setOnboardingHidden(true);
          focusActiveArea();
        }}
        t={t}
      />
    </div>
  );
}
