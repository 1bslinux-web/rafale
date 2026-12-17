<p align="center">
  <img src="apps/desktop/src-tauri/icons/128x128@2x.png" width="112" height="112" alt="Rafale logo">
</p>

<h1 align="center">Rafale</h1>

<p align="center">
  A touch typing tutor for the desktop.<br>
  Learn on your own keyboard layout, test your speed and play under pressure.
</p>

<p align="center"><b>English</b> · <a href="README.fr.md">Français</a></p>

<p align="center">
  <img src="docs/images/training.png" alt="Rafale training mode: a lesson above the on-screen keyboard and hand guide" width="820">
</p>

## Features

- **Training.** Lessons are generated for the keyboard layout you choose: home row, top row,
  bottom row, capital letters, punctuation, numbers, then real words and sentences. Each lesson
  is rated with up to three stars against an accuracy goal and a speed goal.
- **Flow.** Free typing tests by time, word count, quotes or code, in English, French, German
  and Turkish. Live speed and accuracy, a consistency chart and a short summary at the end.
- **Arcade.** Space Defense: type the word on an incoming ship to destroy it before it reaches
  your base. Three difficulties, a campaign with a boss or endless waves, power-ups for
  flawless streaks.
- **Survival.** Start with six seconds; every word typed without a mistake buys time, every
  mistake costs a second. Type fast and clean and the window speeds up around you (streaks,
  bloom, a fisheye lens, a heartbeat); one mistake drops it all back.
- **Zen.** No clock, no score: endless words or your own text, a smooth caret and mechanical
  key sounds (soft, thock or clicky).
- **Race your ghost.** In Training and Flow an amber caret replays your best run, and after
  every run Rafale shows the keys and AltGr or dead-key combinations that slowed you down.
- **Your own text.** Drop a .txt, .md or code file on the window, or paste text: Rafale cleans
  it and lets you type it in Flow, as a lesson or in Zen.
- **Progress.** Every lesson, test and round is kept on your computer: practice time, a speed
  chart, a heatmap of your slow keys, stars per lesson and recent sessions, with export and
  import.
- **A keyboard that matches yours.** The on-screen keyboard shows every layer of the layout
  (Shift, AltGr and dead keys), finger zones and a hand guide. Characters such as `@` or `ê`
  come with a step-by-step key combination hint.
- **Layouts:** English (US), French (France, Canada, Switzerland), German (Germany,
  Switzerland), Turkish Q and Turkish F; ISO or ANSI, laptop, tenkeyless or full-size, Windows
  or Mac key caps.
- **Interface** in English, French and Turkish.
- **Updates.** Settings → Updates checks the project's Releases page for a newer version,
  downloads the signed installer and installs it; your history and settings stay where they
  are.
- **Private by design.** No account, no telemetry. Your settings stay on your computer; the
  only network request is the update check you start in Settings → Updates.

<p align="center">
  <img src="docs/images/flow.png" alt="Flow mode typing test" width="400">
  <img src="docs/images/survival.png" alt="Survival mode at full speed: streaks, bloom and a fisheye lens" width="400">
  <img src="docs/images/arcade.png" alt="Arcade mode: Space Defense" width="400">
</p>

## Download

Installers are on the [Releases page](https://github.com/1bslinux-web/rafale/releases).
Installed copies can update themselves from Settings → Updates once the repository is public.
Windows is the primary platform; macOS and Linux builds are possible with Tauri but not
tested yet.

## Build from source

Requirements:

- [Node.js](https://nodejs.org/) 20 or later and [pnpm](https://pnpm.io/) 10
- [Rust](https://www.rust-lang.org/tools/install) (stable)
- The [Tauri 2 prerequisites](https://tauri.app/start/prerequisites/) for your system
  (on Windows 10 and 11: the Microsoft C++ Build Tools; WebView2 is already installed)

```sh
pnpm install
pnpm dev      # start the desktop app in development mode
pnpm build    # build the installer into apps/desktop/src-tauri/target/release/bundle
```

Other scripts:

| Command | What it does |
| --- | --- |
| `pnpm test` | Run every test suite |
| `pnpm typecheck` | Type-check all packages |
| `pnpm dev:ui` | Serve only the interface in a browser at http://localhost:5173 (quick UI work) |
| `pnpm build:ui` | Build only the interface |
| `pnpm data:generate` | Rebuild the practice data in `data/practice` |

## Project layout

```
apps/desktop      The desktop app: React interface (src) and Tauri shell (src-tauri)
packages/core     Pure TypeScript engines: lessons, curriculum, keyboard model, Flow, Arcade,
                  Survival, history and ghosts, text cleaning
packages/ui       React components, theme, sounds and translations
packages/datagen  Generator for the practice word lists, quotes and code snippets
data              Keyboard layouts and practice data used by the app
docs              Architecture, design, decisions, roadmap and screenshots
scripts           Developer tools (visual QA screenshots)
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the pieces fit together and
[docs/ROADMAP.md](docs/ROADMAP.md) for what comes next.

## Contributing

Bug reports, translations and pull requests are welcome. Please read
[CONTRIBUTING.md](CONTRIBUTING.md) first.

## License

Rafale's source code is released under the [MIT License](LICENSE).
Bundled third-party content keeps its own license: the practice word lists are
CC-BY-SA-4.0, the fonts are under the SIL Open Font License and the hand artwork is MIT.
Details in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
