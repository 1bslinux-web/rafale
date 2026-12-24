# Decisions

Why Rafale is the way it is. Each entry states the decision, the reason and what it means for
changes. Add an entry when a choice would not be obvious from the code; change an entry only
when the decision itself changes.

## Product

**D1. A desktop program, not a website.** Rafale ships as a Tauri 2 app for Windows first.
The interface also runs in a browser (`pnpm dev:ui`) for quick UI work and visual QA, but
nothing may depend on being served from the web: no automatic network calls, no accounts,
no remote assets. Fonts and data are bundled. The one request the app makes is the update
check and download the user starts in Settings (D24).

**D2. Private by design.** No telemetry. Settings, history, ghosts and saved
texts stay on the computer: files in the app config folder on the desktop (D20), localStorage
in the browser build. Nothing is sent anywhere except the update check the user starts (D24).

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

**D24. Signed in-app updates via GitHub releases (2026-12-17).** The desktop shell loads
`tauri-plugin-updater`, plus `tauri-plugin-process` for the restart command. `tauri.conf.json`
sets `bundle.createUpdaterArtifacts: true`, the minisign **public** key in
`plugins.updater.pubkey` and the endpoint
`https://github.com/1bslinux-web/rafale/releases/latest/download/latest.json`
(`windows.installMode: "passive"`). Release builds sign the NSIS installer when
`TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` are present; the workflow
turns `*.exe.sig` into `latest.json` with `scripts/update-manifest.mjs` and uploads the
installer, its signature and the manifest to the release. The private key lives outside the
repository (`~/.tauri/rafale-updater.key`, password next to it) and in GitHub repository
secrets; if it is lost, installed apps cannot accept another update until users reinstall
manually with a new key. Settings → Updates shows the running version (from `app_version`),
checks the endpoint, downloads and installs with progress, and offers a restart where the
installer does not restart the app. Pending storage writes are flushed (`flushAppStorage`)
before the installer runs; app data lives in the app config folder, which an install or
update never touches, so history and settings survive updates. The updater fetches the
manifest without credentials, so the repository and its releases must be public for outside
users; `v0.1.0` shipped before the updater and needs one manual reinstall.

**D25. Public repository, anonymous authorship, minimal landing page (2026-12-17).**
The GitHub repository becomes public so installed copies can fetch `latest.json` and the
installer without credentials (D24). To keep the maintainer anonymous, every commit is
authored and committed as `1bslinux-web <1bslinux-web@users.noreply.github.com>` (history is
rewritten once before the switch; local git config uses the same noreply address) and no
document may contain a personal Windows user name or private path — docs use `~` /
`%APPDATA%` instead. The repository page is kept minimal: an SVG banner, four badges, one
short paragraph, one screenshot, tight bullets, one download call to action, three build
commands; the French README mirrors the same structure.

**D26. Published the anonymous history and cut the first signed releases (2026-12-19).** The
rewritten anonymized history (D25) was force-pushed to the public `main`. The remote held a
newer README redesign (webp screenshots, download badges, social preview) that was not in the
rewritten history; it was re-committed on top of the anonymous history as `c7f99c6` instead of
being dropped or merged, so the landing page kept its newer look without bringing back the
old author address. `v0.1.0` was moved to the rewritten commit `4f29297` (identical tree to
the old `c7424e2`), the stale `feat/progress-and-new-modes` branch was deleted remotely and
locally, and the `v0.1.0` Release run triggered by moving the tag was cancelled before it
touched the release assets. The public repository keeps one branch (`main`) and tags
`v0.1.0`, `v0.2.0`, `v0.2.1`.

Releases are cut by bumping the version in the eight manifests (five `package.json` files,
`Cargo.toml`, the `rafale` entry in `Cargo.lock`, `tauri.conf.json`), committing, creating an
annotated `vX.Y.Z` tag and pushing `main` plus the tag; the Release workflow tests, builds,
signs the NSIS installer and publishes the `.exe`, `.exe.sig` and `latest.json`. Moving or
force-pushing a release tag re-triggers that workflow, so release tags are never moved again.
The `v0.2.0 → v0.2.1` update was verified end to end in the installed app on Windows with
settings and history unchanged (STATUS.md).

