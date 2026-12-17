# Status — 2026-12-17

## Summary

Rafale is a Tauri 2 + React 19 desktop touch typing tutor in a pnpm monorepo (about 21k
lines of TypeScript/TSX). Five modes (Training, Flow, Survival, Zen, Arcade) plus Progress and
the copy desk work against pure TypeScript engines in `packages/core`. On the desktop,
settings, history, saved texts and arcade bests live as JSON files in the app config folder
(DECISIONS D20), writes are flushed before the window closes, and the keyboard layout follows
the Windows layout (Win+Space) unless picked by hand (D22). The first-run card opens in
English and asks for the interface language (D21). A strict CSP protects the release build
(D23), and a GitHub workflow builds and publishes the Windows installer from a `v*` tag.
`main` sits on `e60f29a` with these changes committed on top. Progress offers a "Practice weak
keys" lesson built from the slowest and most missed keys of the heatmap.

## Verified commands

| Command | Result |
| --- | --- |
| `pnpm test` | passed — 39 test files, 323 tests (core 10 files / 118 tests, ui 28 / 202, datagen 1 / 3) |
| `pnpm typecheck` | passed — all 4 workspace packages |
| `pnpm build:ui` | passed — Vite built `apps/desktop/dist` |
| `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo check --locked` | passed — `rafale` shell and its tests |
| `cargo test --locked` in `apps/desktop/src-tauri` | passed — 6 tests (store files and the Windows layout id) |
| `pnpm build` | passed — release executable and NSIS installer `apps/desktop/src-tauri/target/release/bundle/nsis/Rafale_0.1.0_x64-setup.exe` (2.17 MiB) |
| Release smoke test (built `rafale.exe`) | strict CSP: UI renders; `settings.json` edited to `locale: tr` and `onboardingDismissed: false` opened the onboarding card in Turkish with the language step selected; clicking English switched the UI live and rewrote `settings.json` (`locale: en`); with the file set to `en-US` and `keyboardAuto: true` the running app picked up the Windows layout `tr-Q` within seconds and saved it; the title bar close went through `onCloseRequested` and the process exited. |
| Dev smoke test (`pnpm dev`) | window opens with `devCsp` (Vite and HMR allowed), Turkish UI loaded from the files, closes cleanly; no Vite process left behind. |
| Visual QA at 1024×640 (`node scripts/visual-qa.mjs … onboarding settings`) | inspected the two screenshots: the 4-step header fits on one line, the language card and settings drawer have no overflow or cut text. |
| Weak-keys lesson in the browser (`pnpm dev:ui`) | with a seeded history (weak `k` and `z`), the Progress "Your keys" block showed "Practice weak keys" under the heatmap; clicking it opened Training with the "Weak keys" chip and a Turkish drill whose words all contain `k` or `z`; the 1024×640 screenshot showed the button aligned under the heatmap without overflow. |

## Skipped checks

- `.github/workflows/release.yml` on GitHub: not run — needs a push/tag (push awaits
  approval); its build step was verified locally with `pnpm build`.
- Windows code signing: not configured — no certificate; the installer is unsigned.
- `pnpm data:generate`: not run — `data/practice/raw` was not touched.

## Environment

- Windows 11 (git-bash), Node v26.15.0, pnpm 10.34.7 (matches `packageManager`), rustc/cargo
  1.100.0.
- Repository: branch `main`, base commit `e60f29a`; the changes described here are committed
  on top. The remote branch `origin/feat/progress-and-new-modes` points into `main`
  (already merged).

## Known risks

- **Unsigned installer.** Windows SmartScreen will warn until a code-signing certificate is
  configured in the release build (`.github/workflows/release.yml`).
- **Release workflow untested on GitHub.** The YAML parses and the same build steps passed
  locally, but the first tagged run still has to be watched.
- **Native keyboard following is Windows only.** Other platforms keep the locale guess and
  the manual picker (DECISIONS D22).
- **Crash before flush.** Writes are flushed on window close; a crash or forced kill can
  still lose a write queued in the last moments.
- **Documentation drift (small).** None known in `CHANGELOG.md` any more; earlier Survival
  effect wording was corrected in this pass.

## First next step

Configure Windows code signing (certificate plus Tauri signing settings) and then tag
`v0.1.0`, pushing both so `.github/workflows/release.yml` publishes the first installer.
Pushing needs the owner's go-ahead.
