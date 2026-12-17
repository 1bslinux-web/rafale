# Architecture

Rafale is a pnpm monorepo. A Tauri 2 shell hosts a React interface; all typing logic lives in
pure TypeScript engines that know nothing about the DOM or the platform.

```
apps/desktop ──► packages/ui ──► packages/core
     │                                ▲
     └── data/ (JSON, bundled) ───────┘   packages/datagen writes data/practice
```

## packages/core

Pure TypeScript, no dependencies, fully unit-tested. Time is injected through a `Clock`
(`clock.ts`) so every engine is deterministic in tests.

| Module | Responsibility |
| --- | --- |
| `lesson/` | `LessonEngine`: one lesson text, key by key. Error modes `stop` (wait for the right key) and `advance` (mark and move on), optional backspace, pause and resume, per-character results (`pending`, `correct`, `corrected`, `wrong`). `stats.ts` computes WPM (correct characters / 5 per minute), raw WPM, keystroke accuracy and the star rating. |
| `curriculum/` | `buildCurriculum(layout, options)`: generates the training courses from the physical keys of a layout — home, top and bottom rows, capitals, punctuation, numbers, words and sentences. Deterministic (seeded RNG); every lesson only uses keys learned so far. |
| `keyboard/` | Logical layout model: four layers (normal, Shift, AltGr, Shift+AltGr), dead key composition and `resolveCharacter`, which returns the key steps needed to type a character. |
| `practice/` | Flow engine: word streams for time, words, quote and code tests, live statistics and consistency. |
| `arcade/` | Space Defense engine: waves, enemy variants, lock-on, combos, power-ups, boss segments and scoring. |
| `survival/` | `SurvivalEngine`: the clock that clean words extend and mistakes shorten, streak and momentum (which drives the speed effects). |
| `history/` | Session records, personal bests and the history document (`records.ts`), keystroke analysis for "where you slowed down" (`analysis.ts`) and ghost runs (`ghost.ts`). |
| `text/` | `cleanText`: turns a dropped or pasted text into something typable (quotes, dashes, invisible characters, Markdown, characters the layout cannot produce). |

## packages/ui

React 19 components and hooks, styled with plain CSS.

- `themes/themes.css` defines every design token (the "Ultraviolet" palette, type scale,
  spacing, key caps, arcade colours). Components never hard-code colours. Each mode sets its
  accent through `.rf-app[data-mode]`.
- `styles.css` imports the component styles from `styles/` (one file per area); classes use the
  `rf-` prefix.
- `components/` — typing area, statistics, results, pickers, settings drawer, smart keyboard,
  hand guide and small primitives (`ui/Button`, `Dialog`, `Kbd`, `Segmented`, `StarRating`,
  `Icon`).
- `hooks/` — `useLessonSession` (React wrapper around `LessonEngine`), `useSettings`,
  `useAutoPause` (pauses on blur, hidden tab or open dialog), `useResultShortcuts`.
- `keyboards/` — layout catalogue validation, physical geometries (ISO/ANSI × laptop/TKL/full ×
  Windows/Mac), key highlighting and `useSmartTypingInput`, which turns physical key events into
  characters of the selected layout, dead keys included.
- `practice/`, `survival/`, `zen/`, `progress/` and `arcade/` — the mode views; the arcade and
  the Survival warp field draw on canvases. Survival also renders a bloom layer and an SVG
  displacement filter (`Lens.tsx`) for the fisheye; a requestAnimationFrame loop reads the
  engine's momentum into the `--heat` CSS variable and paces the heartbeat.
- `history/` — the history and saved-text stores (local storage), track ids and
  `recordSession`, which records a finished session with its analysis and ghost.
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
  lazily) and the data modules import `data/` JSON at build time.
- `src-tauri/` — the Rust side. It opens the window and exposes small diagnostic commands
  (`commands.rs`). The window is restricted to the capabilities in `capabilities/default.json`.

Settings are stored in the webview's local storage under `rafale:settings:v1`, the session
history under `rafale:history:v1`, kept texts under `rafale:texts:v1` and the arcade records
under `rafale:arcade:best:v1`. The window has `dragDropEnabled: false` so dropped files reach
the web view.

## data

- `keyboards/layouts.json` — the eight supported layouts with their layers, dead keys and
  detection fingerprints.
- `practice/` — word lists, quotes and code snippets, generated by `packages/datagen` from the
  sources in `practice/raw` (`pnpm data:generate`).

## Testing

Vitest runs in every package (`pnpm test`); UI tests use jsdom and Testing Library.
`pnpm typecheck` runs `tsc --noEmit` everywhere. CI also builds the interface and runs
`cargo check` on the Tauri shell.

Visual QA: with `pnpm dev:ui` running, `node scripts/visual-qa.mjs` drives a headless Edge or
Chrome over the DevTools protocol, plays each mode for a moment and saves screenshots to
`qa-shots/` (ignored by git). Options: `--size 1024x640`, `--locale tr`, `--url`, `--out`,
`--browser`, and scene names to run only some of them. It reports overflow and console errors.

Design choices and their reasons are in [DECISIONS.md](DECISIONS.md).
