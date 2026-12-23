# Architecture

Rafale is a pnpm monorepo. A Tauri 2 shell hosts a React interface; all typing logic lives in
pure TypeScript engines that know nothing about the DOM or the platform.

```
apps/desktop ──► packages/ui ──► packages/core
     │                                ▲
     └── data/ (JSON, bundled) ───────┘   packages/datagen writes data/practice
```

## Entry points and test chain

- **Interface:** `apps/desktop/index.html` → `apps/desktop/src/main.tsx` →
  `apps/desktop/src/App.tsx` (composition root: settings, rail, dialogs, copy desk). The mode
  wrappers live in `apps/desktop/src/modes/`; Training is eager, the other modes and Progress
  are lazy chunks.
- **Data modules:** `keyboard-data.ts` imports `data/keyboards/layouts.json`;
  `practice-data.ts` imports the generated JSON under `data/practice/`; `curriculum-data.ts`
  calls `buildCurriculum` with the selected layout.
- **Rust shell:** `apps/desktop/src-tauri/src/main.rs` → `lib.rs` (registers commands in
  `commands.rs`: `app_version`, `read_store` / `write_store` for the application documents,
  and `active_keyboard_layout` for the Windows keyboard layout).
  `apps/desktop/src/storeFiles.ts` maps each document key to its file name;
  `src/main.tsx` installs the file-backed storage and its close-time flush before rendering.
- **Core surface:** `packages/core/src/index.ts` re-exports the engines; each engine folder
  has its own `index.ts`.
- **Checks:** `pnpm test` (Vitest in `packages/{core,ui,datagen}`; core tests in
  `packages/core/test/<module>/`, UI tests in `packages/ui/test/`), `pnpm typecheck`,
  `pnpm build:ui`, and `cargo check` / `cargo test` in `apps/desktop/src-tauri`. CI
  (`.github/workflows/ci.yml`) runs the same checks on Ubuntu and Windows.

## packages/core

Pure TypeScript, no dependencies, fully unit-tested. Time is injected through a `Clock`
(`clock.ts`) so every engine is deterministic in tests.

| Module | Responsibility |
| --- | --- |
| `lesson/` | `LessonEngine`: one lesson text, key by key. Error modes `stop` (wait for the right key) and `advance` (mark and move on), optional backspace, pause and resume, per-character results (`pending`, `correct`, `corrected`, `wrong`). `stats.ts` computes WPM (correct characters / 5 per minute), raw WPM, keystroke accuracy and the star rating. |
| `curriculum/` | `buildCurriculum(layout, options)`: generates the training courses from the physical keys of a layout — home, top and bottom rows, capitals, punctuation, numbers, words and sentences. Deterministic (seeded RNG); every lesson only uses keys learned so far. |
| `keyboard/` | Logical layout model: four layers (normal, Shift, AltGr, Shift+AltGr), dead key composition and `resolveCharacter`, which returns the key steps needed to type a character. |
| `practice/` | Flow engine: word streams for time, words, quote and code tests, live statistics and consistency. `align.ts` keeps prose in step with the words: Space after a missing letter jumps to the next word and extra letters wait at the space; code is typed position by position. |
| `arcade/` | Space Defense engine: waves, enemy variants, lock-on, combos, power-ups, boss segments and scoring. |
| `survival/` | `SurvivalEngine`: the clock that clean words extend and mistakes shorten, streak and momentum (which drives the speed effects). |
| `history/` | Session records, personal bests and the history document (`records.ts`), keystroke analysis for "where you slowed down" (`analysis.ts`), ghost runs (`ghost.ts`) and weak-key practice targets and drills (`weakKeys.ts`). |
| `text/` | `cleanText`: turns a dropped or pasted text into something typable (quotes, dashes, invisible characters, Markdown, characters the layout cannot produce). |

## packages/ui

React 19 components and hooks, styled with plain CSS.

