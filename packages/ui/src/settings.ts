// settings.ts — application settings, normalized and persisted through the app storage.
// Every field is validated on load, so a damaged or older record falls back to safe defaults.
import type { ErrorMode } from '@rafale/core';
import { DEFAULT_GEOMETRY } from './keyboards/types';
import type { EnterStyle, FormFactor, GeometryOptions, PlatformStyle } from './keyboards/types';
import { KNOWN_LAYOUT_LANGUAGES } from './keyboards/catalog';
import { LOCALE_IDS } from './i18n/i18n';
import type { LocaleId } from './i18n/i18n';
import { appStorage } from './storage';
import { reportStorageError } from './storage/errors';
import { isThemeId } from './themes/tokens';
import type { ThemeId } from './themes/tokens';

export const FONT_SCALES = [0.9, 1, 1.15, 1.3] as const;
export type FontScale = (typeof FONT_SCALES)[number];

export type ModeId = 'training' | 'flow' | 'survival' | 'zen' | 'arcade';
export type KeySoundProfile = 'soft' | 'thock' | 'clicky';
export const KEY_SOUND_PROFILES: readonly KeySoundProfile[] = ['soft', 'thock', 'clicky'];
export type ZenSource = 'words' | 'text';
export type SpeedUnit = 'wpm' | 'cpm';
export type PracticeMode = 'time' | 'words' | 'quote' | 'code';
export type PracticeWordSet = 'common' | 'extended';
export type ArcadeDifficultyPref = 'easy' | 'normal' | 'hard';
export type ArcadeGameModePref = 'campaign' | 'endless';
export const ARCADE_DIFFICULTY_IDS: readonly ArcadeDifficultyPref[] = ['easy', 'normal', 'hard'];
export const ARCADE_GAME_MODE_IDS: readonly ArcadeGameModePref[] = ['campaign', 'endless'];
export const PRACTICE_LANGUAGE_IDS = ['tr', 'en', 'fr', 'de', 'es', 'it', 'pt'] as const;
export type PracticeLanguageId = (typeof PRACTICE_LANGUAGE_IDS)[number];
export const SPEED_UNITS: readonly SpeedUnit[] = ['wpm', 'cpm'];
export const ERROR_MODES: readonly ErrorMode[] = ['stop', 'advance'];
export const METRONOME_WPMS = [0, 30, 40, 50, 60, 70, 80, 100, 120] as const;
export type MetronomeWpm = (typeof METRONOME_WPMS)[number];
export const DAILY_GOALS = [0, 5, 10, 15, 20, 30] as const;
export type DailyGoalMin = (typeof DAILY_GOALS)[number];

export interface KeyboardSelection {
  language: string;
  layoutId: string;
  geometry: GeometryOptions;
}

export interface ModePrefs {
  activeMode: ModeId;
  focusMode: boolean;
  punctuation: boolean;
  numbers: boolean;
  practiceMode: PracticeMode;
  practiceDuration: number;
  practiceWords: number;
  practiceLanguage: string;
  practiceWordSet: PracticeWordSet;
  arcadeSymbolWaves: boolean;
  arcadeHints: boolean;
  arcadeDifficulty: ArcadeDifficultyPref;
  /** Campaign (boss and victory) or endless waves. */
  arcadeGameMode: ArcadeGameModePref;
  /** Last selected course; empty means the first course. */
  lastCourseId: string;
  /** Last selected lesson; null means the first lesson of the course. */
  lastLessonId: number | null;
  /** Word language and word set of Survival and Zen. */
  survivalLanguage: string;
  survivalWordSet: PracticeWordSet;
  zenLanguage: string;
  zenWordSet: PracticeWordSet;
  /** Word language and word set of Arcade. */
  arcadeLanguage: string;
  arcadeWordSet: PracticeWordSet;
  /** Optional language filter for Flow code mode ('all' or a snippet language id). */
  codeLanguage: string;
}

export const EFFECTS_MODES = ['auto', 'on', 'off'] as const;
export type EffectsMode = (typeof EFFECTS_MODES)[number];

