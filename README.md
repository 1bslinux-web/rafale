<p align="center">
  <img src="docs/images/banner.svg" alt="Rafale — a touch typing trainer for Windows" width="100%">
</p>

<p align="center">
  <a href="https://github.com/1bslinux-web/rafale/actions/workflows/ci.yml"><img src="https://github.com/1bslinux-web/rafale/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/1bslinux-web/rafale/releases/latest"><img src="https://img.shields.io/github/v/release/1bslinux-web/rafale?color=f5a524&label=release" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/license-MIT-5b7cfa" alt="MIT license">
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-1f2433" alt="Windows 10 and 11">
</p>

<p align="center"><b>English</b> · <a href="README.fr.md">Français</a></p>

Rafale teaches touch typing on **your** keyboard layout, then puts a clock on it, a
countdown on it and a few incoming spaceships on it. A desktop app for Windows built with
Tauri and React; everything runs offline.

<p align="center">
  <img src="docs/images/training.png" alt="Training mode: a lesson above the on-screen keyboard and hand guide" width="860">
</p>

## What's inside

- **Training** — lessons generated for your layout: home row, top row, bottom row,
  capitals, punctuation, numbers, then real words and sentences; up to three stars each.
- **Flow** — timed or word-count tests, quotes and code in English, French, German and
  Turkish; live speed, accuracy and a consistency chart.
- **Survival** — six seconds on the clock. Clean words buy time; the room streaks, blooms and
  bends around you. One mistake resets it.
- **Zen** — no clock, no score: endless words or your own text, a smooth caret and mechanical
  key sounds.
- **Arcade** — Space Defense: type the word on an incoming ship before it reaches your base.
- **Progress & palette** — slow-key heatmap, speed chart, ghosts of your best runs, a
  one-click weak-keys drill, and `Ctrl+K` to jump anywhere.

**Your keyboard, on screen.** Every layer of your layout (Shift, AltGr, dead keys), finger
zones, a hand guide and step-by-step key combination hints. Eight layouts — US, French FR/CA/CH,
German DE/CH, Turkish Q/F — ISO or ANSI, laptop to full-size, Windows or Mac caps. Interface in
English, French and Turkish. Drop a `.txt`, `.md` or code file on the window to practise it in
Flow, as a lesson or in Zen.

<p align="center">
  <img src="docs/images/flow.png" alt="Flow test" width="270">
  <img src="docs/images/survival.png" alt="Survival at full speed" width="270">
  <img src="docs/images/arcade.png" alt="Arcade: Space Defense" width="270">
</p>

## Download

**[Latest release →](https://github.com/1bslinux-web/rafale/releases/latest)** — Windows 10/11
installer. After that Rafale updates itself: **Settings → Updates**. Your history and settings
stay in `%APPDATA%\app.rafale.desktop` and survive every update.

Windows is the tested platform. macOS and Linux builds are possible with Tauri but untested.

## Hacking

Node 20+, pnpm 10, Rust stable and the [Tauri 2 prerequisites](https://tauri.app/start/prerequisites/).

```sh
pnpm install
pnpm dev       # desktop app, development mode
pnpm test      # unit tests: core engines, interface, data generator
pnpm build     # NSIS installer and updater signature
```

More: [Architecture](docs/ARCHITECTURE.md) · [Decisions](docs/DECISIONS.md) ·
[Roadmap](docs/ROADMAP.md) · [Status](docs/STATUS.md) · [Contributing](CONTRIBUTING.md)

<sub>No account, no telemetry. The only network request is the update check you start in
Settings. MIT licensed; bundled fonts, word lists and hand artwork keep their own terms — see
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).</sub>
