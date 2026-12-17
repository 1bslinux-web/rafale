# Decisions

Why Rafale is the way it is. Each entry states the decision, the reason and what it means for
changes. Add an entry when a choice would not be obvious from the code; change an entry only
when the decision itself changes.

## Product

**D1. A desktop program, not a website.** Rafale ships as a Tauri 2 app for Windows first.
The interface also runs in a browser (`pnpm dev:ui`) for quick UI work and visual QA, but
nothing may depend on being served from the web: no network calls, no accounts, no remote
assets. Fonts and data are bundled.

**D2. Private by design.** No telemetry and no network. Settings, history, ghosts and saved
texts stay on the computer (local storage of the web view today; a file in the app data folder
is on the roadmap).

**D3. Open source under MIT.** Code is MIT (`LICENSE`). Bundled third-party material keeps its
own licence and is listed in `THIRD-PARTY-NOTICES.md`; new material needs an entry there.
Rafale is an original project: do not copy lessons, texts, sounds, artwork or names from other
typing programs, and do not name them in the code or docs.

**D4. Languages.** Code, comments and technical docs are English. The interface is English,
Turkish and French; it starts in the system language. The README exists in English and
French.

**D5. Keyboard layouts are data.** The eight layouts live in `data/keyboards/layouts.json`
with their layers and dead keys; lessons are generated from the physical keys of the chosen
layout (`buildCurriculum`), so a new layout needs no new lesson text.

## Design

**D6. The "Ultraviolet" palette.** The colour system is built on five colours the project
owner picked: Periwinkle, Hyper Magenta, Ultrasonic Blue, Velvet Purple and Black. Every
colour is a token in `packages/ui/src/themes/themes.css`; components never hard-code colours.
Text tokens are checked for at least 4.5:1 contrast by `theme.test.ts`. See `DESIGN.md`.

**D7. One accent per mode.** Each mode sets `--c-accent` through `.rf-app[data-mode]`
(Survival coral `#FF7A59`, Zen lavender `#B9A8FF`, …). The ghost caret is always amber
`#F59E0B` so it never reads as the player's own caret.

**D8. Side rail shell.** Modes, Progress, the copy desk, the keyboard picker and Settings sit
in a vertical rail on the left; the main area belongs to the active mode. The layout must hold
at 1024×640 without cut content.

## Modes

**D9. Survival tuning** (`packages/core/src/survival/engine.ts`, `SURVIVAL_DEFAULTS`). The run
starts with 6 s. A clean word buys 1.5 s at first, shrinking to 0.85 s over four minutes, and
the bonus scales with word length (×0.6 to ×2). A mistake costs 1 s; the bank is capped at
12 s. Earlier tuning (shrinking to 0.6 s over 90 s) made runs impossible too soon; the slower
ramp keeps the pressure rising without a wall.

**D10. Survival speed feel.** Momentum (0–1) combines speed (20–70 wpm) and the clean-word
streak (full after 6 words). It drives warp streaks, bloom, an SVG fisheye lens and a
heartbeat that quickens from about 65 to 160 bpm. A mistake resets the streak, and the
effects drop back at once. The setting is Follow the system / Always on / Off and defaults to
**Always on**: many Windows machines have animation effects turned off, which made "follow the
system" hide the effects entirely. Saved settings from before (`true`) read as Always on.

**D11. Zen never punishes.** No clock, no score, no error count. A wrong key plays its sound
but does not move the caret, so one slip cannot shift the rest of the line.

**D12. Ghosts.** A ghost is the best run on a track (same lesson, same test settings), stored
as compact keystroke timings. A run only becomes the ghost with at least 90 % accuracy
(`GHOST_MIN_ACCURACY`) and a better speed. At most 80 ghosts are kept (`MAX_GHOSTS`); the
ones recorded longest ago are dropped first.

**D13. History.** Every finished lesson, test and round is a `SessionRecord`
(`packages/core/src/history/records.ts`); the last 1000 are kept (`MAX_SESSIONS`), with
personal bests per track and per-key timing for the slow-keys heatmap. The document is
versioned (`rafale:history:v1`) and validated record by record when loaded, so a damaged entry
is skipped instead of breaking the app.

**D14. Copy desk cleans, it does not refuse.** Dropped or pasted text goes through
`cleanText`: typographic quotes and dashes become plain ones, invisible characters and
Markdown markup are removed, and characters the current layout cannot produce are dropped and
listed, so the user sees what changed before typing.

## Sound

**D15. Synthesized sound only.** All sounds are made with the Web Audio API
(`packages/ui/src/sound/`); there are no audio files to license. The mix runs through a
compressor with make-up gain so fast typing stays loud without clipping. Key sounds have three
profiles (soft, thock, clicky); thock is the default.

## Engineering

**D16. Pure core.** `packages/core` has no DOM, React or platform code and no dependencies.
Time is injected through a `Clock` so engines are deterministic in tests.

**D17. No new dependencies without discussion.** The dependency list is short on purpose. Open
an issue first; `pnpm install --frozen-lockfile` must keep working.

**D18. Versioned storage keys.** Every stored document has a `:v1`-style key and a
normalizer. A format change bumps the version and migrates the old document; it never reads an
old document as the new format.
