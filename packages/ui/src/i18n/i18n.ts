// i18n.ts — interface translations. English strings are the keys; Turkish and French
// dictionaries are bundled with the app, and a missing entry falls back to English.
import { FR } from './fr';
import { TR } from './tr';

export type LocaleId = 'en' | 'tr' | 'fr';
export const LOCALE_IDS: readonly LocaleId[] = ['en', 'tr', 'fr'];

/** Locale names in their own language, for the language selector. */
export const LOCALE_LABELS: Readonly<Record<LocaleId, string>> = {
  en: 'English',
  tr: 'Türkçe',
  fr: 'Français',
};

export type Translator = (english: string) => string;

/** Marks a string constant for translation without translating it yet (see i18n tests). */
export const msg = (english: string): string => english;

export const identityTranslator: Translator = (s: string) => s;

const COLON = msg(': ');

/** The label separator of the language: ": " in English and Turkish, " : " in French. */
export function colon(t: Translator): string {
  return t(COLON);
}

const DICTIONARIES: Readonly<Record<Exclude<LocaleId, 'en'>, Readonly<Record<string, string>>>> = { tr: TR, fr: FR };

export function isLocaleId(value: unknown): value is LocaleId {
  return typeof value === 'string' && (LOCALE_IDS as readonly string[]).includes(value);
}

export function translatorFor(locale: LocaleId): Translator {
  if (locale === 'en') return identityTranslator;
  const dict = DICTIONARIES[locale];
  return (english: string) => dict[english] ?? english;
}

/** Interface language from a BCP 47 tag such as navigator.language ("fr-CH" → 'fr'). */
export function detectLocale(languageTag: string | undefined): LocaleId {
  const base = (languageTag ?? '').toLowerCase().split('-')[0];
  return isLocaleId(base) ? base : 'en';
}

export function localeLabel(locale: LocaleId): string {
  return LOCALE_LABELS[locale];
}
