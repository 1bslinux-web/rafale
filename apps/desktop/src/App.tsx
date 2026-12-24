// App.tsx — composition root: settings, translations, sounds, the keyboard engine, the history,
// the side rail with the five modes and Progress, the copy desk (dropped or pasted text) and the
// dialogs. Each mode renders its own context bar and stage.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildWeakBigramsDrill, buildWeakKeysDrill } from '@rafale/core';
import { invoke, isTauri } from '@tauri-apps/api/core';
import {
  CommandPalette,
  CopyDesk,
  FirstRunCard,
  Icon,
  KeyboardPicker,
  Rail,
  SettingsDrawer,
  StorageToasts,
  THEME_IDS,
  THEME_LABELS,
  applyTheme,
  courseLabel,
  createTypingSfx,
  followKeyboardLanguage,
  keyboardCode,
  lessonLabel,
  msg,
  subscribeStorageError,
  translatorFor,
  typeableWords,
  useKeyboardEngine,
  useSettings,
} from '@rafale/ui';
import type {
  AppSettings,
  CommandItem,
  CopyDeskSource,
  CopyDeskTarget,
  KeyboardSelection,
  KeyVariant,
  LessonRef,
  ModeId,
  ModePrefs,
  RailItem,
  TypingSfx,
  TypingSfxKind,
  UpdatePanelProps,
} from '@rafale/ui';
import { curriculumFor } from './curriculum-data';
import { keyboardLayouts } from './keyboard-data';
import { getCachedWords1k, loadWords1k, practiceLanguageList } from './practice-data';
import { watchSystemKeyboard } from './systemKeyboard';
import { checkForUpdate, installUpdate, restartApp } from './updates';
import { ErrorBoundary } from './ErrorBoundary';
import { TrainingMode } from './modes/TrainingMode';
import type { CustomLesson } from './modes/TrainingMode';
import { readDroppedText } from './modes/dropText';

// The other modes live in their own chunks, loaded on first use.
const FlowMode = lazy(() => import('./modes/FlowMode').then((m) => ({ default: m.FlowMode })));
const SurvivalMode = lazy(() => import('./modes/SurvivalMode').then((m) => ({ default: m.SurvivalMode })));
const ZenMode = lazy(() => import('./modes/ZenMode').then((m) => ({ default: m.ZenMode })));
const ArcadeMode = lazy(() => import('./modes/ArcadeMode').then((m) => ({ default: m.ArcadeMode })));
const ProgressMode = lazy(() => import('./modes/ProgressMode').then((m) => ({ default: m.ProgressMode })));

type Screen = ModeId | 'progress';

const MODE_ITEMS: readonly RailItem<Screen>[] = [
  { id: 'training', label: msg('Training'), icon: 'target', color: 'var(--mode-training)' },
  { id: 'flow', label: msg('Flow'), icon: 'flow', color: 'var(--mode-flow)' },
  { id: 'survival', label: msg('Survival'), icon: 'stopwatch', color: 'var(--mode-survival)' },
  { id: 'zen', label: msg('Zen'), icon: 'zen', color: 'var(--mode-zen)' },
  { id: 'arcade', label: msg('Arcade'), icon: 'ship', color: 'var(--mode-arcade)' },
];
const EXTRA_ITEMS: readonly RailItem<Screen>[] = [
  { id: 'progress', label: msg('Progress'), icon: 'chart', color: 'var(--mode-training)' },
];

