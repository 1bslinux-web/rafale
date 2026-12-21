# Practice data sources and licenses

- `words-<lang>.txt`: the first 1000 filtered words of
  [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords)
  `content/2018/<lang>/<lang>_50k.txt` (languages `tr`, `en`, `fr`, `de`, `es`, `it`, `pt`;
  2–10 letters, no duplicates).
  Data license: **CC-BY-SA-4.0** (per the FrequencyWords README; based on OpenSubtitles2018).
  The derived lists stay under CC-BY-SA-4.0 and keep the attribution in `THIRD-PARTY-NOTICES.md`.
  The generator additionally drops contraction fragments and filler words (`EXCLUDED_WORDS`).
- Every word and quote must be typeable on every layout of its language (for example no `œ`
  in French, and no `ß` in German because the Swiss German layout has no `ß`). The generator
  drops untypeable words listed in `UNTYPEABLE_WORDS`; the test
  `packages/ui/test/practice-data.test.ts` enforces the rule on the bundled data.
- `quotes-<lang>.json`: 20 quotes per language — proverbs, short public-domain translations and
  original sentences signed "Rafale" (MIT, like the code).
- `code.json`: 12 original code snippets (MIT).
- Generation: `pnpm data:generate` (`packages/datagen/src/cli.ts`) writes
  `data/practice/languages.json`, `data/practice/words/...`, `data/practice/quotes/...` and
  `data/practice/code/snippets.json`.
