<p align="center">
  <img src="docs/images/banner.svg" alt="Rafale" width="100%">
</p>

<p align="center">
  <b>Learn to type fast, on the keyboard you actually have.</b><br>
  Free and open source, for Windows 10 and 11.
</p>

<p align="center">
  <a href="https://github.com/nazreb/rafale/releases/latest"><img src="docs/images/download.svg" alt="Download for Windows" height="46"></a>
</p>

<p align="center"><b>English</b> &nbsp; <a href="README.fr.md">Français</a></p>

<br>

<p align="center">
  <img src="docs/images/arcade.webp" alt="Arcade: words are typed to shoot down ships, then an upgrade is picked by typing its word" width="100%">
</p>

<p align="center">
  <b>Arcade.</b> Every ship carries a word. Type it before it lands, build a combo, pick an upgrade after each wave.
</p>

<br>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/training.webp" alt="Training: a lesson above the on-screen keyboard and hand guide">
      <p><b>Training.</b> Lessons built for your layout, from the home row to full sentences.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/flow.webp" alt="Flow: a typing test in progress">
      <p><b>Flow.</b> Tests by time, words, quotes or code, in seven languages.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/survival.webp" alt="Survival at full speed: streaks and glow around the words">
      <p><b>Survival.</b> Six seconds on the clock. Clean words buy time, mistakes cost it.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/zen.webp" alt="Zen: words on a dark, quiet screen">
      <p><b>Zen.</b> No clock and no score. Just words and the sound of the keys.</p>
    </td>
  </tr>
</table>

- **Race your ghost.** An amber caret replays your best run while you type.
- **Fix your slow keys.** Rafale finds them and builds a lesson from them.
- **Type your own text.** Paste it, or drop a file on the window.
- **Stay private.** No account, no telemetry. It goes online only when you check for updates.

<p align="center">
  <img src="docs/images/progress.webp" alt="Progress with sample data: speed chart, key heatmap, lessons and recent sessions" width="100%">
</p>

## Install

Download the installer from the [latest release](https://github.com/nazreb/rafale/releases/latest). It is not code-signed yet, so Windows
SmartScreen may warn you the first time: choose **More info**, then **Run anyway**.

Rafale knows 14 layouts: English (US, UK, Dvorak, Colemak), French (France, Canada, Switzerland),
German (Germany, Switzerland), Turkish Q and F, Spanish, Italian and Portuguese, on ISO or ANSI
keyboards of any size. The interface speaks English, French and Turkish.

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

Bug reports, translations and pull requests are welcome: start with [CONTRIBUTING.md](CONTRIBUTING.md).

[MIT License](LICENSE). Word lists, fonts and the hand artwork keep their own licenses, listed in
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