/** Logo: a keycap with a lightning bolt, in the brand gradient. */
function LogoMark() {
  return (
    <svg className="rf-logo-mark" viewBox="0 0 32 32" role="img" aria-label="Rafale" focusable="false">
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

/** Is the event target a place where pasting means editing text? */
function isEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (el === null) return false;
  return el.isContentEditable || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT';
}

export function App() {
  const [settings, updateSettings] = useSettings();
  const t = useMemo(() => translatorFor(settings.locale), [settings.locale]);
  const [storageErrors, setStorageErrors] = useState<readonly unknown[]>([]);
  useEffect(() => subscribeStorageError((error) => setStorageErrors((prev) => [...prev, error].slice(-20))), []);
  const dismissStorageErrors = useCallback(
    (done: readonly unknown[]) => setStorageErrors((prev) => prev.filter((error) => !done.includes(error))),
    [],
  );

  // ---- App version and in-app updates (desktop only) ----
  const [version, setVersion] = useState('');
  useEffect(() => {
    if (!isTauri()) return;
    let alive = true;
    void invoke<string>('app_version')
      .then((value) => {
        if (alive) setVersion(value);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const updates = useMemo<UpdatePanelProps | undefined>(
    () =>
      isTauri() && version !== ''
        ? { currentVersion: version, check: checkForUpdate, install: installUpdate, restart: restartApp, t }
        : undefined,
    [version, t],
  );

  useEffect(() => {
    applyTheme(settings.theme);
    document.documentElement.lang = settings.locale;
  }, [settings.theme, settings.locale]);

  // ---- Keyboard engine (shared by every mode) ----
  // A new keyboard language takes the word lists of the modes along with it.
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const changeKeyboard = useCallback(
    (next: KeyboardSelection, patch: Partial<AppSettings> = {}) => {
      const { keyboard: current, modePrefs } = settingsRef.current;
      updateSettings({
        ...patch,
        keyboard: next,
        modePrefs: followKeyboardLanguage(modePrefs, current.language, next.language),
      });
    },
    [updateSettings],
  );
  const keyboard = useKeyboardEngine({
    layouts: keyboardLayouts,
    selection: settings.keyboard,
    onChange: changeKeyboard,
  });
  const [layoutWords, setLayoutWords] = useState<string[] | undefined>(() =>
    getCachedWords1k(keyboard.layout.language),
  );
  useEffect(() => {
    const lang = keyboard.layout.language;
    const cached = getCachedWords1k(lang);
    if (cached !== undefined) {
      setLayoutWords(cached);
      return;
    }
    let alive = true;
    void loadWords1k(lang).then((words) => {
      if (alive) setLayoutWords(words);
    });
    return () => {
      alive = false;
    };
  }, [keyboard.layout.language]);
  const curriculum = useMemo(
    () => curriculumFor(keyboard.layout, layoutWords),
    [keyboard.layout, layoutWords],
  );

  // On the desktop, follow the system keyboard layout (Win+Space) unless the user pinned one.
  useEffect(() => {
    if (!settings.keyboardAuto) return;
    return watchSystemKeyboard(keyboardLayouts, (layout) => {
      const current = settingsRef.current.keyboard;
      if (current.layoutId === layout.id) return;
      changeKeyboard({ ...current, language: layout.language, layoutId: layout.id });
    });
  }, [settings.keyboardAuto, changeKeyboard]);

  // ---- Dialogs ----
  const [keyboardPickerOpen, setKeyboardPickerOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [onboardingHidden, setOnboardingHidden] = useState(false);
  const [desk, setDesk] = useState<{ open: boolean; source: CopyDeskSource | null }>({ open: false, source: null });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const onboardingOpen =
    !settings.onboardingDismissed &&
    !onboardingHidden &&
    !drawerOpen &&
    !keyboardPickerOpen &&
    !desk.open &&
    !paletteOpen;
  const dialogOpen = drawerOpen || keyboardPickerOpen || desk.open || paletteOpen;
  const modalBlocking = dialogOpen || onboardingOpen;

  // Ctrl+K (Cmd+K on macOS) opens the command palette unless another dialog is in front.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== 'k') return;
      if (paletteOpen) {
        event.preventDefault();
        setPaletteOpen(false);
        return;
      }
      if (modalBlocking) return;
      event.preventDefault();
      setPaletteOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen, modalBlocking]);

  // ---- Sounds: synthesized on demand, nothing to preload ----
  const sfxRef = useRef<TypingSfx | null>(null);
  const testSoundTimersRef = useRef<number[]>([]);
  if (sfxRef.current === null) {
    sfxRef.current = createTypingSfx({ volume: settings.volume, muted: settings.muted, profile: settings.keySoundProfile });
  }
  useEffect(() => {
    sfxRef.current?.setVolume(settings.volume);
    sfxRef.current?.setMuted(settings.muted);
    sfxRef.current?.setProfile(settings.keySoundProfile);
  }, [settings.volume, settings.muted, settings.keySoundProfile]);
  useEffect(
    () => () => {
      for (const id of testSoundTimersRef.current) window.clearTimeout(id);
      testSoundTimersRef.current = [];
      sfxRef.current?.dispose();
    },
    [],
  );
  const keySoundsRef = useRef(settings.keySounds);
  keySoundsRef.current = settings.keySounds;
  const playSound = useCallback((kind: TypingSfxKind, variant?: KeyVariant, level?: number) => {
    if ((kind === 'key' || kind === 'keyup') && !keySoundsRef.current) return;
    sfxRef.current?.play(kind, variant, level);
  }, []);
  const toggleMute = useCallback(() => updateSettings({ muted: !settings.muted }), [settings.muted, updateSettings]);

  // Real key-release sound for the typing stages (matches keydown profile without fake delays).
  useEffect(() => {
    if (!settings.keySounds || settings.muted || modalBlocking) return;
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Escape', 'Tab'].includes(e.key)) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('.rf-typing, .rf-flow, .rf-surv, .rf-zen') == null) return;
      const variant: KeyVariant =
        e.key === ' ' ? 'space' : e.key === 'Enter' ? 'enter' : e.key === 'Backspace' ? 'back' : 'normal';
      sfxRef.current?.play('keyup', variant);
    };
    window.addEventListener('keyup', onKeyUp);
    return () => window.removeEventListener('keyup', onKeyUp);
  }, [settings.keySounds, settings.muted, modalBlocking]);

  // ---- Screens ----
  const activeMode = settings.modePrefs.activeMode;
  const [showProgress, setShowProgress] = useState(false);
  const screen: Screen = showProgress ? 'progress' : activeMode;
  const [focus, setFocus] = useState(false);
  // A mode reached with the arrow keys must not take the focus away from the rail.
  const autoFocusModeOnMount = useRef(true);
  const updateModePrefs = useCallback(
    (patch: Partial<ModePrefs>) => updateSettings({ modePrefs: { ...settings.modePrefs, ...patch } }),
    [settings.modePrefs, updateSettings],
  );
  const select = useCallback(
    (next: Screen, byKeyboard = false) => {
      autoFocusModeOnMount.current = !byKeyboard;
      setFocus(false);
      if (next === 'progress') {
        setShowProgress(true);
        return;
      }
      setShowProgress(false);
      if (next !== activeMode) updateSettings({ modePrefs: { ...settings.modePrefs, activeMode: next } });
    },
    [activeMode, settings.modePrefs, updateSettings],
  );
  const selectLesson = useCallback(
    (ref: LessonRef) => updateModePrefs({ lastCourseId: ref.courseId, lastLessonId: ref.lessonId }),
    [updateModePrefs],
  );

  // ---- Your own text: one per mode that can take it ----
  const [custom, setCustom] = useState<{ target: CopyDeskTarget; lesson: CustomLesson } | null>(null);
  const customFor = (target: CopyDeskTarget) => (custom !== null && custom.target === target ? custom.lesson : null);
  const clearCustom = useCallback(() => setCustom(null), []);

  // Opens a curriculum lesson in Training with one atomic settings update, so the lesson
  // choice cannot be overwritten by the mode switch in the same tick.
  const openLesson = useCallback(
    (ref: LessonRef) => {
      clearCustom();
      updateSettings({
        modePrefs: {
          ...settings.modePrefs,
          activeMode: 'training',
          lastCourseId: ref.courseId,
          lastLessonId: ref.lessonId,
        },
      });
      autoFocusModeOnMount.current = true;
      setFocus(false);
      setShowProgress(false);
    },
    [settings.modePrefs, updateSettings, clearCustom],
  );
  const openText = useCallback(
    (target: CopyDeskTarget, text: CustomLesson) => {
      setCustom({ target, lesson: text });
      setDesk({ open: false, source: null });
      select(target);
    },
    [select],
  );

  // A short lesson from the words of the practice language that use the weakest keys.
  const practiceWeakKeys = useCallback(
    (chars: readonly string[]) => {
      const preferred = settings.modePrefs.practiceLanguage;
      const layout = keyboard.layout;
      const languages = [...practiceLanguageList].sort(
        (a, b) => Number(b.id === preferred) - Number(a.id === preferred),
      );
      void (async () => {
        let text = '';
        for (const lang of languages) {
          const words = await loadWords1k(lang.id);
          const pool = typeableWords(layout, words);
          text = buildWeakKeysDrill(pool, chars, { locale: lang.id });
          if (text !== '') break;
        }
        // No word uses these keys (rare punctuation…): drill the characters themselves.
        if (text === '') text = Array.from({ length: 6 }, () => chars.join(' ')).join(' ');
        openText('training', { title: t('Weak keys'), text });
      })();
    },
    [settings.modePrefs.practiceLanguage, keyboard.layout, openText, t],
  );

  // A short lesson from the words of the practice language that contain the weakest bigrams.
  const practiceWeakBigrams = useCallback(
    (bigrams: readonly string[]) => {
      const preferred = settings.modePrefs.practiceLanguage;
      const layout = keyboard.layout;
      const languages = [...practiceLanguageList].sort(
        (a, b) => Number(b.id === preferred) - Number(a.id === preferred),
      );
      void (async () => {
        let text = '';
        for (const lang of languages) {
          const words = await loadWords1k(lang.id);
          const pool = typeableWords(layout, words);
          text = buildWeakBigramsDrill(pool, bigrams, { locale: lang.id });
          if (text !== '') break;
        }
        if (text === '') text = Array.from({ length: 6 }, () => bigrams.join(' ')).join(' ');
        openText('training', { title: t('Weak bigrams'), text });
      })();
    },
    [settings.modePrefs.practiceLanguage, keyboard.layout, openText, t],
  );

  // Commands of the Ctrl+K palette: every mode, settings actions and every lesson.
  const paletteCommands = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [];
    for (const item of [...MODE_ITEMS, ...EXTRA_ITEMS]) {
      items.push({
        id: `go:${item.id}`,
        group: t('Go to'),
        label: t(item.label),
        icon: item.icon,
        keywords: `${item.id}`,
        run: () => select(item.id),
      });
    }
    items.push(
      {
        id: 'open:settings',
        group: t('Actions'),
        label: t('Open settings'),
        icon: 'settings',
        keywords: 'settings preferences ayarlar parametres reglages',
        run: () => setDrawerOpen(true),
      },
      {
        id: 'open:keyboard',
        group: t('Actions'),
        label: t('Select keyboard'),
        icon: 'keyboard',
        keywords: 'keyboard layout klavye clavier disposition',
        run: () => setKeyboardPickerOpen(true),
      },
      {
        id: 'open:text',
        group: t('Actions'),
        label: t('Your text'),
        icon: 'file',
        keywords: 'copy desk paste drop metin texte coller',
        run: () => setDesk({ open: true, source: null }),
      },
      {
        id: 'toggle:mute',
        group: t('Actions'),
        label: t('Toggle mute'),
        hint: settings.muted ? t('On') : t('Off'),
        icon: 'volumeOff',
        keywords: 'sound mute ses son muet',
        run: () => updateSettings({ muted: !settings.muted }),
      },
      {
        id: 'toggle:key-sounds',
        group: t('Actions'),
        label: t('Toggle key sounds'),
        hint: settings.keySounds ? t('On') : t('Off'),
        icon: 'volume',
        keywords: 'keys sound son touches',
        run: () => updateSettings({ keySounds: !settings.keySounds }),
      },
      {
        id: 'toggle:ghost',
        group: t('Actions'),
        label: t('Toggle ghost'),
        hint: settings.ghost ? t('On') : t('Off'),
        icon: 'ghost',
        keywords: 'race best fantome',
        run: () => updateSettings({ ghost: !settings.ghost }),
      },
      {
        id: 'toggle:hand-guide',
        group: t('Actions'),
        label: t('Toggle hand guide'),
        hint: settings.handGuide ? t('On') : t('Off'),
        icon: 'keyboard',
        keywords: 'hands mains el',
        run: () => updateSettings({ handGuide: !settings.handGuide }),
      },
      {
        id: 'toggle:finger-colors',
        group: t('Actions'),
        label: t('Toggle finger colors'),
        hint: settings.fingerColors ? t('On') : t('Off'),
        icon: 'target',
        keywords: 'zones doigts parmak',
        run: () => updateSettings({ fingerColors: !settings.fingerColors }),
      },
      {
        id: 'toggle:theme',
        group: t('Actions'),
        label: t('Switch theme'),
        hint: t(THEME_LABELS[settings.theme]),
        icon: 'zen',
        keywords: 'theme light dark daylight ultraviolet contrast tema',
        run: () => {
          const idx = THEME_IDS.indexOf(settings.theme);
          const next = THEME_IDS[(idx + 1) % THEME_IDS.length]!;
          updateSettings({ theme: next });
        },
      },
    );
    curriculum.courses.forEach((course, courseIndex) => {
      const courseName = courseLabel(course, courseIndex, t);
      for (const lesson of course.lessons) {
        items.push({
          id: `lesson:${course.id}:${lesson.id}`,
          group: t('Lessons'),
          label: `${courseName}, ${lessonLabel(lesson, t)}`,
          keywords: `${course.id} ${lesson.kind} ${lesson.newKeys.join(' ')}`,
          run: () => openLesson({ courseId: course.id, lessonId: lesson.id }),
        });
      }
    });
    return items;
  }, [
    t,
    select,
    openLesson,
    curriculum,
    settings.muted,
    settings.keySounds,
    settings.ghost,
    settings.handGuide,
    settings.fingerColors,
    settings.theme,
    updateSettings,
  ]);

  // Files dropped on the window and text pasted outside a field open the copy desk.
  const [dragging, setDragging] = useState(false);
  const [dropError, setDropError] = useState<string | null>(null);
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer !== null) e.dataTransfer.dropEffect = 'copy';
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const file = e.dataTransfer?.files?.[0];
      if (file === undefined) return;
      void readDroppedText(file).then((result) => {
        if (result.ok) {
          setDropError(null);
          setDesk({ open: true, source: { text: result.text, fileName: file.name } });
        } else setDropError(result.reason);
      });
    };
    const paste = (e: ClipboardEvent) => {
      if (isEditable(e.target) || document.querySelector('.rf-dialog-overlay') !== null) return;
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (text.trim().length < 3) return;
      e.preventDefault();
      setDesk({ open: true, source: { text } });
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
      window.removeEventListener('paste', paste);
    };
  }, []);
  useEffect(() => {
    if (dropError === null) return;
    const id = window.setTimeout(() => setDropError(null), 5000);
    return () => window.clearTimeout(id);
  }, [dropError]);

  const focusActiveArea = useCallback(() => {
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('.rf-typing, .rf-flow, .rf-surv, .rf-zen, .rf-arcade')?.focus();
    });
  }, []);
  const finishOnboarding = useCallback(() => {
    updateSettings({ onboardingDismissed: true });
    setOnboardingHidden(true);
    focusActiveArea();
  }, [updateSettings, focusActiveArea]);

  const autoFocus = autoFocusModeOnMount.current && !onboardingOpen;
  const loading = (
    <div className="rf-loading" role="status">
      {t('Loading…')}
    </div>
  );

  let stage;
  if (screen === 'training') {
    stage = (
      <ErrorBoundary key={screen} title={t('Mode failed to load')} retryLabel={t('Reload mode')}>
        <TrainingMode
          settings={settings}
          keyboard={keyboard}
          curriculum={curriculum}
          onSelectLesson={(ref) => {
            clearCustom();
            selectLesson(ref);
          }}
          onSound={playSound}
          t={t}
          modalBlocking={modalBlocking}
          dialogOpen={dialogOpen}
          onFocusChange={setFocus}
          custom={customFor('training')}
          onClearCustom={clearCustom}
          autoFocusOnMount={autoFocus}
        />
      </ErrorBoundary>
    );
  } else {
    stage = (
      <Suspense fallback={loading}>
        <ErrorBoundary key={screen} title={t('Mode failed to load')} retryLabel={t('Reload mode')}>
          {screen === 'flow' ? (
            <FlowMode
              prefs={settings.modePrefs}
              onChangePrefs={updateModePrefs}
              keyboard={keyboard}
              speedUnit={settings.speedUnit}
              metronomeWpm={settings.metronomeWpm}
              onFocusChange={setFocus}
              onSound={playSound}
              t={t}
              blocked={modalBlocking}
              autoFocusOnMount={autoFocus}
              ghostEnabled={settings.ghost}
              custom={customFor('flow')}
              onClearCustom={clearCustom}
            />
          ) : screen === 'survival' ? (
            <SurvivalMode
              prefs={settings.modePrefs}
              onChangePrefs={updateModePrefs}
              keyboard={keyboard}
              speedUnit={settings.speedUnit}
              effects={settings.survivalEffects}
              onFocusChange={setFocus}
              onSound={playSound}
              t={t}
              blocked={modalBlocking}
              autoFocusOnMount={autoFocus}
            />
          ) : screen === 'zen' ? (
            <ZenMode
              prefs={settings.modePrefs}
              onChangePrefs={updateModePrefs}
              keyboard={keyboard}
              speedUnit={settings.speedUnit}
              metronomeWpm={settings.metronomeWpm}
              soundProfile={settings.keySoundProfile}
              onSoundProfile={(p) => {
                sfxRef.current?.setProfile(p);
                if (keySoundsRef.current) sfxRef.current?.play('key');
                updateSettings({ keySoundProfile: p, keySounds: true });
              }}
              onFocusChange={setFocus}
              onSound={playSound}
              t={t}
              blocked={modalBlocking}
              autoFocusOnMount={autoFocus}
              custom={customFor('zen')}
              onClearCustom={clearCustom}
            />
          ) : screen === 'arcade' ? (
            <ArcadeMode
              prefs={settings.modePrefs}
              onChangePrefs={updateModePrefs}
              keyboard={keyboard}
              speedUnit={settings.speedUnit}
              volume={settings.volume}
              muted={settings.muted}
              onToggleMute={toggleMute}
              t={t}
              blocked={modalBlocking}
              autoFocusOnMount={autoFocus}
            />
          ) : (
            <ProgressMode
              keyboard={keyboard}
              curriculum={curriculum}
              speedUnit={settings.speedUnit}
              locale={settings.locale}
              t={t}
              onPracticeWeakKeys={practiceWeakKeys}
              onPracticeWeakBigrams={practiceWeakBigrams}
              dailyGoalMin={settings.dailyGoalMin}
              onOpenLesson={openLesson}
            />
          )}
        </ErrorBoundary>
      </Suspense>
    );
  }

  return (
    <div
      className={`rf-app${focus ? ' rf-focus' : ''}`}
      data-mode={screen}
      style={{ ['--rf-font-scale' as string]: String(settings.fontScale) }}
    >
      <button type="button" className="rf-skip-link" onClick={focusActiveArea}>
        {t('Skip to typing area')}
      </button>
      <Rail
        items={MODE_ITEMS}
        extraItems={EXTRA_ITEMS}
        active={screen}
        onSelect={select}
        keyboardCode={keyboardCode(keyboard.layout)}
        keyboardName={keyboard.label}
        onKeyboard={() => setKeyboardPickerOpen(true)}
        onSettings={() => setDrawerOpen(true)}
        onText={() => setDesk({ open: true, source: null })}
        t={t}
        logo={<LogoMark />}
      />
      <div className="rf-stage">{stage}</div>

      {dragging && (
        <div className="rf-dropzone" aria-hidden="true">
          <div className="rf-dropzone-frame">
            <Icon name="file" size={36} />
            {t('Drop to type this text')}
            <span>{t('Text, Markdown and code files')}</span>
          </div>
        </div>
      )}
      {(dropError !== null || storageErrors.length > 0) && (
        <div className="rf-toast-stack">
          {dropError !== null && (
            <p className="rf-toast" role="alert">
              <span>{t(dropError)}</span>
            </p>
          )}
          <StorageToasts errors={storageErrors} onDismiss={dismissStorageErrors} t={t} />
        </div>
      )}

      <SettingsDrawer
        open={drawerOpen}
        settings={settings}
        onChange={updateSettings}
        onClose={() => setDrawerOpen(false)}
        onTestSound={() => {
          for (const id of testSoundTimersRef.current) window.clearTimeout(id);
          sfxRef.current?.play('key');
          testSoundTimersRef.current = [
            window.setTimeout(() => sfxRef.current?.play('key', 'space'), 140),
            window.setTimeout(() => sfxRef.current?.play('complete'), 320),
          ];
        }}
        t={t}
        nativeKeyboard={isTauri()}
        updates={updates}
      />

      <KeyboardPicker
        open={keyboardPickerOpen}
        onClose={() => setKeyboardPickerOpen(false)}
        layouts={keyboardLayouts}
        selection={settings.keyboard}
        onChange={(nextKeyboard) => changeKeyboard(nextKeyboard, { keyboardAuto: false })}
        t={t}
      />

      <CommandPalette
        open={paletteOpen}
        commands={paletteCommands}
        onClose={() => setPaletteOpen(false)}
        t={t}
      />

      <CopyDesk
        open={desk.open}
        source={desk.source}
        layout={keyboard.layout}
        t={t}
        onClose={() => setDesk({ open: false, source: null })}
        onUse={openText}
      />

      <FirstRunCard
        open={onboardingOpen}
        keyboardLabel={keyboard.layout.name}
        mode={activeMode}
        locale={settings.locale}
        onLocaleChange={(locale) => updateSettings({ locale })}
        onModeChange={(mode) => select(mode)}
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