export interface AppSettings {
  locale: LocaleId;
  theme: ThemeId;
  fontScale: FontScale;
  keyboard: KeyboardSelection;
  speedUnit: SpeedUnit;
  modePrefs: ModePrefs;
  backspace: boolean;
  errorMode: ErrorMode;
  volume: number;
  muted: boolean;
  keySounds: boolean;
  /** Character of the key sounds: soft clicks, deep "thock" or clicky switches. */
  keySoundProfile: KeySoundProfile;
  /** Metronome pace in WPM (0 = off). */
  metronomeWpm: MetronomeWpm;
  /** Daily practice goal in minutes (0 = off). */
  dailyGoalMin: DailyGoalMin;
  /** Race against the ghost of your best run in Training and Flow. */
  ghost: boolean;
  /** Speed effects in Survival (bloom, fisheye, heartbeat, streaks): follow the system's
   * reduced-motion preference, always on, or off. */
  survivalEffects: EffectsMode;
  handGuide: boolean;
  fingerColors: boolean;
  /** Follow the system keyboard layout (Windows, Win+Space) unless the user picked one. */
  keyboardAuto: boolean;
  /** Hide the first-run card for good. */
  onboardingDismissed: boolean;
}

export const STORAGE_KEY = 'rafale:settings:v1';

/** Keyboard layout guessed from a BCP 47 language tag, used until the user picks one. */
export function guessLayoutId(languageTag: string | undefined): string {
  const parts = (languageTag ?? '').toLowerCase().split('-').filter(Boolean);
  const lang = parts[0] ?? '';
  const region = parts.find((p, i) => i > 0 && p.length === 2);
  if (lang === 'tr') return 'tr-Q';
  if (lang === 'fr') {
    if (region === 'ch') return 'fr-CH';
    if (region === 'ca') return 'fr-CA';
    return 'fr-FR';
  }
  if (lang === 'de') return region === 'ch' ? 'de-CH' : 'de-DE';
  if (lang === 'es') return 'es-ES';
  if (lang === 'it') return 'it-IT';
  if (lang === 'pt') return 'pt-PT';
  if (lang === 'en') return region === 'gb' ? 'en-GB' : 'en-US';
  return 'en-US';
}

function systemLanguageTag(): string | undefined {
  return typeof navigator === 'undefined' ? undefined : navigator.language;
}

function defaultKeyboard(): KeyboardSelection {
  const layoutId = guessLayoutId(systemLanguageTag());
  return {
    language: KNOWN_LAYOUT_LANGUAGES[layoutId] ?? 'en',
    layoutId,
    geometry: { ...DEFAULT_GEOMETRY },
  };
}

export const DEFAULT_MODE_PREFS: ModePrefs = {
  activeMode: 'training',
  focusMode: true,
  punctuation: false,
  numbers: false,
  practiceMode: 'time',
  practiceDuration: 30,
  practiceWords: 25,
  practiceLanguage: 'en',
  practiceWordSet: 'common',
  arcadeSymbolWaves: false,
  arcadeHints: true,
  arcadeDifficulty: 'normal',
  arcadeGameMode: 'campaign',
  lastCourseId: '',
  lastLessonId: null,
  survivalLanguage: 'en',
  survivalWordSet: 'common',
  zenLanguage: 'en',
  zenWordSet: 'common',
  arcadeLanguage: 'en',
  arcadeWordSet: 'common',
  codeLanguage: 'all',
};

/** The word language for a keyboard language, or null when there is no word list for it. */
function wordLanguageFor(language: string): PracticeLanguageId | null {
  return (PRACTICE_LANGUAGE_IDS as readonly string[]).includes(language) ? (language as PracticeLanguageId) : null;
}

const WORD_LANGUAGE_PREFS = ['practiceLanguage', 'survivalLanguage', 'zenLanguage', 'arcadeLanguage'] as const;

/**
 * Word languages after the keyboard moved to another language: the modes that practised the old
 * keyboard's language move with it; a mode set to any other language keeps that choice.
 */
export function followKeyboardLanguage(prefs: ModePrefs, from: string, to: string): ModePrefs {
  const next = wordLanguageFor(to);
  if (next === null || from === to || !WORD_LANGUAGE_PREFS.some((key) => prefs[key] === from)) return prefs;
  const out = { ...prefs };
  for (const key of WORD_LANGUAGE_PREFS) if (out[key] === from) out[key] = next;
  return out;
}

/** Mode defaults with every word language set to the keyboard's. */
function defaultModePrefs(keyboardLanguage: string): ModePrefs {
  const language = wordLanguageFor(keyboardLanguage) ?? DEFAULT_MODE_PREFS.practiceLanguage;
  return {
    ...DEFAULT_MODE_PREFS,
    practiceLanguage: language,
    survivalLanguage: language,
    zenLanguage: language,
    arcadeLanguage: language,
  };
}

