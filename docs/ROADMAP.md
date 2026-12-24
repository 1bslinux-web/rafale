# Roadmap

Ideas and planned work, roughly in priority order. Open an issue before starting on one.
Verified current state is in [STATUS.md](STATUS.md); evidence paths below may move.

## Now — P1 gaps

- **Code signing.** `.github/workflows/release.yml` builds and publishes the NSIS installer
  from a `v*` tag; releases `v0.3.0` and `v0.4.0` are signed for the updater, but without a
  Windows certificate the installer stays unsigned and SmartScreen warns. Add the certificate
  and Tauri's signing configuration when one is available.

## Later

- More layouts (Nordic, Cyrillic, AZERTY variants) and their practice words.
- More interface languages (e.g. Spanish, German).
- Optional background music.
- macOS and Linux builds (README: Windows is the primary, only tested platform; native
  keyboard following is Windows-only today, and the release workflow builds Windows only).

## Known drift and small gaps — P2

- **Desktop-only features in the browser build:** file storage, close flush and system
  keyboard following are Tauri-only; `pnpm dev:ui` keeps localStorage and the manual picker.

## Done

- **Arcade upgrades and pacing, visual pass, simpler README (2026-12-24, unreleased).** See
  DECISIONS D35 and the `[Unreleased]` section of `CHANGELOG.md`.
- **Roadmap Faz 1–6 polish, performance, themes, features and `en-GB` (2026-12-23).** Fixed
  ISO/numpad geometry, input/IME/dialog handling, Turkish Unicode folding, mode bugs, and
  async Rust atomic storage. Added speed unit & focus mode parity, `accents` curriculum,
  direct DOM caret/keycap updates, lazy per-language chunks, Arcade/Survival GPU optimizations,
  shared Web Audio context, Daylight & High contrast themes with font scaling, 1024×640 polish,
  accessibility upgrades, bigram trainer, real `keyup` audio, metronome, daily goal, multi-part
  Copy Desk, 26 language-tagged code snippets, Caps Lock badge, and UK English (`en-GB`) layout
  (DECISIONS D33).
- **Five more layouts and three practice languages (2026-12-19).** Spanish (`es-ES`), Italian
  (`it-IT`), Portuguese (`pt-PT`), US Dvorak (`en-DV`) and US Colemak (`en-CO`)
  added to `data/keyboards/layouts.json` from the kbdlayout.info XML tables (KLIDs
  `0000040A`, `00000410`, `00000816`, `00010409`, `00060409`); Flow, Survival, Zen and
  Arcade gained Spanish, Italian and Portuguese word lists and 20 quotes each (DECISIONS
  D28, STATUS.md).
- **CI lint, tidy core tests and release notes from the changelog (2026-12-19).** CI runs
  `cargo fmt --check` and `cargo clippy --locked --all-targets -- -D warnings`; the
  SurvivalEngine tests moved to `packages/core/test/survival/engine.test.ts` and the text
  tests to `packages/core/test/text/clean.test.ts` (the custom practice test joins
  `test/practice/practice.test.ts`; the old `test/history/survival-text.test.ts` is gone);
  the unused `desktop_info`/`config_dir` commands left the Rust shell; release notes come
  from the matching `CHANGELOG.md` section (`scripts/release-notes.mjs`,
  `update-manifest.mjs --notes-file`, DECISIONS D27).
- **Public repository and anonymous history (2026-12-19).** Force-pushed the rewritten
  anonymous `main` over the remote, moved `v0.1.0` to the rewritten commit and deleted the
  stale `feat/progress-and-new-modes` branch (remote and local); the remote's redesigned
  README and screenshots were re-committed on top of the anonymous history. All remote
  commits and tags use `1bslinux-web@users.noreply.github.com` (DECISIONS D25, D26).
- **Signed releases and verified in-app update (2026-12-19).** `v0.2.0` and `v0.2.1` were
  published by the Release workflow with signed NSIS installers and `latest.json`. On this PC
  v0.2.0 was installed over v0.1.0, Settings → Updates offered v0.2.1, downloaded and
  passive-installed it, and the app restarted as 0.2.1 with `settings.json` and `history.json`
  byte-identical before and after (DECISIONS D26).
- **Desktop documents in files (2026-12-17).** Settings, history, saved texts and arcade
  bests are JSON files in the app config folder, with one-time migration from localStorage
  (DECISIONS D20).
- **Flush on close (2026-12-17).** `main.tsx` waits for queued writes through
  `onCloseRequested` before the window is destroyed (`core:window:allow-destroy`).
- **Strict CSP (2026-12-17).** `tauri.conf.json` has a strict production `csp` and a looser
  `devCsp` for Vite; verified in the release build (DECISIONS D23).
- **Release workflow (2026-12-17).** `.github/workflows/release.yml` tests, builds the NSIS
  installer on `windows-latest`, uploads it as an artifact and publishes it to the GitHub
  release for `v*` tags; CI also runs `cargo test`.
- **System keyboard following (2026-12-17).** The desktop follows the Windows layout
  (Win+Space), with a switch in Settings and a manual pick pinning the layout (DECISIONS D22).
- **First-run language question (2026-12-17).** The onboarding card opens in English and asks
  for the interface language first (DECISIONS D21).
- **Lessons from weak keys (2026-12-17).** Progress has a "Practice weak keys" button under
  the heatmap: `weakCharacters` picks the slowest and most missed keys, `buildWeakKeysDrill`
  builds a short text from practice words that use them (characters repeated as a fallback),
  and the app opens it as a Training lesson.
- **Command palette (2026-12-17).** Ctrl+K opens a filterable palette with every mode, every
  lesson, Settings, the keyboard picker, the copy desk and the sound/ghost/hand-guide/finger
  colour toggles; arrow keys and Enter run commands, Escape closes.
- **First release (2026-12-17).** Tag `v0.1.0` triggered `.github/workflows/release.yml`
  (run `50113742958`, success); GitHub release "Rafale v0.1.0" carries the NSIS installer
  (`Rafale_0.1.0_x64-setup.exe`).
- **In-app updater (2026-12-17, pipeline ready, release pending).** Settings → Updates checks
  the release `latest.json`, downloads the signed installer and installs it (passive NSIS);
  pending writes are flushed first and app data in the config folder is untouched. The
  release workflow signs the installer (`*.exe.sig`), writes `latest.json` with
  `scripts/update-manifest.mjs` and uploads both; action versions moved to Node 24-ready
  majors. `v0.2.0` and the end-to-end update test wait for the public-repo decision.
