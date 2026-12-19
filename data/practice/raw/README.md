# Practice data sources and licenses

- `words-<lang>.txt`: the first 1000 filtered words of
  [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords)
  `content/2018/<lang>/<lang>_50k.txt` (languages `tr`, `en`, `fr`, `de`, `es`, `it`, `pt`;
  2–10 letters, no duplicates).
  Data license: **CC-BY-SA-4.0** (per the FrequencyWords README; based on OpenSubtitles2018).
  The derived lists stay under CC-BY-SA-4.0 and keep the attribution in `THIRD-PARTY-NOTICES.md`.
  The generator additionally drops contraction fragments and filler words (`EXCLUDED_WORDS`).
- `quotes-<lang>.json`: 20 quotes per language — proverbs, short public-domain translations and
  original sentences signed "Rafale" (MIT, like the code).
- `code.json`: 12 original code snippets (MIT).
- Generation: `pnpm data:generate` (`packages/datagen/src/cli.ts`) writes
  `data/practice/languages.json`, `data/practice/words/...`, `data/practice/quotes/...` and
  `data/practice/code/snippets.json`.