/**
 * Defaults. The interface starts in English so the first-run card can ask for the language
 * (in English); the keyboard still follows the system language until the user picks one.
 */
export function defaultSettings(): AppSettings {
  const keyboard = defaultKeyboard();
  return {
    locale: 'en',
    theme: 'ultraviolet',
    fontScale: 1,
    keyboard,
    speedUnit: 'wpm',
    modePrefs: defaultModePrefs(keyboard.language),
    backspace: true,
    errorMode: 'stop',
    volume: 0.7,
    muted: false,
    keySounds: true,
    keySoundProfile: 'thock',
    metronomeWpm: 0,
    dailyGoalMin: 15,
    ghost: true,
    survivalEffects: 'on',
    handGuide: true,
    fingerColors: true,
    keyboardAuto: true,
    onboardingDismissed: false,
  };
}

const ENTER_VALUES: readonly EnterStyle[] = ['ansi', 'iso'];
const FORM_FACTORS: readonly FormFactor[] = ['laptop', 'tkl', 'full'];
const PLATFORMS: readonly PlatformStyle[] = ['windows', 'mac'];
const MODES: readonly ModeId[] = ['training', 'flow', 'survival', 'zen', 'arcade'];
export const MODE_IDS = MODES;
const PRACTICE_MODES: readonly PracticeMode[] = ['time', 'words', 'quote', 'code'];
const DURATIONS: readonly number[] = [15, 30, 60, 120];
const WORD_COUNTS: readonly number[] = [10, 25, 50, 100];

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function boolOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function numOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function normalizeGeometry(raw: unknown): GeometryOptions {
  const src = isRecord(raw) ? raw : {};
  return {
    enter: oneOf(src.enter, ENTER_VALUES, DEFAULT_GEOMETRY.enter),
    formFactor: oneOf(src.formFactor, FORM_FACTORS, DEFAULT_GEOMETRY.formFactor),
    platform: oneOf(src.platform, PLATFORMS, DEFAULT_GEOMETRY.platform),
  };
}

function normalizeKeyboard(raw: unknown, fallback: KeyboardSelection): KeyboardSelection {
  if (!isRecord(raw)) return fallback;
  const layoutId = typeof raw.layoutId === 'string' ? raw.layoutId : '';
  const language = KNOWN_LAYOUT_LANGUAGES[layoutId];
  if (language === undefined) return fallback;
  return { language, layoutId, geometry: normalizeGeometry(raw.geometry) };
}

function normalizeModePrefs(raw: unknown, fallback: ModePrefs): ModePrefs {
  const src = isRecord(raw) ? raw : {};
  const duration =
    typeof src.practiceDuration === 'number' && DURATIONS.includes(src.practiceDuration)
      ? src.practiceDuration
      : fallback.practiceDuration;
  const words =
    typeof src.practiceWords === 'number' && WORD_COUNTS.includes(src.practiceWords)
      ? src.practiceWords
      : fallback.practiceWords;
  const practiceLanguage = oneOf(
    src.practiceLanguage,
    PRACTICE_LANGUAGE_IDS,
    fallback.practiceLanguage as PracticeLanguageId,
  );
  const practiceWordSet = oneOf(src.practiceWordSet, ['common', 'extended'] as const, fallback.practiceWordSet);
  return {
    activeMode: oneOf(src.activeMode, MODES, fallback.activeMode),
    focusMode: boolOr(src.focusMode, fallback.focusMode),
    punctuation: boolOr(src.punctuation, fallback.punctuation),
    numbers: boolOr(src.numbers, fallback.numbers),
    practiceMode: oneOf(src.practiceMode, PRACTICE_MODES, fallback.practiceMode),
    practiceDuration: duration,
    practiceWords: words,
    practiceLanguage,
    practiceWordSet,
    arcadeSymbolWaves: boolOr(src.arcadeSymbolWaves, fallback.arcadeSymbolWaves),
    arcadeHints: boolOr(src.arcadeHints, fallback.arcadeHints),
    arcadeDifficulty: oneOf(src.arcadeDifficulty, ARCADE_DIFFICULTY_IDS, fallback.arcadeDifficulty),
    arcadeGameMode: oneOf(src.arcadeGameMode, ARCADE_GAME_MODE_IDS, fallback.arcadeGameMode),
    lastCourseId: typeof src.lastCourseId === 'string' ? src.lastCourseId : '',
    lastLessonId:
      typeof src.lastLessonId === 'number' && Number.isFinite(src.lastLessonId) ? Math.trunc(src.lastLessonId) : null,
    survivalLanguage: oneOf(src.survivalLanguage, PRACTICE_LANGUAGE_IDS, fallback.survivalLanguage as PracticeLanguageId),
    survivalWordSet: oneOf(src.survivalWordSet, ['common', 'extended'] as const, fallback.survivalWordSet),
    zenLanguage: oneOf(src.zenLanguage, PRACTICE_LANGUAGE_IDS, fallback.zenLanguage as PracticeLanguageId),
    zenWordSet: oneOf(src.zenWordSet, ['common', 'extended'] as const, fallback.zenWordSet),
    arcadeLanguage: oneOf(src.arcadeLanguage, PRACTICE_LANGUAGE_IDS, practiceLanguage),
    arcadeWordSet: oneOf(src.arcadeWordSet, ['common', 'extended'] as const, practiceWordSet),
    codeLanguage: typeof src.codeLanguage === 'string' && src.codeLanguage.length > 0 ? src.codeLanguage : fallback.codeLanguage,
  };
}

