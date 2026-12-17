# Contributing to Rafale

Thanks for helping. Bug reports, translations, new keyboard layouts and code are all welcome.

## Before you start

- For anything larger than a small fix, open an issue first so we can agree on the approach.
- Be kind and constructive in issues and reviews.

## Setup

You need Node.js 20+, pnpm 10, Rust (stable) and the
[Tauri 2 prerequisites](https://tauri.app/start/prerequisites/).

```sh
pnpm install --frozen-lockfile
pnpm dev        # desktop app with hot reload
pnpm dev:ui     # interface only, in a browser (faster for UI work)
node scripts/visual-qa.mjs   # screenshots of every mode into qa-shots/ (needs dev:ui)
```

## Checks

Every pull request must pass:

```sh
pnpm test
pnpm typecheck
pnpm build:ui
cd apps/desktop/src-tauri && cargo check
```

Add or update tests when you change behaviour. Engines in `packages/core` are pure
TypeScript with an injectable clock, so they can be tested without a browser.

## Guidelines

- Code, comments, commit messages and technical docs are written in English.
- Keep `packages/core` free of UI, DOM and platform code.
- Colours, spacing and type sizes come from the tokens in `packages/ui/src/themes/themes.css`;
  do not hard-code them in components.
- CSS classes use the `rf-` prefix.
- Do not add a dependency without discussing it in an issue first.
- Never commit build output (`dist/`, `target/`).

## Translations

Interface strings are written in English in the source and passed through `t()`. Strings kept
in constants are marked with `msg()` so the tests can find them.

- Dictionaries live in `packages/ui/src/i18n/` (`tr.ts`, `fr.ts`), keyed by the English text.
- To add a language: create a dictionary, register it in `i18n.ts` (`LOCALE_IDS`,
  `LOCALE_LABELS`, `DICTIONARIES`) and run `pnpm test`. The i18n test lists every string that is
  still missing.

## Practice data

The files in `data/practice` are generated. Edit the sources in `data/practice/raw` and the
generator in `packages/datagen`, then run `pnpm data:generate`. Only add text you have the right
to share under the project's licenses, and record its source in `THIRD-PARTY-NOTICES.md`.

## Commit messages

Use short, imperative subjects, optionally with a scope, for example
`fix(arcade): keep the lock between boss segments`.
