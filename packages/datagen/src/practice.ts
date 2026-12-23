// practice.ts — data/practice/raw → data/practice/{languages,words,quotes,code}.
// Sources: FrequencyWords (CC-BY-SA-4.0) word lists, proverbs / public-domain quotes and
// original sentences, original code snippets.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';

export const PRACTICE_LANGUAGES = [
  { id: 'tr', label: 'Türkçe' },
  { id: 'en', label: 'English' },
  { id: 'fr', label: 'Français' },
  { id: 'de', label: 'Deutsch' },
  { id: 'es', label: 'Español' },
  { id: 'it', label: 'Italiano' },
  { id: 'pt', label: 'Português' },
] as const;

export type PracticeLanguageId = (typeof PRACTICE_LANGUAGES)[number]['id'];

const QuoteSchema = z.object({
  id: z.string().refine((s) => s.trim().length > 0, 'quote id must not be blank'),
  text: z.string().refine((s) => s.trim().length > 0, 'quote text must not be blank'),
  source: z.string().refine((s) => s.trim().length > 0, 'quote source must not be blank'),
});
const QuotesFileSchema = z.object({
  language: z.string().min(1),
  label: z.string().min(1),
  quotes: z.array(QuoteSchema).min(20),
});
const CodeSnippetSchema = z.object({
  id: z.string().refine((s) => s.trim().length > 0, 'code id must not be blank'),
  title: z.string().refine((s) => s.trim().length > 0, 'code title must not be blank'),
  language: z.string().refine((s) => s.trim().length > 0, 'code language must not be blank').optional(),
  text: z.string().refine((s) => s.trim().length > 0, 'code text must not be blank'),
});
const CodeFileSchema = z.object({
  snippets: z.array(CodeSnippetSchema).min(8),
});

const WORD_RE = /^\p{L}{2,10}$/u;

/** Minimum number of words a language must keep after filtering. */
export const MIN_WORDS = 900;
/** Size of the "common" word set (the most frequent words). */
export const COMMON_SIZE = 200;

/**
 * Tokens that are not useful typing words. The frequency lists come from subtitles, so they
 * contain contraction fragments ("didn" from "didn't", "nin" from "Ali'nin"), filler words
 * and profanity, none of which belong in a typing tutor.
 */
const FRAGMENTS_AND_FILLERS: Readonly<Record<string, readonly string[]>> = {
  en: [
    'don', 'didn', 'doesn', 'isn', 'wasn', 'wouldn', 'couldn', 'shouldn', 'haven', 'hasn', 'hadn',
    'aren', 'weren', 'ain', 'll', 'gonna', 'wanna', 'gotta', 'uh', 'um', 'hmm', 'huh', 'ah', 'eh',
    'oh', 'hey', 'ya', 'yeah', 'okay', 'ok', 'mm', 'whoa',
  ],
  fr: ['ll', 'ca', 'mme', 'pos', 'ok', 'oh', 'ah', 'eh', 'hé', 'ouais', 'hein', 'euh', 'bah', 'hum'],
  de: ['ok', 'okay', 'oh', 'hey', 'äh', 'ähm', 'hm', 'na'],
  tr: [
    'in', 'ın', 'un', 'ün', 'nin', 'nın', 'nun', 'nün', 'dan', 'den', 'ta', 'te', 'lan', 'oh', 'hey',
    'ah', 'eh', 'ha',
  ],
  es: ['eh', 'oh', 'ah', 'mm', 'ok', 'okay', 'uy'],
  it: ['eh', 'oh', 'ah', 'mm', 'ok', 'okay', 'boh', 'mah'],
  pt: ['eh', 'oh', 'ah', 'mm', 'ok', 'okay', 'tá', 'pra'],
};

