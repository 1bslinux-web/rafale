import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORAGE_KEY,
  defaultSettings,
  followKeyboardLanguage,
  guessLayoutId,
  loadSettings,
  normalizeSettings,
  saveSettings,
} from '../src/settings';

function mockSystemLanguage(tag: string) {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(tag);
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('settings', () => {
  it('guesses the keyboard layout from the system language', () => {
    expect(guessLayoutId('tr-TR')).toBe('tr-Q');
    expect(guessLayoutId('fr-CH')).toBe('fr-CH');
    expect(guessLayoutId('fr-Latn-CH')).toBe('fr-CH');
    expect(guessLayoutId('fr-CA')).toBe('fr-CA');
    expect(guessLayoutId('fr-BE')).toBe('fr-FR');
    expect(guessLayoutId('de-CH')).toBe('de-CH');
    expect(guessLayoutId('de-Latn-CH')).toBe('de-CH');
    expect(guessLayoutId('de-AT')).toBe('de-DE');
    expect(guessLayoutId('en-GB')).toBe('en-GB');
    expect(guessLayoutId('en-AU')).toBe('en-US');
    expect(guessLayoutId('es-ES')).toBe('es-ES');
    expect(guessLayoutId('es-MX')).toBe('es-ES');
    expect(guessLayoutId('it-IT')).toBe('it-IT');
    expect(guessLayoutId('pt-PT')).toBe('pt-PT');
    expect(guessLayoutId('pt-BR')).toBe('pt-PT');
    expect(guessLayoutId(undefined)).toBe('en-US');
  });

  it('guesses the Spanish, Italian and Portuguese practice languages from the system language', () => {
    mockSystemLanguage('it-IT');
    const s = defaultSettings();
    expect(s.keyboard.layoutId).toBe('it-IT');
    expect(s.keyboard.language).toBe('it');
    expect(s.modePrefs.practiceLanguage).toBe('it');
    expect(s.modePrefs.zenLanguage).toBe('it');

    mockSystemLanguage('es-AR');
    const other = defaultSettings();
    expect(other.keyboard.layoutId).toBe('es-ES');
    expect(other.modePrefs.practiceLanguage).toBe('es');
  });

  it('starts in English and guesses the keyboard from the system language', () => {
    mockSystemLanguage('fr-CH');
    const s = defaultSettings();
    expect(s.locale).toBe('en');
    expect(s.keyboard.layoutId).toBe('fr-CH');
    expect(s.keyboard.language).toBe('fr');
    expect(s.modePrefs.practiceLanguage).toBe('fr');
    expect(s).toMatchObject({
      speedUnit: 'wpm',
      backspace: true,
      errorMode: 'stop',
      keySounds: true,
      muted: false,
      onboardingDismissed: false,
    });

    mockSystemLanguage('ja-JP');
    const other = defaultSettings();
    expect(other.locale).toBe('en');
    expect(other.keyboard.layoutId).toBe('en-US');
    expect(other.modePrefs.practiceLanguage).toBe('en');
  });

  it('save and load round-trip under the Rafale storage key', () => {
    const s = defaultSettings();
    const changed = {
      ...s,
      locale: 'tr' as const,
      speedUnit: 'cpm' as const,
      errorMode: 'advance' as const,
      keySounds: false,
      onboardingDismissed: true,
      modePrefs: { ...s.modePrefs, activeMode: 'arcade' as const, lastCourseId: 'top', lastLessonId: 12 },
    };
    saveSettings(changed);
    expect(STORAGE_KEY).toBe('rafale:settings:v1');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).locale).toBe('tr');
    expect(loadSettings()).toEqual(changed);
  });

  it('falls back to defaults on missing or corrupt data', () => {
    expect(loadSettings()).toEqual(defaultSettings());
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadSettings()).toEqual(defaultSettings());
  });

  it('repairs unknown values field by field', () => {
    const base = defaultSettings();
    const s = normalizeSettings({
      locale: 'xx',
      speedUnit: 1001,
      errorMode: 'skip',
      volume: 4,
      keySounds: 'yes',
      keyboard: { layoutId: 'nowhere', geometry: { enter: 'ansi' } },
      modePrefs: {
        activeMode: 'flow',
        practiceDuration: 45,
        practiceWords: 50,
        practiceLanguage: 'zz',
        arcadeDifficulty: 'insane',
        arcadeGameMode: 'endless',
        lastCourseId: 7,
        lastLessonId: 3.9,
      },
    });
    expect(s.locale).toBe(base.locale);
    expect(s.speedUnit).toBe('wpm');
    expect(s.errorMode).toBe('stop');
    expect(s.volume).toBe(1);
    expect(s.keySounds).toBe(true);
    expect(s.keyboard).toEqual(base.keyboard);
    expect(s.modePrefs).toMatchObject({
      activeMode: 'flow',
      practiceDuration: base.modePrefs.practiceDuration,
      practiceWords: 50,
      practiceLanguage: base.modePrefs.practiceLanguage,
      arcadeDifficulty: 'normal',
      arcadeGameMode: 'endless',
      lastCourseId: '',
      lastLessonId: 3,
    });
  });

  it('follows the system keyboard by default and keeps an explicit opt-out', () => {
    expect(defaultSettings().keyboardAuto).toBe(true);
    expect(normalizeSettings({ keyboardAuto: false }).keyboardAuto).toBe(false);
    expect(normalizeSettings({ keyboardAuto: 'no' }).keyboardAuto).toBe(true);
  });

  it('keeps a known keyboard and repairs its geometry', () => {
    const s = normalizeSettings({ keyboard: { layoutId: 'tr-F', geometry: { enter: 'ansi', formFactor: 'huge' } } });
    expect(s.keyboard.layoutId).toBe('tr-F');
    expect(s.keyboard.language).toBe('tr');
    expect(s.keyboard.geometry.enter).toBe('ansi');
    expect(s.keyboard.geometry.formFactor).toBe(defaultSettings().keyboard.geometry.formFactor);
  });

  it('takes missing word languages from the stored keyboard, not from the system', () => {
    mockSystemLanguage('fr-CH');
    const s = normalizeSettings({ keyboard: { layoutId: 'en-US' }, modePrefs: { zenLanguage: 'de' } });
    expect(s.modePrefs).toMatchObject({
      practiceLanguage: 'en',
      survivalLanguage: 'en',
      zenLanguage: 'de',
      arcadeLanguage: 'en',
    });
  });

  it('moves the word languages that matched the old keyboard to the new one', () => {
    const prefs = {
      ...defaultSettings().modePrefs,
      practiceLanguage: 'en',
      survivalLanguage: 'en',
      zenLanguage: 'fr',
      arcadeLanguage: 'en',
    };
    expect(followKeyboardLanguage(prefs, 'en', 'tr')).toMatchObject({
      practiceLanguage: 'tr',
      survivalLanguage: 'tr',
      zenLanguage: 'fr', // chosen on purpose: kept
      arcadeLanguage: 'tr',
    });
    // Same language, or a language without word lists: nothing changes.
    expect(followKeyboardLanguage(prefs, 'en', 'en')).toBe(prefs);
    expect(followKeyboardLanguage(prefs, 'en', 'ja')).toBe(prefs);
  });

  it('validates theme and fontScale settings', () => {
    expect(defaultSettings().theme).toBe('ultraviolet');
    expect(defaultSettings().fontScale).toBe(1);
    expect(normalizeSettings({ theme: 'daylight', fontScale: 1.15 })).toMatchObject({
      theme: 'daylight',
      fontScale: 1.15,
    });
    expect(normalizeSettings({ theme: 'high-contrast', fontScale: 1.3 })).toMatchObject({
      theme: 'high-contrast',
      fontScale: 1.3,
    });
    expect(normalizeSettings({ theme: 'classic', fontScale: 99 })).toMatchObject({
      theme: 'ultraviolet',
      fontScale: 1,
    });
  });

  it('validates metronomeWpm, dailyGoalMin and codeLanguage settings', () => {
    expect(defaultSettings().metronomeWpm).toBe(0);
    expect(defaultSettings().dailyGoalMin).toBe(15);
    expect(defaultSettings().modePrefs.codeLanguage).toBe('all');
    expect(
      normalizeSettings({ metronomeWpm: 60, dailyGoalMin: 20, modePrefs: { codeLanguage: 'rs' } }),
    ).toMatchObject({
      metronomeWpm: 60,
      dailyGoalMin: 20,
      modePrefs: { codeLanguage: 'rs' },
    });
    expect(
      normalizeSettings({ metronomeWpm: 999, dailyGoalMin: -5, modePrefs: { codeLanguage: 123 } }),
    ).toMatchObject({
      metronomeWpm: 0,
      dailyGoalMin: 15,
      modePrefs: { codeLanguage: 'all' },
    });
  });
});
