// @rafale/datagen — build-time generator for the bundled practice data.
export {
  COMMON_SIZE,
  EXCLUDED_WORDS,
  MIN_WORDS,
  PRACTICE_LANGUAGES,
  buildPracticeBundle,
  parseWordList,
  writePracticeBundle,
} from './practice';
export type {
  CodeDoc,
  PracticeBundle,
  PracticeCodeItem,
  PracticeIndexDoc,
  PracticeIndexLanguage,
  PracticeLanguageId,
  PracticeQuoteDocItem,
  QuotesDoc,
  WordSetDoc,
} from './practice';
export { findRepoRoot } from './paths';
