# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.4.0] - 2026-12-21

### Fixed

- Variant keyboard layouts (Turkish F, US Dvorak, US Colemak) are detected when
  `keyboardAuto` is on: the Windows layout id is read in full instead of the language id.
- A dead key followed by Space now types the dead character (`` ` ``, `^`, `~`, `´`, `¨`),
  and the key hint shows the Space step.
- Practice words and quotes are typeable on every layout of their language (French `œ`,
  Swiss German `ß`), and code snippets that need a character the active layout cannot type
  are left out.
- An unreadable history is copied to `history-corrupt.json` before a new save replaces it,
  and importing a history asks for confirmation before replacing the current one.
- Storage failures now show a warning instead of only logging to the console.
- The Training mode is covered by the error boundary like every other mode; dropped files
  saved as UTF-16 or Windows-1252 are read correctly.

### Changed

- Turkish comments in the TypeScript sources were translated to English.

## [0.3.0] - 2026-12-19

### Added

- Five more keyboard layouts: Spanish (Spain), Italian, Portuguese, US Dvorak and US Colemak,
  with their layers, dead keys, fingerprint detection and Windows layout ids.
- Spanish, Italian and Portuguese in Flow, Survival, Zen and Arcade: word lists (about 1000
  words each) and 20 quotes per language.

### Changed

- Release notes on the GitHub release and in the update prompt now come from the matching
  `CHANGELOG.md` section (`scripts/release-notes.mjs`).
- CI runs `cargo fmt --check` and `cargo clippy --locked --all-targets -- -D warnings` on the
  desktop shell.

## [0.2.1] - 2026-12-19

### Changed

- Version bump to publish and verify the in-app update from 0.2.0 to 0.2.1.

## [0.2.0] - 2026-12-19

### Added

- Desktop app built with Tauri 2 and React.
- Training mode with lessons generated for the selected keyboard layout, star ratings against
  accuracy and speed goals, adjustable wrong-key behaviour and optional backspace.
- Flow mode: time, word count, quote and code tests in English, French, German and Turkish.
- Arcade mode: Space Defense with difficulties, campaign and endless modes, boss waves and
  power-ups.
- Smart on-screen keyboard with layers, dead keys, finger zones, hand guide and combination
  hints for eight layouts and twelve physical keyboard shapes.
- Interface in English, French and Turkish, following the system language by default.
- Synthesized sound effects with key sounds, volume and mute settings.
- Side rail navigation with five modes and a Progress screen.
- Survival mode: start with six seconds, buy time with every clean word, lose a second per
  mistake; streak, bloom, fisheye and heartbeat grow with speed (on by default; can follow
  the system's reduced-motion preference or be switched off in Settings).
- Zen mode: no clock and no score, the caret waits for the right key, three mechanical key
  sound profiles (soft, thock, clicky).
- Ghost replay: race the amber caret of your best run in Training and Flow; per-keystroke
  timestamps are stored with each session.
- "Where you slowed down" after every run: the slowest and most missed keys, with the AltGr or
  dead-key combination they need.
- Copy desk: drop a .txt, .md or code file on the window, or paste text, to clean it and type
  it in Flow, as a lesson or in Zen; texts can be kept for later.
- Louder, fuller key sounds through a bus compressor; a heartbeat sound; the Survival bonus
  chime climbs with the run.
- Survival speed effects: bloom, a fisheye lens and a heartbeat that quickens with momentum,
  across the whole window; a mistake drops them back at once. The setting can follow the
  system, stay on or stay off. The bonus shrinks over four minutes instead of ninety seconds
  and scales with word length.
- `docs/DECISIONS.md`, `CLAUDE.md` and `scripts/visual-qa.mjs` for contributors and coding
  assistants.
- Local progress history: every lesson, test and round is recorded; the Progress screen shows
  totals, a speed chart, a key heatmap, a lesson map and recent sessions, with JSON export and
  import.
- "Practice weak keys" in Progress: builds a short Training lesson from the slowest and most
  missed keys of the heatmap, using words of the practice language that contain them.
- Command palette (Ctrl+K): jump to any mode, open a lesson, open Settings, the keyboard
  picker or the copy desk, and toggle sound, ghost, hand guide or finger colours; the search
  ignores case and accents.
- In-app updates (desktop): Settings → Updates shows the version, checks the release's
  `latest.json`, downloads the signed installer with a progress bar and installs it; pending
  writes are flushed first and history/settings in the app config folder survive updates.
- Release workflow: signs the NSIS installer for the updater (`*.exe.sig`), writes
  `latest.json` for the updater (`scripts/update-manifest.mjs`) and uploads both to the
  release; action versions moved to Node 24-ready majors.

### Changed

- On the desktop, settings, session history, saved texts and arcade records are kept in JSON
  files in the app config folder instead of the webview's local storage, and survive a
  profile reset. Values stored by earlier versions are migrated on first launch.
- The first-run card starts in English and asks for the interface language first (English,
  Türkçe, Français); the choice switches the whole interface at once and is saved.
- On Windows the keyboard layout follows the system layout and layout switches (Win+Space)
  unless a layout is picked by hand; a switch in Settings re-enables following.
- Pending writes are flushed before the window closes, so a change made just before closing
  reaches the file.
- The desktop app ships with a strict Content Security Policy, and a release workflow builds
  and publishes the Windows installer for tags.
