# Roadmap

Ideas and planned work, roughly in priority order. Open an issue before starting on one.

## Next

- **History in a file.** Sessions live in the webview's local storage today; move them to a
  file in the app data folder through the Tauri file system API so they survive a profile reset.
- **Lessons from weak keys.** Build a short lesson from the slowest and most missed keys of the
  Progress heatmap.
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
- macOS and Linux builds.
