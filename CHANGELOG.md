# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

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
  mistake; streaks, edge blur and colour shifts grow with speed (optional, off with reduced
  motion).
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