**D27. Release notes come from CHANGELOG.md and CI lints the Rust shell (2026-12-19).**
`scripts/release-notes.mjs --tag vX.Y.Z` extracts the `## [X.Y.Z]` section of
`CHANGELOG.md` (it fails when the section is missing or empty). The Release workflow writes
it to `release-notes.md`, passes it to `gh release create` (or `gh release edit` when the
release already exists) and to `scripts/update-manifest.mjs --notes-file`, so the GitHub
release and the in-app update prompt show the same text. `--notes "…"` still works and the
two flags are mutually exclusive; without either the default stays `Rafale <tag>`. The
Windows desktop CI job installs the `rustfmt` and `clippy` components and runs
`cargo fmt --check` and `cargo clippy --locked --all-targets -- -D warnings`, matching the
local checks. The unused `desktop_info` and `config_dir` commands were removed from the Rust
shell.

**D28. Five more layouts and three practice languages (2026-12-19).** The catalogue gains
Spanish (Spain, `es-ES`, KBDSP / KLID `0000040A`), Italian (`it-IT`, KBDIT / `00000410`),
Portuguese (`pt-PT`, KBDPO / `00000816`), US Dvorak (`en-DV`, KBDDV / `00010409`) and
US Colemak (`en-CO`, KBDCMK / `00060409`). All five were generated from the
kbdlayout.info XML exports with the same rules as the first eight layouts: the 51 printable
keys in scan-code order, Enter and Tab as `\n` / `\t`, the four layers from the `With`
attributes, dead-key tables merged by accent, and the 13-code fingerprint. Running the
converter on the eight existing XML exports reproduces their entries exactly (keys, dead
keys and fingerprints), which validates the new ones. `KBDCMK` is the Windows 11 Colemak
driver and carries a rich AltGr / Shift+AltGr layer with 14 dead-key accents; `it-IT` has
no dead keys. Layout ids stay `<language>-<variant>`; Dvorak and Colemak use the `en`
language, so curriculum and Flow draw on the English word list.

Flow, Survival, Zen and Arcade gain Spanish, Italian and Portuguese: word lists are the
first 1000 words of FrequencyWords `content/2018/{es,it,pt}/{lang}_50k.txt` (CC-BY-SA-4.0,
retrieved 2026-12-19, filtered by `parseWordList`, plus per-language filler and offensive
exclusions in the datagen), and each language has 20 quotes written for this release whose
characters all resolve on that language's layout. `settings.ts` guesses `es-ES`, `it-IT`
and `pt-PT` from a matching system language.

**D29. One public release and no Claude stub (2026-12-19).** The earlier releases `v0.1.0`,
`v0.2.0` and `v0.2.1` were turned into drafts and their remote tags deleted (the local
annotated tags are kept), so the public Releases and Tags pages list only `v0.3.0` — the
first release a visitor sees. The drafts stay visible to maintainers with their assets and
can be republished (`gh release edit <tag> --draft=false` and re-pushing the local tag) or
deleted for good. `CLAUDE.md` is only a 10-line pointer for Claude Code, which is not in
use; `AGENTS.md` remains the single working-rules file, loaded automatically by Hermes and
other coding agents. `CHANGELOG.md` and the dated history in this file and `STATUS.md` keep
the record of the earlier versions.

**D30. Agent instruction files removed; repo page polish (2026-12-19).** The owner deleted
`CLAUDE.md` (`d3db874`) and `AGENTS.md` (`a051fc0`) from `main`; the repository no longer
carries coding-assistant instruction files, so `CONTRIBUTING.md` and `docs/ARCHITECTURE.md`
are the source for how to work in the codebase (the D19 and D29 sentences about those two
files are superseded; the rest of D29 stands). The README now opens with CI, release,
license and download badges and a 5-second gameplay GIF (`docs/images/gameplay.gif`: Arcade
then Survival, 800×556, 60 frames at 12 fps) generated from the dev server with a CDP
screencast; the gameplay was driven through the real interface (Arcade hard campaign,
Survival with effects on). `.github/ISSUE_TEMPLATE/` has bug report and feature request
forms, and three `good first issue` tasks are open: Spanish interface translation, the
`en-GB` keyboard layout, and 20 more practice quotes. Repository topics gain `typing-game`,
`keyboard`, `rust` and `open-source`. GitHub has no API for the social preview image, so
uploading `docs/images/social-preview.png` (1280×640) stays a manual Settings step.

