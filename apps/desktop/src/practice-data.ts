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
import es200 from '../../../data/practice/words/es/200.json';
import es1k from '../../../data/practice/words/es/1k.json';
import it200 from '../../../data/practice/words/it/200.json';
import it1k from '../../../data/practice/words/it/1k.json';
import pt200 from '../../../data/practice/words/pt/200.json';
import pt1k from '../../../data/practice/words/pt/1k.json';
import quotesTr from '../../../data/practice/quotes/tr.json';
import quotesEn from '../../../data/practice/quotes/en.json';
import quotesFr from '../../../data/practice/quotes/fr.json';
import quotesDe from '../../../data/practice/quotes/de.json';
import quotesEs from '../../../data/practice/quotes/es.json';
import quotesIt from '../../../data/practice/quotes/it.json';
import quotesPt from '../../../data/practice/quotes/pt.json';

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
  es: { common: (es200 as WordSetJson).words, extended: (es1k as WordSetJson).words },
  it: { common: (it200 as WordSetJson).words, extended: (it1k as WordSetJson).words },
  pt: { common: (pt200 as WordSetJson).words, extended: (pt1k as WordSetJson).words },
};
const quotesById: Record<string, PracticeQuote[]> = {
  tr: (quotesTr as QuotesJson).quotes,
  en: (quotesEn as QuotesJson).quotes,
  fr: (quotesFr as QuotesJson).quotes,
  de: (quotesDe as QuotesJson).quotes,
  es: (quotesEs as QuotesJson).quotes,
  it: (quotesIt as QuotesJson).quotes,
  pt: (quotesPt as QuotesJson).quotes,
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
