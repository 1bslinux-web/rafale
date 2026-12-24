# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.6.0] - 2026-12-24

### Added

- **Arcade upgrades.** After each wave, pick one of three upgrades by typing its word: more
  shields, a faster EMP, shots that chain to the next word, a combo that survives a slip, and more.
- **Close calls.** A ship shot down just above the base pays extra.
- Backspace lets go of the current target in Arcade.

### Changed

- **Arcade fills the window.** Score, combo, shields and EMP float over the sky, and the menu has
  a game playing behind it.
- **Arcade keeps your pace.** New ships wait while the screen is full, and come sooner when it is
  nearly empty or your combo is high.
- The on-screen keyboard is larger, with the hands above the arrow keys.
- Sliders, switches, the welcome card, the lesson map and the result charts have a calmer look.

### Fixed

- **Practice words follow the keyboard language.** Switching to a keyboard of another language no
  longer leaves the words in the old one.
- **Flow consistency** no longer drops because the last second of a test was cut short.
- The keyboard in Training stays in place when a capital letter comes up.

## [0.5.1] - 2026-12-23

### Fixed

- **Arcade victories are recorded.** Finishing the campaign by typing the last word now saves
  the session and the record, and shows the record line on the victory screen.
- **Arcade in the Daylight theme:** the arena stays dark, so words and selected options are
  readable again.
- **Data files are never silently replaced.** A settings, history, saved-texts or Arcade file
  that is too large, damaged or from another version is kept in the app folder under another
  name, and a message says so. A file that is only locked is left alone; its changes are not
  saved until you restart Rafale.
- **History import** rejects a file without any session before asking to replace your history.
- **Records from v0.4 are back.** Time and words tests, and your own texts that are still
  saved, are matched to the keyboard layout they were typed on, with their ghosts. Quote and
  code records from v0.4 cannot be matched: that version did not store which text was typed.
- **Result screens wait until you stop typing** (0.6 seconds) before Space, Enter, Esc or R act.
  Clicks work at once.
- **Restart stays visible in Flow** in narrow windows, as an icon.
- **The welcome card** no longer comes back after you finish it with Start.
- **One missing or extra letter in Flow** no longer spoils the rest of the test: Space moves on
  to the next word, and extra letters wait at the space. Code still keeps every position.
- The language box in Arcade shows a single arrow.

### Changed

- The app looks for updates at the project's new address (`github.com/nazreb/rafale`).

## [0.5.0] - 2026-12-23

### Added

- **UK English (`en-GB`) keyboard layout** (14 layouts total, Windows KLID `00000809`),
  with `en-US`/`en-GB` fingerprint separation and locale guessing (`en-GB` vs `en-US`).
- **Curated themes & font scaling:** added **Daylight** and **High contrast** themes
  alongside **Ultraviolet** (all verified to meet WCAG AA ≥4.5:1 contrast), a live theme
  switcher command (`Ctrl+K`), reactive canvas palettes, and adjustable text size
  (`0.9×`, `1×`, `1.15×`, `1.3×`).
- **Accents curriculum course:** automatically teaches number-row letters (`fr-FR` `é è ç à`,
  `de-DE` `ß`, `it-IT` `ì`), non-case-pair Shift letters, and frequent dead-key letters.
- **Bigram analysis & drills:** tracks per-pair timing and misses across sessions
  (`bigramStats`), surfaces slow pairs in Progress, and generates targeted weak-bigram drills.
- **Real key-release audio & metronome:** profile-matched `keyup` sounds replace the fixed
  synthetic release delay, plus an optional WPM pacing metronome (`beat`).
- **Daily practice goal:** configurable target (Off, 5–30 min) with a live progress bar in
  Progress.
- **Multi-part Copy Desk:** raised limit to 24,000 characters with automatic splitting along
  paragraph/line/sentence/space boundaries and part navigation.
- **Expanded Code mode:** 26 snippets across JavaScript, TypeScript, Python, Rust, Go, SQL,
  HTML/CSS, and Shell with a language filter in Flow (synced in `data/practice/raw/code.json`).
- **Caps Lock warning badge:** live indicator across all five modes.
- **Accessibility:** keyboard-only skip link, arrow-key navigation in `Segmented`, `aria-pressed`
  and live detection announcements in `KeyboardPicker`, and grouped heatmap / scrollable
  recent-sessions table in Progress.

### Changed

- **Performance & fluidity:** direct ref-based `translate3d` caret/ghost positioning in
  `TypingArea` and `WordStream` (eliminating double renders), `WordStream` windowing,
  GPU-composited progress bars and caret trails, `React.memo` on keyboard/bars/config,
  DOM-direct `trackPressed` keycap highlighting (removing `usePressedKeys`), `Arcade`
  offscreen nebula cache + halo glows + `measureText` cache + idle loop stop, `Survival`
  `frameState()` + compositor pulse layer, shared reference-counted `AudioContext`,
  pause-on-blur IPC polling, and lazy per-language practice data chunks (shrinking initial
  JS entry bundle from ~280.8 kB to ~187.6 kB).
- **Consistency:** `speedUnit` (`wpm`/`cpm`) and `focusMode` now apply consistently across
  all modes; Arcade, Survival, and Zen keep independent language and word-set preferences;
  Progress Export/Import/Clear includes `arcadeBest`; ghosts use LRU eviction and 64-bit
  dual FNV-1a `textId`; Recent sessions gained period/mode filtering and pagination.
- **1024×640 polish:** compact layout rules under `max-height: 680px`, flexible keyboard
  height, safe-centered Arcade menu, and themed thin scrollbars.

### Fixed

- ISO Home-row `Backslash`, `ShiftRight` (`2.75u`), and full-size Numpad geometry; Mac
  `Option` hint label.
- `altGr` swallowing `Alt+*`/`Ctrl+Alt+*`, `Tab` release, IME composition handling,
  surrogate-pair safety, focus-loss capture listener hijacking `Ctrl+K`/controls, and nested
  `Dialog` Escape stack.
- Turkish Unicode case folding (`İ`→`i`, `I`→`ı`), double-dead-key composition, untypeable
  dead-key resolution fallback, and `datagen` explicit locale/blank-field validation.
- Survival/Zen/Arcade/Flow pause, stats, power-up, wave, and CSS scoping bugs; async
  `spawn_blocking` Rust file storage with unique temp file, `sync_all()`, and Windows rename
  retry; toast stack with dismiss button and 32 MB import guard.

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
