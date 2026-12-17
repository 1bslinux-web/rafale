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
texts stay on the computer: files in the app config folder on the desktop (D20), localStorage
in the browser build.

**D3. Open source under MIT.** Code is MIT (`LICENSE`). Bundled third-party material keeps its
own licence and is listed in `THIRD-PARTY-NOTICES.md`; new material needs an entry there.
Rafale is an original project: do not copy lessons, texts, sounds, artwork or names from other
typing programs, and do not name them in the code or docs.

**D4. Languages.** Code, comments and technical docs are English. The interface is English,
Turkish and French; on first launch it starts in English and the first-run card asks for the
language (D21), then remembers it. The README exists in English and French.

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

## Process

**D19. Project memory and status (2026-12-17).** `AGENTS.md` holds the working rules;
`docs/STATUS.md` is the verified snapshot (commands actually run, skipped checks, risks, next
step); `docs/ARCHITECTURE.md` is the structure; `docs/ROADMAP.md` lists priorities and gaps
with evidence, P1 then P2; `docs/DECISIONS.md` keeps the reasons. `README.md` and
`CHANGELOG.md` describe the product and may lag: a contradiction with the code is recorded as
drift in STATUS and ROADMAP instead of being silently rewritten. One fact lives in one
document; `CLAUDE.md` only points to `AGENTS.md`.

**D20. Desktop documents live in files (2026-12-17).** On the desktop, settings, history,
saved texts and arcade bests are JSON files in the app config folder (`settings.json`,
`history.json`, `texts.json`, `arcade-best.json`). The webview keeps a synchronous cache and
writes through two Rust commands, `read_store` and `write_store`; the names are whitelisted
there, writes go through a temporary file and rename (never a half-written document), and a
document is capped at 32 MB. Existing localStorage values are migrated once at startup when
the matching file is absent; the file wins on later launches. The browser build (`pnpm
dev:ui`) keeps using localStorage, so storage stays behind one interface (`appStorage()` in
`packages/ui/src/storage/`).

**D21. First-run language question (2026-12-17).** A fresh install starts in English
(`defaultSettings().locale = 'en'`) even when the system language is something else, and the
first step of the onboarding card asks for the interface language in English — English,
Türkçe, Français, shown in their own names. Picking one switches the whole interface at once
and is saved immediately, so closing the card later does not lose the choice. The keyboard is
still guessed from the system language until the user picks one. This replaces the earlier
"starts in the system language" behaviour; the language remains editable in Settings.

**D22. The desktop follows the Windows keyboard layout (2026-12-17).** The Rust command
`active_keyboard_layout` returns the Windows layout id (KLID, low word of the foreground
window's HKL). Each layout in `data/keyboards/layouts.json` carries its `windowsKlid`
(e.g. `0000041F` for Turkish Q); `layoutIdForKlid` matches the two.
`apps/desktop/src/systemKeyboard.ts` polls every 1.5 s and on window focus while
`settings.keyboardAuto` is true (default), and updates the logical layout (keeping the
physical geometry) when the catalogue knows the new id. Picking a layout by hand in the
keyboard picker sets `keyboardAuto: false` and pins it; the "Follow the system keyboard
layout" switch in Settings turns following back on. Unknown layouts and non-Windows
platforms are ignored, leaving the current selection.

**D23. Strict CSP and a tagged release workflow (2026-12-17).** `tauri.conf.json` sets a
strict production `csp` (`default-src 'self'`, scripts from `'self'` only, inline styles
allowed for React attributes, `connect-src 'self' ipc: http://ipc.localhost`, no objects,
frames or form posts) and a separate `devCsp` that adds Vite's HMR websocket and dev
scripts; Tauri's build-time hashing and nonces stay enabled. The release build's policy was
checked in a real run. `.github/workflows/release.yml` runs tests and `pnpm build` on
`windows-latest`, uploads the NSIS installer and publishes it to the GitHub release for
`v*` tags; the installer is unsigned until a certificate is configured.
