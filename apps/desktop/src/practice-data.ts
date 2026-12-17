// practice-data.ts — bundled practice data (data/practice/*.json) as PracticeLanguageSource[].
// Sources and licenses: data/practice/raw/README.md and THIRD-PARTY-NOTICES.md.
import type { PracticeCodeSnippet, PracticeQuote } from '@rafale/core';
import type { PracticeLanguageSource } from '@rafale/ui';
import languagesJson from '../../../data/practice/languages.json';
import codeJson from '../../../data/practice/code/snippets.json';
import tr200 from '../../../data/practice/words/tr/200.json';
import tr1k from '../../../data/practice/words/tr/1k.json';
import en200 from '../../../data/practice/words/en/200.json';
import en1k from '../../../data/practice/words/en/1k.json';
import fr200 from '../../../data/practice/words/fr/200.json';
import fr1k from '../../../data/practice/words/fr/1k.json';
import de200 from '../../../data/practice/words/de/200.json';
import de1k from '../../../data/practice/words/de/1k.json';
import quotesTr from '../../../data/practice/quotes/tr.json';
import quotesEn from '../../../data/practice/quotes/en.json';
import quotesFr from '../../../data/practice/quotes/fr.json';
import quotesDe from '../../../data/practice/quotes/de.json';

interface IndexJson {
  languages: Array<{ id: string; label: string }>;
}
interface WordSetJson {
  words: string[];
}
interface QuotesJson {
  quotes: PracticeQuote[];
}
interface CodeJson {
  snippets: PracticeCodeSnippet[];
}

const wordsById: Record<string, { common: string[]; extended: string[] }> = {
  tr: { common: (tr200 as WordSetJson).words, extended: (tr1k as WordSetJson).words },
  en: { common: (en200 as WordSetJson).words, extended: (en1k as WordSetJson).words },
  fr: { common: (fr200 as WordSetJson).words, extended: (fr1k as WordSetJson).words },
  de: { common: (de200 as WordSetJson).words, extended: (de1k as WordSetJson).words },
};
const quotesById: Record<string, PracticeQuote[]> = {
  tr: (quotesTr as QuotesJson).quotes,
  en: (quotesEn as QuotesJson).quotes,
  fr: (quotesFr as QuotesJson).quotes,
  de: (quotesDe as QuotesJson).quotes,
};
const codeSnippets = (codeJson as CodeJson).snippets;

export const practiceLanguages: PracticeLanguageSource[] = (languagesJson as IndexJson).languages.map((entry) => ({
  id: entry.id,
  label: entry.label,
  source: {
    words: wordsById[entry.id]?.extended ?? [],
    commonWords: wordsById[entry.id]?.common ?? [],
    quotes: quotesById[entry.id] ?? [],
    code: codeSnippets,
  },
}));
