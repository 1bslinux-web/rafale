# Roadmap

Ideas and planned work, roughly in priority order. Open an issue before starting on one.

## Next

- **Progress history.** Store finished lessons, Flow tests and arcade games in a local file
  through the Tauri file system API, and show totals, best speed, average accuracy and recent
  sessions.
- **Native keyboard detection on Windows.** Read the active keyboard layout from the system
  and follow layout switches (Win+Space) automatically, unless the user picked a layout by
  hand.
- **Release builds.** Signed Windows installer published from CI.
- **Content Security Policy.** Replace the default `csp: null` in `tauri.conf.json` with a
  strict policy and verify it in a release build.

## Later

- Command palette (Ctrl+K) for modes, lessons and settings.
- More layouts (Spanish, Italian, Portuguese, Dvorak, Colemak) and their practice words.
- More interface languages.
- Metronome and optional background music.
- Per-key error statistics and lessons targeting weak keys.
- macOS and Linux builds.