- `themes/themes.css` defines every design token (the "Ultraviolet" palette, type scale,
  spacing, key caps, arcade colours). Components never hard-code colours. Each mode sets its
  accent through `.rf-app[data-mode]`.
- `styles.css` imports the component styles from `styles/` (one file per area); classes use the
  `rf-` prefix.
- `components/` — typing area, statistics, results, pickers, settings drawer, smart keyboard,
  hand guide, the command palette (`CommandPalette` over `utils/commands.ts`, accent-insensitive
  search and ranking), the updates section (`UpdatePanel`, driven by injected check / install /
  restart callbacks) and small primitives (`ui/Button`, `Dialog`, `Kbd`, `Segmented`,
  `StarRating`, `Icon`).
- `hooks/` — `useLessonSession` (React wrapper around `LessonEngine`), `useSettings`,
  `useAutoPause` (pauses on blur, hidden tab or open dialog), `useResultShortcuts` and
  `keyGrace.ts` (result shortcuts answer only after 600 ms without a key).
- `storage/` — `appStorage()` is the one place stores ask for storage: the installed backend
  (the desktop file store) or localStorage. `openFileBackedStorage` builds the synchronous
  cache over the desktop files, queues writes per file, migrates values left in localStorage
  by older versions and exposes `flush()` for the close-time wait. A file that is unreadable or
  not accepted by its store is set aside; one that is only unavailable is locked for the run
  (never written). `errors.ts` carries both to the toasts in `components/StorageToasts.tsx`.
- `keyboards/` — layout catalogue validation, physical geometries (ISO/ANSI × laptop/TKL/full ×
  Windows/Mac), key highlighting and `useSmartTypingInput`, which turns physical key events into
  characters of the selected layout, dead keys included. `detect.ts` matches web layout maps
  and Windows layout ids (KLID) to the catalogue.
- `practice/`, `survival/`, `zen/`, `progress/` and `arcade/` — the mode views; the arcade and
  the Survival warp field draw on canvases. Survival also renders a bloom layer and an SVG
  displacement filter (`Lens.tsx`) for the fisheye; a requestAnimationFrame loop reads the
  engine's momentum into the `--heat` CSS variable and paces the heartbeat. Progress shows
  the heatmap, history and a "Practice weak keys" action; `App.practiceWeakKeys` turns the
  picked characters into a Training lesson with the practice language's words.
- `history/` — the history and saved-text stores (application storage), track ids and
  `recordSession`, which records a finished session with its analysis and ghost. `document.ts`
  checks stored and imported documents; `migrate.ts` moves v0.4 records to today's track ids.
- `sound/` — sounds synthesized with the Web Audio API (no audio files). `synth.ts` holds the
  audio context and the master bus (compressor and make-up gain); `typingSfx.ts` builds every
  sound (key profiles soft, thock and clicky, errors, bonus, heartbeat, stars) from tones and
  noise. `play(kind, variant, level)` takes a 0–1 level that some sounds follow, such as the
  Survival bonus and heartbeat.
- `i18n/` — English source strings with Turkish and French dictionaries. `msg()` marks
  constant strings; a test checks that every string has a translation.
- `settings.ts` — the settings model, validated field by field when loaded.

## apps/desktop

- `src/` — the application shell (`App.tsx`): side rail, dialogs, file drop and paste for the
  copy desk; `modes/` holds one wrapper per mode (Training is loaded eagerly, the others
  lazily) and the data modules import `data/` JSON at build time. `main.tsx` installs the
  file-backed storage, flushes it on `onCloseRequested` and then mounts React;
  `systemKeyboard.ts` follows the Windows layout while `keyboardAuto` is on. `App.tsx` also
  binds Ctrl+K / Cmd+K to the command palette and builds its commands (modes, lessons,
  settings actions). `updates.ts` wraps `@tauri-apps/plugin-updater` and
  `@tauri-apps/plugin-process` for the Settings "Updates" section: `checkForUpdate`,
  `installUpdate` (flushes pending writes with `flushAppStorage` before the installer runs)
  and `restartApp`.