**D31. Keyboard input, content typeability and data safety (2026-12-21).** The Windows
command now reads the full KLID with `GetKeyboardLayoutNameW` (Tauri runs synchronous
commands on the main thread), so variant layouts are no longer collapsed to their language
id. A literal dead key resolves to `[dead key, Space]` only when the layout's space
combination yields that character; `DeadKeyMachine` handles Space while a dead key is
pending, and `resolveCharacter` returns `null` for dead keys without a literal Space
combination (`fr-CH` `¨`, `fr-CA` `¸`). Practice data must be typeable on every layout of
its language: the generator drops untypeable words (`UNTYPEABLE_WORDS`) and code snippets
are filtered by the active layout with `typeableCodeSnippets`. A corrupt history is backed
up to `history-corrupt.json` (`HISTORY_BACKUP_KEY`) before it is replaced, and importing a
history asks for confirmation. Storage errors flow through `reportStorageError` to a toast
in the shell. Dropped files are decoded as UTF-8, UTF-16 with a BOM, or Windows-1252.

**D32. v0.4.0 published (2026-12-21).** The audit fixes of D31 shipped as `v0.4.0`: `main`
at `dc272a4` (CI run `50885318462`), annotated tag `v0.4.0`, Release run `50886046609`
succeeded and published `Rafale_0.4.0_x64-setup.exe` (3,440,148 bytes, sha256
`72fd0336…746755`), its `.sig` (436 bytes) and `latest.json` (1,709 bytes, version 0.4.0,
notes equal the `CHANGELOG.md` `[0.4.0]` section). The in-app update from the installed
0.3.0 to 0.4.0 was verified end to end on this PC (Settings → Updates, passive installer,
restart; registry and exe report 0.4.0; settings, history and arcade-best hashes unchanged).
Public releases are now `v0.4.0` (latest) and `v0.3.0`; `v0.1.0`–`v0.2.1` remain drafts.

**D33. Multi-theme expansion, performance pipeline, new drills and `en-GB` (2026-12-23).**
The theme set grows from Ultraviolet alone to three curated themes — Ultraviolet, Daylight
(light) and High contrast (AAA dark with non-color error underlines and thicker focus rings)
— with every theme checked for WCAG AA (≥4.5:1) contrast in `theme.test.ts` and live canvas
refresh via `MutationObserver`. Practice data loads lazily per language (`main.tsx` preloads
only the active keyboard language's 1k list for synchronous Training start) and the keyboard
catalogue is split into its own chunk. Typing carets/ghosts and `trackPressed` keycaps update
DOM nodes directly without extra React renders. New capabilities stay pure and dependency-free:
bigram tracking (`bigramStats`, `MAX_BIGRAM_STATS = 120`), real `keyup` release sounds, WPM
metronome, daily goal tracking, 24,000-char multi-part Copy Desk, 26 language-tagged code
snippets (synced with `data/practice/raw/code.json`), Caps Lock badge, and the 14th layout:
UK English (`en-GB`, KLID `00000809`), differentiated from `en-US` via the `Backslash`
fingerprint key.

**D34. Data safety, v0.4 records and realigning Flow (v0.5.1, 2026-12-23).** A stored file is
never replaced because Rafale cannot use it. One that can never be read (over 32 MB, not UTF-8,
not a document of this version) is renamed to `<name>.unreadable-<unix ms>.json`; one that is
only unavailable (locked by another program), or that cannot be renamed, is not written for the
rest of the run. Both raise a toast. The history document stays at version 1 although v0.5 track
ids differ from v0.4 ones, an exception to D18: v0.5.0 replaces a history whose version it does
not know, so a higher number would cost anyone who goes back their whole history. Instead
`migrateTracks` recognises old ids by their shape on every load and import, and does nothing
when there are none. Quote and code records of v0.4 stay unmatched because they never named the
text. In Flow, prose realigns on Space: skipped letters count as misses, extra letters wait at
the space, and a forgotten space waits too. Code texts keep every position, since spaces matter
there. Result shortcuts answer after 600 ms without a key, because a test can end mid-word.

**D35. Arcade upgrades, pacing and a simpler repo page (2026-12-24, unreleased).** Arcade gave no
reason to play another wave, so each cleared wave offers three upgrades (`arcade/upgrades.ts`),
chosen by typing a word: the choice uses the same skill as the game. Arrows with Enter and clicks
work too. The spawn clock follows the typist: it stops at `maxOnScreen` targets (4, 6 or 9 by
difficulty) and jumps ahead when fewer targets are left than the combo asks for (one at ×1, two
from ×2, three from ×4), because fast typists faced an empty sky. The arena fills the window with
its readouts on top. The README drops the badge row and the GIF of D30 for one animated WebP of
Arcade (`docs/images/arcade.webp`, recorded with the `reel` scene of `scripts/visual-qa.mjs`) and
one short line per mode.