const OFFENSIVE: Readonly<Record<string, readonly string[]>> = {
  en: ['ass', 'bastard', 'bitch', 'damn', 'fuck', 'fucking', 'hell', 'sex', 'shit'],
  fr: ['bordel', 'con', 'cul', 'foutre', 'merde', 'putain'],
  de: ['arsch', 'arschloch', 'scheiße', 'sex', 'verdammt', 'verdammte'],
  tr: ['kahretsin', 'lanet', 'seks', 'siktir'],
  es: ['mierda', 'joder', 'puta', 'puto', 'coño', 'sexo', 'culo', 'polla'],
  it: ['merda', 'cazzo', 'puttana', 'troia', 'culo', 'sesso', 'stronzo'],
  pt: ['merda', 'caralho', 'porra', 'puta', 'puto', 'foder', 'sexo', 'buceta'],
};

/**
 * Words that cannot be typed on at least one layout of their language: French layouts have
 * no œ (cœur, sœur) and the Swiss German layout has no ß. They are left out of the generated
 * word lists; `packages/ui/test/practice-data.test.ts` guards the result.
 */
const UNTYPEABLE_WORDS: Readonly<Record<string, readonly string[]>> = {
  fr: ['cœur', 'sœur'],
  de: [
    'weiß', 'weißt', 'heißt', 'draußen', 'große', 'spaß', 'bloß', 'außer', 'großen',
    'scheiß', 'groß', 'straße', 'daß', 'großer', 'heißen', 'außerdem', 'großartig', 'süß',
  ],
};

export const EXCLUDED_WORDS: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  Object.keys(FRAGMENTS_AND_FILLERS).map((lang) => [
    lang,
    [
      ...(FRAGMENTS_AND_FILLERS[lang] ?? []),
      ...(UNTYPEABLE_WORDS[lang] ?? []),
      ...(OFFENSIVE[lang] ?? []),
    ],
  ]),
);

export interface PracticeQuoteDocItem {
  id: string;
  text: string;
  source: string;
}
export interface PracticeCodeItem {
  id: string;
  title: string;
  language?: string;
  text: string;
}
export interface WordSetDoc {
  language: string;
  set: 'common' | 'extended';
  license: string;
  words: string[];
}
export interface QuotesDoc {
  language: string;
  label: string;
  quotes: PracticeQuoteDocItem[];
}
export interface CodeDoc {
  snippets: PracticeCodeItem[];
}
export interface PracticeIndexLanguage {
  id: string;
  label: string;
  words: { common: string; extended: string };
  quotes: string;
}
export interface PracticeIndexDoc {
  version: number;
  languages: PracticeIndexLanguage[];
  code: string;
  wordLicense: string;
  quotesLicense: string;
  codeLicense: string;
}
export interface PracticeBundle {
  index: PracticeIndexDoc;
  words: Array<{ path: string; doc: WordSetDoc }>;
  quotes: Array<{ path: string; doc: QuotesDoc }>;
  code: { path: string; doc: CodeDoc };
  stats: { words: number; quotes: number; code: number };
}

function lowerForLocale(text: string, locale: string): string {
  try {
    return text.toLocaleLowerCase(locale);
  } catch {
    return text.toLowerCase();
  }
}

/**
 * One word per line: lowercased using `locale` (defaults to 'en' so output does not depend
 * on the host OS locale), Unicode letters only, 2–10 characters, order preserved, duplicates
 * and excluded tokens dropped.
 */
export function parseWordList(text: string, excluded: readonly string[] = [], locale = 'en'): string[] {
  const out: string[] = [];
  const seen = new Set<string>(excluded.map((w) => lowerForLocale(w.trim(), locale)));
  for (const rawLine of text.replace(/\r\n?/g, '\n').split('\n')) {
    const word = lowerForLocale(rawLine.trim(), locale);
    if (word === '' || !WORD_RE.test(word)) continue;
    if (seen.has(word)) continue;
    seen.add(word);
    out.push(word);
  }
  return out;
}

function assertUniqueIds<T extends { id: string }>(items: readonly T[], label: string): void {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) throw new Error(`${label}: duplicate id '${item.id}'`);
    seen.add(item.id);
  }
}

