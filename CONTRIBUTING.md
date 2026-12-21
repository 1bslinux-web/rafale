# Contributing to Rafale

Thanks for helping. Bug reports, translations, new keyboard layouts and code are all welcome.

## Before you start

- New to the codebase? [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) maps the packages, entry
  points and storage; [docs/STATUS.md](docs/STATUS.md) records the verified current state and
  what to do next.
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
cd apps/desktop/src-tauri
cargo fmt --check
cargo clippy --locked --all-targets -- -D warnings
cargo check
```

Add or update tests when you change behaviour. Engines in `packages/core` are pure
TypeScript with an injectable clock, so they can be tested without a browser.

## Releasing

Releases are cut from annotated tags; the Release workflow runs the tests, builds the Windows
NSIS installer, signs it for the updater and publishes the installer, its `.exe.sig`,
`latest.json` and the matching `CHANGELOG.md` section as release notes to the GitHub release.
Installed apps then find the new version in Settings → Updates.

1. Add a `## [X.Y.Z] - YYYY-MM-DD` section to `CHANGELOG.md`; the release workflow uses it
   for the GitHub release notes and for `latest.json` (`scripts/release-notes.mjs` — it fails
   when the section is missing or empty).
2. Bump the version in the eight manifests: `package.json` (root), `apps/desktop/package.json`,
   `packages/core/package.json`, `packages/ui/package.json`, `packages/datagen/package.json`,
   `apps/desktop/src-tauri/Cargo.toml`, the `rafale` entry in
   `apps/desktop/src-tauri/Cargo.lock`, and `apps/desktop/src-tauri/tauri.conf.json`.
3. Commit (`chore: bump version to X.Y.Z`), create an annotated tag
   (`git tag -a vX.Y.Z -m "Rafale X.Y.Z"`) and push `main` and the tag.
4. Watch the Release workflow until it succeeds and confirm the release carries the `.exe`,
   `.exe.sig` and `latest.json`, and that the release notes match the changelog section.

Never move or force-push a release tag: the workflow runs on every `v*` tag push and a move
triggers a rebuild of that tag.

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
Every word and quote must be typeable on every layout of its language (for example no `œ`
in French and no `ß` in German); `packages/ui/test/practice-data.test.ts` enforces this.

## Commit messages

Use short, imperative subjects, optionally with a scope, for example
`fix(arcade): keep the lock between boss segments`.