/** Turns a raw (possibly partial or damaged) record into complete, valid settings. */
export function normalizeSettings(raw: unknown): AppSettings {
  const src = isRecord(raw) ? raw : {};
  const base = defaultSettings();
  const keyboard = normalizeKeyboard(src.keyboard, base.keyboard);
  return {
    locale: oneOf(src.locale, LOCALE_IDS, base.locale),
    theme: typeof src.theme === 'string' && isThemeId(src.theme) ? src.theme : base.theme,
    fontScale:
      typeof src.fontScale === 'number' && (FONT_SCALES as readonly number[]).includes(src.fontScale)
        ? (src.fontScale as FontScale)
        : base.fontScale,
    keyboard,
    speedUnit: oneOf(src.speedUnit, SPEED_UNITS, base.speedUnit),
    modePrefs: normalizeModePrefs(src.modePrefs, defaultModePrefs(keyboard.language)),
    backspace: boolOr(src.backspace, base.backspace),
    errorMode: oneOf(src.errorMode, ERROR_MODES, base.errorMode),
    volume: Math.min(1, Math.max(0, numOr(src.volume, base.volume))),
    muted: boolOr(src.muted, base.muted),
    keySounds: boolOr(src.keySounds, base.keySounds),
    keySoundProfile: oneOf(src.keySoundProfile, KEY_SOUND_PROFILES, base.keySoundProfile),
    metronomeWpm:
      typeof src.metronomeWpm === 'number' && (METRONOME_WPMS as readonly number[]).includes(src.metronomeWpm)
        ? (src.metronomeWpm as MetronomeWpm)
        : base.metronomeWpm,
    dailyGoalMin:
      typeof src.dailyGoalMin === 'number' && (DAILY_GOALS as readonly number[]).includes(src.dailyGoalMin)
        ? (src.dailyGoalMin as DailyGoalMin)
        : base.dailyGoalMin,
    ghost: boolOr(src.ghost, base.ghost),
    survivalEffects:
      src.survivalEffects === true
        ? 'on'
        : src.survivalEffects === false
          ? 'off'
          : (EFFECTS_MODES as readonly unknown[]).includes(src.survivalEffects)
            ? (src.survivalEffects as EffectsMode)
            : base.survivalEffects,
    handGuide: boolOr(src.handGuide, base.handGuide),
    fingerColors: boolOr(src.fingerColors, base.fingerColors),
    keyboardAuto: boolOr(src.keyboardAuto, base.keyboardAuto),
    onboardingDismissed: boolOr(src.onboardingDismissed, base.onboardingDismissed),
  };
}

export function loadSettings(): AppSettings {
  try {
    const raw = appStorage()?.getItem(STORAGE_KEY);
    if (raw !== null && raw !== undefined) return normalizeSettings(JSON.parse(raw));
  } catch {
    // Corrupt JSON: fall through to defaults.
  }
  return defaultSettings();
}

export function saveSettings(s: AppSettings): void {
  try {
    appStorage()?.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch (error) {
    // Storage unavailable or full: keep the in-memory settings and warn the user.
    reportStorageError(error);
  }
}