/** Reads every raw source and validates schema and size limits (writes nothing). */
export function buildPracticeBundle(rawDir: string): PracticeBundle {
  const index: PracticeIndexDoc = {
    version: 1,
    languages: [],
    code: 'code/snippets.json',
    wordLicense: 'CC-BY-SA-4.0 (hermitdave/FrequencyWords — OpenSubtitles2018)',
    quotesLicense: 'Proverbs and short public-domain quotes; original sentences by the Rafale contributors (MIT)',
    codeLicense: 'Original snippets by the Rafale contributors (MIT)',
  };
  const wordsOut: Array<{ path: string; doc: WordSetDoc }> = [];
  const quotesOut: Array<{ path: string; doc: QuotesDoc }> = [];
  let wordCount = 0;
  let quoteCount = 0;

  const rawCode = CodeFileSchema.parse(JSON.parse(readFileSync(join(rawDir, 'code.json'), 'utf8')) as unknown);
  assertUniqueIds(rawCode.snippets, 'code.json');
  for (const snippet of rawCode.snippets) {
    if (snippet.text.length > 240) {
      throw new Error(`code.json: '${snippet.id}' is longer than 240 characters`);
    }
  }

  for (const lang of PRACTICE_LANGUAGES) {
    const words = parseWordList(
      readFileSync(join(rawDir, `words-${lang.id}.txt`), 'utf8'),
      EXCLUDED_WORDS[lang.id] ?? [],
      lang.id,
    );
    if (words.length < MIN_WORDS) {
      throw new Error(`words-${lang.id}.txt: needs at least ${MIN_WORDS} valid words (found ${words.length})`);
    }
    const common = words.slice(0, COMMON_SIZE);
    const extended = words.slice(0, 1000);
    const wordsDir = `words/${lang.id}`;
    wordsOut.push({
      path: `${wordsDir}/200.json`,
      doc: {
        language: lang.id,
        set: 'common',
        license: 'CC-BY-SA-4.0 (hermitdave/FrequencyWords)',
        words: common,
      },
    });
    wordsOut.push({
      path: `${wordsDir}/1k.json`,
      doc: {
        language: lang.id,
        set: 'extended',
        license: 'CC-BY-SA-4.0 (hermitdave/FrequencyWords)',
        words: extended,
      },
    });

    const rawQuotes = QuotesFileSchema.parse(
      JSON.parse(readFileSync(join(rawDir, `quotes-${lang.id}.json`), 'utf8')) as unknown,
    );
    if (rawQuotes.language !== lang.id) {
      throw new Error(`quotes-${lang.id}.json: unexpected language '${rawQuotes.language}'`);
    }
    assertUniqueIds(rawQuotes.quotes, `quotes-${lang.id}.json`);
    const quotesPath = `quotes/${lang.id}.json`;
    quotesOut.push({
      path: quotesPath,
      doc: { language: lang.id, label: rawQuotes.label, quotes: rawQuotes.quotes },
    });

    index.languages.push({
      id: lang.id,
      label: rawQuotes.label,
      words: { common: `${wordsDir}/200.json`, extended: `${wordsDir}/1k.json` },
      quotes: quotesPath,
    });
    wordCount += extended.length;
    quoteCount += rawQuotes.quotes.length;
  }

  return {
    index,
    words: wordsOut,
    quotes: quotesOut,
    code: { path: 'code/snippets.json', doc: { snippets: rawCode.snippets } },
    stats: { words: wordCount, quotes: quoteCount, code: rawCode.snippets.length },
  };
}

function writeJson(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

export function writePracticeBundle(bundle: PracticeBundle, outDir: string): void {
  writeJson(join(outDir, 'languages.json'), bundle.index);
  for (const w of bundle.words) writeJson(join(outDir, w.path), w.doc);
  for (const q of bundle.quotes) writeJson(join(outDir, q.path), q.doc);
  writeJson(join(outDir, bundle.code.path), bundle.code.doc);
}
