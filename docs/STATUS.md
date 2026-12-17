# Status — 2026-12-17

## Summary

Rafale is a Tauri 2 + React 19 desktop touch typing tutor in a pnpm monorepo (about 21k
lines of TypeScript/TSX). Five modes (Training, Flow, Survival, Zen, Arcade) plus Progress and
the copy desk work against pure TypeScript engines in `packages/core`. On the desktop,
settings, history, saved texts and arcade bests live as JSON files in the app config folder
(DECISIONS D20), writes are flushed before the window closes, and the keyboard layout follows
the Windows layout (Win+Space) unless picked by hand (D22). The first-run card opens in
English and asks for the interface language (D21). A strict CSP protects the release build
(D23). Progress offers a "Practice weak keys" lesson, and a Ctrl+K command palette reaches
every mode, every lesson and the main settings actions. `main` is pushed, the tag `v0.1.0`
was released by the release workflow, and GitHub release "Rafale v0.1.0" carries the Windows
installer.

## Verified commands

| Command | Result |
| --- | --- |
| `pnpm test` | passed — 41 test files, 333 tests (core 10 files / 118 tests, ui 30 / 212, datagen 1 / 3) |
| `pnpm typecheck` | passed — all 4 workspace packages |
| `pnpm build:ui` | passed — Vite built `apps/desktop/dist` |
| `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo check --locked` | passed — `rafale` shell and its tests (unchanged since the last Rust edit) |
| `cargo test --locked` in `apps/desktop/src-tauri` | passed — 6 tests (store files and the Windows layout id) |
| `pnpm build` (local release) | passed — release executable and NSIS installer built earlier in this cycle |
| Release workflow on GitHub | tag `v0.1.0` pushed; run `50113742958` completed `success`; release "Rafale v0.1.0" published with `Rafale_0.1.0_x64-setup.exe` (2,277,462 bytes); the asset was downloaded and checked (MZ executable header) |
| Command palette in the browser (`pnpm dev:ui`) | Ctrl+K opened the palette with `Go to`, `Actions` and `Lessons` (58 commands for the tr-Q curriculum); accent-insensitive search (`top row` → lessons); Enter on `Flow` switched the mode; Enter on `2. Top row · 1` opened Training with that lesson and saved `lastCourseId: top`, `lastLessonId: 1`; `toggle mute` flipped `muted` both ways; Escape closed the palette; a browser screenshot was inspected (dialog fits, no overflow) |
| Weak-keys lesson in the browser (`pnpm dev:ui`) | seeded history with weak `k` and `z` showed "Practice weak keys" under the heatmap; clicking opened Training with the "Weak keys" chip and a Turkish drill whose words all contain `k` or `z`; the 1024×640 screenshot showed the button aligned under the heatmap |
| Release smoke test (built `rafale.exe`) | strict CSP: UI renders; `settings.json` drives locale and onboarding; clicking English rewrote the file; the app followed the Windows layout `tr-Q` from an `en-US` setting; closing went through `onCloseRequested` and the process exited |
| Visual QA at 1024×640 (`onboarding`, `settings`, `progress`) | inspected screenshots: 4-step header on one line, no overflow in the onboarding card, settings drawer or Progress keys block |

## Skipped checks

- Windows code signing: not configured — no certificate; the published installer is unsigned.
- `node scripts/visual-qa.mjs` scenes for the command palette: not added; the palette was
  checked with a browser screenshot instead.
- `pnpm data:generate`: not run — `data/practice/raw` was not touched.

## Environment

- Windows 11 (git-bash), Node v26.15.0, pnpm 10.34.7 (matches `packageManager`), rustc/cargo
  1.100.0.
- Repository: branch `main` pushed to `origin/main`; tag `v0.1.0` pushed; GitHub release
  <https://github.com/1bslinux-web/rafale/releases/tag/v0.1.0>. The remote branch
  `origin/feat/progress-and-new-modes` is already contained in `main` and can be deleted.

## Known risks

- **Unsigned installer.** Windows SmartScreen will warn until a code-signing certificate is
  configured in the release build.
- **Native keyboard following is Windows only.** Other platforms keep the locale guess and
  the manual picker (DECISIONS D22).
- **Crash before flush.** Writes are flushed on window close; a crash or forced kill can
  still lose a write queued in the last moments.
- **Palette lesson calls were fixed in the same pass.** Opening a lesson previously did two
  settings updates in one tick (lesson choice, then mode switch) and the second could drop
  the first; `App.openLesson` now writes both in one update.

## First next step

Stage 4: add new keyboard layouts with their practice data — Spanish, Italian and Portuguese
layouts plus Dvorak and Colemak, with word lists generated from licensed sources and recorded
in `THIRD-PARTY-NOTICES.md`. Configure Windows code signing whenever a certificate is
available.