- `src-tauri/` — the Rust side. It opens the window, exposes the document, version and
  keyboard-layout commands (`commands.rs`), and registers `tauri-plugin-process` and
  `tauri-plugin-updater` (`lib.rs`). The window is restricted to the capabilities in
  `capabilities/default.json`:
  `core:default`, `core:window:allow-destroy` (close-time flush), `updater:default` and
  `process:default`. `tauri.conf.json` holds the updater's public key and `latest.json`
  endpoint; the release workflow signs the installer and publishes `.exe.sig` and
  `latest.json` next to it (DECISIONS D24).

The documents are stored under fixed keys — `rafale:settings:v1`, `rafale:history:v1`,
`rafale:texts:v1` and `rafale:arcade:best:v1`. On the desktop they are files in the app config
folder (`app.rafale.desktop` on Windows, e.g.
`%APPDATA%\app.rafale.desktop\settings.json`): `read_store` / `write_store` accept only the
whitelisted names `settings`, `history`, `texts` and `arcade-best`, write each document via a
temporary file and rename, and cap a document at 32 MB. `set_aside_store` renames a document
that cannot be used to `<name>.unreadable-<unix ms>.json` in the same folder. The interface keeps a synchronous
in-memory cache and persists changes immediately in the background, and `flushAppStorage()`
waits for that queue (used before closing the window and before an update installs). In the
browser build
(`pnpm dev:ui`) and in tests the same keys live in localStorage; on first desktop launch a
key missing from the files is seeded from localStorage and written to its file once. The
window has `dragDropEnabled: false` so dropped files reach the web view. On window close the
webview awaits the write queue before destroying the window, so a change made just before
closing still lands in the file. Installed updates replace program files only; this config
folder is untouched, so settings and history survive updates.

## data

- `keyboards/layouts.json` — the fourteen supported layouts with their layers, dead keys,
  detection fingerprints and Windows layout ids (`windowsKlid`).
- `practice/` — word lists, quotes and code snippets, generated by `packages/datagen` from the
  sources in `practice/raw` (`pnpm data:generate`).

## Testing

Vitest runs in every package (`pnpm test`); UI tests use jsdom and Testing Library.
`pnpm typecheck` runs `tsc --noEmit` everywhere. CI also builds the interface and runs
`cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo check` and
`cargo test` on the Tauri shell.

The Rust commands have unit tests in `commands.rs` (`cargo test` in `apps/desktop/src-tauri`,
run in a temporary folder).

## Release

`pnpm build` compiles the release executable and bundles the NSIS installer under
`apps/desktop/src-tauri/target/release/bundle/nsis/`. `.github/workflows/release.yml` does the
same on `windows-latest` for a pushed `v*` tag (or manual dispatch), signs the installer for
the updater, uploads the installer as an artifact and publishes the `.exe`, `.exe.sig` and
`latest.json` on the GitHub release. Release notes are the matching `CHANGELOG.md` section
(`scripts/release-notes.mjs`), used for the GitHub release and for `latest.json` via
`scripts/update-manifest.mjs --notes-file`. The installer is not code-signed yet.
`app.security.csp` in `tauri.conf.json` is the strict production policy; `devCsp` adds Vite's
dev server and HMR websocket for `pnpm dev`; Tauri's build-time asset hashing and nonces stay
enabled.

Visual QA: with `pnpm dev:ui` running, `node scripts/visual-qa.mjs` drives a headless Edge or
Chrome over the DevTools protocol, plays each mode for a moment and saves screenshots to
`qa-shots/` (ignored by git). Options: `--size 1024x640`, `--locale tr`, `--url`, `--out`,
`--browser`, and scene names to run only some of them. It reports overflow and console errors.

Design choices and their reasons are in [DECISIONS.md](DECISIONS.md).
