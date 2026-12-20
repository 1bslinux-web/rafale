<p align="center">
  <img src="docs/images/banner.svg" alt="Rafale" width="100%">
</p>

<p align="center">
  <b>A touch typing tutor for the desktop.</b><br>
  Learn on your own keyboard layout, test your speed and play under pressure.
</p>

<p align="center">
  <a href="https://github.com/1bslinux-web/rafale/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/1bslinux-web/rafale/ci.yml?branch=main&amp;style=flat-square&amp;label=CI" alt="CI status"></a>
  <a href="https://github.com/1bslinux-web/rafale/releases/latest"><img src="https://img.shields.io/github/v/release/1bslinux-web/rafale?style=flat-square&amp;label=release" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/1bslinux-web/rafale?style=flat-square" alt="License: MIT"></a>
  <a href="https://github.com/1bslinux-web/rafale/releases"><img src="https://img.shields.io/github/downloads/1bslinux-web/rafale/total?style=flat-square&amp;label=downloads" alt="Downloads"></a>
</p>

<p align="center">
  <a href="https://github.com/1bslinux-web/rafale/releases/latest"><img src="docs/images/download.svg" alt="Download for Windows" height="46"></a>
</p>

<p align="center"><b>English</b> &nbsp; <a href="README.fr.md">Français</a></p>

<p align="center">
  <img src="docs/images/gameplay.gif" alt="Arcade: type the word on a ship to destroy it before it reaches your base. Survival: clean words buy time and every mistake costs a second." width="100%">
</p>

<br>

<p align="center">
  <img src="docs/images/training.webp" alt="Training mode: a lesson above the on-screen keyboard and hand guide" width="100%">
</p>

<p align="center">
  <b>Training</b> builds lessons for the layout you use, from the home row to real sentences.<br>
  Reach the accuracy and speed goals to earn up to three stars.
</p>

<br>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/flow.webp" alt="Flow mode: a typing test in progress">
      <p><b>Flow</b><br>Typing tests by time, words, quotes or code, in English, French, German, Turkish, Spanish, Italian and Portuguese.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/survival.webp" alt="Survival mode at full speed: streaks, bloom and a fisheye lens">
      <p><b>Survival</b><br>You start with six seconds. Clean words buy time, and every mistake costs a second.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/arcade.webp" alt="Arcade mode: ships carrying words fly towards the base">
      <p><b>Arcade</b><br>Type the word on a ship to destroy it before it reaches your base. There is a boss.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/zen.webp" alt="Zen mode: words on a dark, quiet screen">
      <p><b>Zen</b><br>No clock and no score. Just words, a smooth caret and mechanical key sounds.</p>
    </td>
  </tr>
</table>

## Made to get you faster

- **Race your ghost.** An amber caret replays your best run while you type.
- **Find your slow keys.** A heatmap shows what holds you back and builds a lesson from it.
- **Type your own text.** Drop a `.txt`, `.md` or code file on the window, or paste anything.
- **See your real keyboard.** Shift, AltGr and dead keys included, with a hint for characters such as `@` or `ê`.
- **Keep it to yourself.** No account and no telemetry. The only network request is the update check you start yourself.

<p align="center">
  <img src="docs/images/progress.webp" alt="Progress screen with sample data: speed chart, key heatmap, lessons and recent sessions" width="100%">
</p>

## Layouts and languages

- **Keyboard layouts:** English (US, Dvorak, Colemak), French (France, Canada, Switzerland), German (Germany, Switzerland), Turkish Q and F, Spanish, Italian and Portuguese
- **Keyboard shapes:** ISO or ANSI, laptop, tenkeyless or full-size, with Windows or Mac key caps
- **Interface:** English, French, Turkish

## Install

Get the installer from the [latest release](https://github.com/1bslinux-web/rafale/releases/latest).
Windows is the primary platform; macOS and Linux builds are possible with Tauri but not tested yet.
The installer is not code-signed yet, so Windows SmartScreen may warn on the first manual run:
click **More info → Run anyway**. In-app updates, once Rafale is installed, do not show this prompt.

<details>
<summary><b>Build from source</b></summary>

<br>

You need [Node.js](https://nodejs.org/) 20 or later, [pnpm](https://pnpm.io/) 10,
[Rust](https://www.rust-lang.org/tools/install) (stable) and the
[Tauri 2 prerequisites](https://tauri.app/start/prerequisites/) for your system
(on Windows 10 and 11: the Microsoft C++ Build Tools; WebView2 is already installed).

```sh
pnpm install
pnpm dev      # start the desktop app in development mode
pnpm build    # build the installer into apps/desktop/src-tauri/target/release/bundle
```

| Command | What it does |
| --- | --- |
| `pnpm test` | Run every test suite |
| `pnpm typecheck` | Type-check all packages |
| `pnpm dev:ui` | Serve only the interface in a browser at http://localhost:5173 |
| `pnpm build:ui` | Build only the interface |
| `pnpm data:generate` | Rebuild the practice data in `data/practice` |

</details>

<details>
<summary><b>Project layout</b></summary>

<br>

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

[Architecture](docs/ARCHITECTURE.md) explains how the pieces fit together, and the
[roadmap](docs/ROADMAP.md) lists what comes next.

</details>

## Contributing

Bug reports, translations and pull requests are welcome. Please read
[CONTRIBUTING.md](CONTRIBUTING.md) first.

## License

Rafale's source code is released under the [MIT License](LICENSE). Bundled third-party content
keeps its own license: the practice word lists are CC-BY-SA-4.0, the fonts are under the SIL Open
Font License and the hand artwork is MIT. Details in
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
