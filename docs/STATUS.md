# Status — 2026-12-23

## Summary

Rafale is a Tauri 2 + React 19 desktop touch typing tutor in a pnpm monorepo (about 21k
lines of TypeScript/TSX/CSS). Five modes (Training, Flow, Survival, Zen, Arcade) plus Progress
and the copy desk work against pure TypeScript engines in `packages/core`. On the desktop,
settings, history, saved texts and arcade bests live as JSON files in the app config folder
(DECISIONS D20), writes are flushed before the window closes, and the keyboard layout follows
the Windows layout (Win+Space) unless picked by hand (D22). The first-run card opens in
English and asks for the interface language (D21). A strict CSP protects the release build
(D23). Progress offers a "Practice weak keys" lesson, and a Ctrl+K command palette reaches
every mode, every lesson and the main settings actions. The keyboard catalogue holds fourteen layouts — the previous thirteen plus UK English
(`en-GB`, KLID `00000809`, D33) — and the practice data covers seven languages with 26
language-tagged code snippets synced between `data/practice/raw/code.json` and
`data/practice/code/snippets.json`. Version 0.5.0 added curated **Ultraviolet**, **Daylight** and **High contrast**
themes with font scaling, direct DOM caret/keycap updates, lazy per-language practice data
chunks, GPU-optimized Arcade/Survival rendering, shared Web Audio context, bigram analysis
and drills, real `keyup` sounds, metronome, daily practice goal, multi-part Copy Desk,
Caps Lock warning badge, and accessibility/1024×640 polish (D33).

**0.5.1 is prepared on the local branch `fix/v0.5.1` and not published.** It fixes nine bugs
found by using 0.5.0 by hand (D34, `CHANGELOG.md`): unrecorded Arcade victories, an unreadable
Arcade in Daylight, three ways to lose the history, result screens closed by typing on, Restart
hidden in narrow windows, v0.4 Flow records not found, the welcome card returning, one slip
spoiling a Flow test, and a repeated arrow in the Arcade language box.

The repository `github.com/nazreb/rafale` (until 2026-12-23 `1bslinux-web/rafale`; GitHub
redirects the old address) is **public**. The anonymous history (D25) was
published on 2026-12-19: `main` was force-pushed over the old history, `v0.1.0` was moved to
the rewritten commit and the stale `feat/progress-and-new-modes` branch was deleted. The
remote's redesigned README and screenshots were re-committed on top of the anonymous history,
so the landing page is the newer one. Every commit and tag on the remote is authored and
tagged as `1bslinux-web@users.noreply.github.com`; `main` is the only branch.

Signed releases **v0.2.0**, **v0.2.1** and **v0.3.0** were published on 2026-12-19 and
**v0.4.0** on 2026-12-21 by the Release workflow: the NSIS installer, its `.exe.sig`
signature and `latest.json`. The in-app update from 0.2.0 to 0.2.1, from 0.2.1 to 0.3.0 and
from 0.3.0 to 0.4.0 was verified end to end in the installed app on this PC (D26, D32); for
0.3.0 and 0.4.0 the release notes travelled from the `CHANGELOG.md` section into both the
GitHub release and the update manifest (D27). **v0.5.0** (latest, published
2026-12-23), **v0.4.0** and **v0.3.0** are public;
`v0.1.0`, `v0.2.0` and `v0.2.1` are drafts and their remote tags were deleted (local tags
kept) (D29). The README carries CI, release, license and download badges plus a 5-second gameplay
GIF (`docs/images/gameplay.gif`), `.github/ISSUE_TEMPLATE/` holds bug and feature forms,
and issues #1–#3 are open `good first issue` tasks for translations, keyboard layouts and
quotes; the owner removed `CLAUDE.md` and `AGENTS.md`, so `CONTRIBUTING.md` and
`docs/ARCHITECTURE.md` are the working references (D30). CI also runs `cargo fmt --check`
and `cargo clippy --locked --all-targets -- -D warnings` on the
Windows desktop job. Manifests are at **0.5.1** (not tagged).

The 2026-12-21 audit fixes shipped in **v0.4.0** (`dc272a4`): the Windows layout command
returns the full KLID with `GetKeyboardLayoutNameW` (D31), a literal dead key resolves to the
dead key plus Space and the space bar flows through the dead-key machine, practice words and
quotes are typeable on every layout of their language (the generator drops 20 untypeable
words and three quotes were rewritten) and code snippets are filtered by the active layout,
a corrupt history is backed up to `history-corrupt.json` before a new save, imports ask for
confirmation, storage failures raise a toast, the Training mode has an error boundary, and
dropped files are decoded as UTF-8, UTF-16 or Windows-1252.

## Verified commands

| Command | Result |
| --- | --- |
| `pnpm test` (0.5.1, 2026-12-23) | passed — 54 test files, 439 tests (core 12 / 138, ui 41 / 297, datagen 1 / 4) |
| `pnpm typecheck`, `pnpm build:ui` (0.5.1, 2026-12-23) | passed — all 4 workspace packages; `index-*.js` 192.13 kB / gzip 63.86 kB |
| `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo check --locked`, `cargo test --locked` (0.5.1, 2026-12-23) | passed — 15 tests, 0 warnings |
| `pnpm data:generate` (2026-12-23) | wrote 7 languages, 6863 words, 140 quotes, 26 code snippets (with `language` metadata) |
| `pnpm test` (2026-12-23) | passed — 47 test files, 390 tests (core 11 / 130, ui 35 / 256, datagen 1 / 4) |
| `pnpm typecheck` (2026-12-23) | passed — all 4 workspace packages |
| `pnpm build:ui` (2026-12-23) | passed — Vite built `apps/desktop/dist` in 1.97s (`index-*.js` 187.65 kB / gzip 61.94 kB, `keyboard-data-*.js` 43.63 kB, `core-engine-*.js` 54.32 kB, lazy per-language chunks) |
| `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo test --locked` in `apps/desktop/src-tauri` (2026-12-23) | passed — 11 tests, 0 warnings |
| Visual QA via `http://localhost:5173` (2026-12-23) | Training, Settings (Ultraviolet/Daylight/High contrast), Flow → Code (`Code language` filter with 9 options) and Progress checked cleanly with 0 console errors; note: webview pane clamped at ~875×866 px and noted possible double `<select>` indicator in Chromium |
| `pnpm test` (2026-12-21) | passed — 47 test files, 370 tests (core 11 / 119, ui 35 / 248, datagen 1 / 3) |
| `pnpm typecheck` (2026-12-21) | passed — all 4 workspace packages |
| `pnpm build:ui` (2026-12-21) | passed — Vite built `apps/desktop/dist` |
| `pnpm data:generate` (2026-12-21) | wrote 7 languages, 6863 words, 140 quotes, 12 code snippets; a second run left `data/practice` unchanged (`git diff --exit-code` empty); `fr` 1k 980 words, `de` 1k 968, `de` 200 200 |
| `cargo test --locked` in `apps/desktop/src-tauri` (2026-12-21) | passed — 9 tests (6 existing + `klid_from_utf16` parsing + `history-corrupt` store) |
| `cargo fmt --check` and `cargo clippy --locked --all-targets -- -D warnings` in `apps/desktop/src-tauri` (2026-12-21) | passed |
| CI on `main` for 0.4.0 — run `50885318462` (2026-12-21) | success (`dc272a4`) |
| Release `v0.4.0` — run `50886046609` (2026-12-21) | success (started 19:57:12Z, completed 20:02:52Z) — `Rafale_0.4.0_x64-setup.exe` (3,440,148 bytes, MZ header, sha256 `72fd0336…746755`), `.sig` (436 bytes), `latest.json` (1,709 bytes); manifest `version: 0.4.0`, pub_date `2026-12-21T20:02:17.387Z`, signature equals the `.sig` asset, notes equal the `CHANGELOG.md` `[0.4.0]` section (989 chars) and the GitHub release body; latest release is `Rafale v0.4.0`; anonymous `latest.json` and installer return HTTP 200 and the downloaded manifest is identical to the release asset |
| End-to-end in-app update 0.3.0 → 0.4.0 (2026-12-21) | Settings → Updates in 0.3.0 showed "Güncelleme var: v0.4.0"; "İndir ve kur" ran the passive installer and the app restarted as 0.4.0 (new PID 33836, registry `DisplayVersion` 0.4.0, `rafale.exe` ProductVersion 0.4.0, Settings showed "Sürüm 0.4.0"); `settings.json`, `history.json` and `arcade-best.json` SHA-256 hashes are identical before install, after the restart and after closing the app (`ecba3d8f…`, `b513d4f4…`, `4bdc7027…`); the app was closed afterwards |
| `pnpm test` (2026-12-19) | passed — 43 test files, 342 tests (core 11 files / 118 tests, ui 31 / 221, datagen 1 / 3) |
| `pnpm typecheck` (2026-12-19) | passed — all 4 workspace packages |
| `pnpm build:ui` (2026-12-19) | passed — Vite built `apps/desktop/dist` |
| `pnpm data:generate` (2026-12-19) | wrote 7 languages, 6883 words, 140 quotes, 12 code snippets; existing `tr`/`en`/`fr`/`de` outputs unchanged; new `1k` sets es 992, it 989, pt 992 words |
| Layout conversion (2026-12-19) | the XML converter reproduces the 8 existing layouts' `keys`, `deadKeys` and `fingerprint` exactly and generated the 5 new ones: 51 keys each; es-ES 5 dead-key accents, it-IT 0, pt-PT 5, en-DV 0, en-CO 14 (KBDCMK has AltGr on 49 keys and Shift+AltGr on 36); all 13 KLIDs unique |
| Quote typeability check (2026-12-19) | every character of the es/it/pt quotes (and tr/en/de) resolves with the matching layout; the pre-existing fr-FR quote `fr-15` has `œ`, which the fr-FR layout has no key for |
| `cargo test --locked` in `apps/desktop/src-tauri` (2026-12-19) | passed — 6 tests |
| `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo check --locked` in `apps/desktop/src-tauri` (2026-12-19) | passed |
| Release notes scripts (2026-12-19) | `node scripts/release-notes.mjs --tag v0.2.1` prints the 3-line `### Changed` section; `--tag v0.2.0` prints its `### Added` section; an unknown tag exits 1; `update-manifest.mjs --notes-file …` writes the notes text into `latest.json`, the default stays `Rafale <tag>`, `--notes` plus `--notes-file` exits 1; `ci.yml` and `release.yml` parse with PyYAML |
| Datagen reproducibility: `pnpm --filter @rafale/datagen exec tsx src/cli.ts --in data/practice/raw --out %TEMP%\…` (2026-12-19) | wrote 7 languages, 6883 words, 140 quotes, 12 code snippets; `diff -rq --exclude=raw` against `data/practice` is empty |
| Anonymous publication (2026-12-19) | `git push --force-with-lease` main `188067b → c7f99c6`; `v0.1.0` tag moved `be5f0fe → 889d9f9` (points to rewritten `4f29297`, identical tree to the old `c7424e2`); `feat/progress-and-new-modes` deleted remotely and locally; `gh api` shows a single author/committer email `1bslinux-web@users.noreply.github.com` on all 13 commits and on the tag tagger; release `v0.1.0` asset untouched (`Rafale_0.1.0_x64-setup.exe`, 2,277,462 bytes) |
| Release `v0.2.0` — run `50510598979` | success (8m13s) — `Rafale_0.2.0_x64-setup.exe` (3,430,264 bytes), `Rafale_0.2.0_x64-setup.exe.sig` (436 bytes), `latest.json` (712 bytes); manifest `version: 0.2.0`, signature equals the `.sig` asset |
| Release `v0.2.1` — run `50511796760` | success — `Rafale_0.2.1_x64-setup.exe` (3,426,750 bytes), `.sig`, `latest.json`; `latest.json` now `version: 0.2.1`, signature equals the `.sig` asset, latest release is `Rafale v0.2.1` |
| Release `v0.3.0` — run `50519731116` | success — `Rafale_0.3.0_x64-setup.exe` (3,438,518 bytes, MZ header, sha256 `87ca7e95…58f77ac`), `.sig` (436 bytes), `latest.json` (1,298 bytes); manifest `version: 0.3.0`, signature equals the `.sig` asset, notes equal the `CHANGELOG.md` `[0.3.0]` section and are the GitHub release body; latest release is `Rafale v0.3.0` |
| CI on `main` for Stage 4 and the 0.3.0 bump — runs `50519471265`, `50519726527` | success |
| End-to-end in-app update 0.2.1 → 0.3.0 (2026-12-19) | Settings → Updates in 0.2.1 showed "Güncelleme var: v0.3.0"; "İndir ve kur" ran the passive installer and the app restarted as 0.3.0 (registry `DisplayVersion` 0.3.0, `rafale.exe` ProductVersion 0.3.0); `settings.json` and `history.json` SHA-256 hashes are identical before, after the restart and after closing the app (`a3d56ca…`, `e51ac9e…`) |
| Installed 0.3.0 keyboard picker check (2026-12-19) | the picker listed seven languages (Español, Italiano, Português included); the English group showed English (US), English (US Dvorak) and English (US Colemak); choosing Colemak showed the "English (US Colemak)" preview; the test selection was reverted and `settings.json` restored to its pre-check SHA-256 (`a3d56ca…`) |
| Release visibility cleanup (2026-12-19) | `gh release edit --draft` on `v0.1.0`, `v0.2.0`, `v0.2.1`; `git push origin :refs/tags/…` deleted the three remote tags (local tags kept); anonymous `api.github.com/.../releases` lists only `v0.3.0`, `git ls-remote --tags origin` lists only `v0.3.0`, the old tag pages return 404, `releases/latest/download/latest.json` still serves `version: 0.3.0` |
| README badges (2026-12-19) | the four shields.io endpoints returned 200 with `CI: passing`, `release: v0.3.0`, `license: MIT` and `downloads: 10`; added to `README.md` and `README.fr.md` |
| Gameplay GIF (2026-12-19) | captured from `pnpm dev:ui` with a headless Edge CDP screencast (1024×640 source): Arcade hard campaign 33 frames + Survival with effects 27 frames = 60 frames at 12 fps, 800×556, 5.0 s, 2,387,936 bytes, saved to `docs/images/gameplay.gif`; sampled frames inspected visually (header text, ships and lasers, timer, clean-word row and bloom) |
| Issue templates and good first issues (2026-12-19) | `.github/ISSUE_TEMPLATE/{bug_report.yml,feature_request.yml,config.yml}` parse with PyYAML; opened #1 (Spanish interface translation), #2 (UK English `en-GB` keyboard layout), #3 (20 more practice quotes) with `good first issue` + `enhancement` (plus `help wanted` on #2 and #3) |
| Repository topics (2026-12-19) | added `typing-game`, `keyboard`, `rust` and `open-source`; `gh repo view` lists 10 topics: `keyboard, open-source, react, rust, tauri, touch-typing, typescript, typing-game, typing-tutor, windows` |
| CI on rewritten `main` — runs `50510515199`, `50511793617` | success — web (tests, typecheck, build:ui) and Windows desktop (cargo check/test) jobs |
| Manual install of v0.2.0 over v0.1.0 (`Rafale_0.2.0_x64-setup.exe /S`) | exit 0; uninstall registry `DisplayVersion` 0.2.0; `rafale.exe` ProductVersion 0.2.0 |
| End-to-end in-app update (2026-12-19) | Settings → Updates in 0.2.0 showed "Uygulama güncel" while `latest.json` was 0.2.0; after `v0.2.1` was published it showed "Güncelleme var: v0.2.1"; "İndir ve kur" downloaded, the passive NSIS installer ran and the app restarted as 0.2.1 (registry `DisplayVersion` 0.2.1, `rafale.exe` ProductVersion 0.2.1, Settings shows "Sürüm 0.2.1"). `settings.json` and `history.json` SHA-256 hashes are identical before install, after the restart and after closing the app (16 sessions, 3 bests, 2 ghosts kept) |

## Skipped checks

- **Windows code signing:** not configured — no certificate; installers remain unsigned
  (SmartScreen warns).
- **macOS/Linux builds and updates:** the plugin supports them; the release workflow builds
  Windows only.
- **Local `pnpm build` (installer):** not re-run on 2026-12-19; the three Release runs
  (v0.2.0, v0.2.1, v0.3.0) and CI cover it. `pnpm build:ui` passed locally on 2026-12-19.
- **Visual QA scenes for the new layouts / keyboard picker:** not captured with the browser
  script; instead the installed 0.3.0 picker was inspected by screenshot (seven languages,
  three English layouts, Colemak preview) and the catalogue, detection, labels and picker
  are covered by unit and component tests.
- **Visual QA scenes for the Updates section:** not added; `UpdatePanel` has component tests
  plus storage `flushAppStorage` tests.
- **A second "up to date" check on 0.2.1 in the UI:** not captured; the foreground click did
  not land while no window was foreground. The 0.2.0 up-to-date path was exercised.
- **Visual QA of the import-confirmation dialog and storage toast (2026-12-21):** not
  captured; the behaviour is covered by `progress.test.tsx`, `storageErrors.test.ts` and
  `pnpm build:ui`, and the Windows KLID path by the Rust tests and the `detect.ts` tests
  (no variant layout was installed on this PC for an end-to-end run).
- **Social preview upload:** GitHub has no REST or GraphQL endpoint for the repository
  social preview image (checked 2026-12-19), and the automation browser had no GitHub login
  (the local profile copy could not decrypt Brave's cookies). Upload
  `docs/images/social-preview.png` (1280×640) from Settings → Social preview → Edit.

## Environment

- Windows 11 (git-bash), Node v26.15.0, pnpm 10.34.7, rustc/cargo 1.100.0.
- Repository `github.com/nazreb/rafale`: public, one branch `main`. Public tags and
  releases: **v0.5.0** (latest), **v0.4.0** and **v0.3.0**, all signed, with `latest.json`. `v0.1.0`, `v0.2.0` and `v0.2.1` are drafts (invisible to the public,
  visible to maintainers) and their remote tags are gone; their local annotated tags are
  kept (D29). Version **0.5.1** in every manifest (`package.json` files,
  `Cargo.toml`/`Cargo.lock`, `tauri.conf.json`).
- Repository page: topics `keyboard, open-source, react, rust, tauri, touch-typing,
  typescript, typing-game, typing-tutor, windows`; issue templates in
  `.github/ISSUE_TEMPLATE/`; open issues #1–#3 (`good first issue`). Social preview image
  is in the repo at `docs/images/social-preview.png` (1280×640) but not uploaded yet (see
  skipped checks).
- Updater key material (keep private, back it up): `~/.tauri/rafale-updater.key`,
  `rafale-updater.key.pub`, `rafale-updater.password.txt`. The public key in
  `tauri.conf.json` matches the `.pub` file (minisign key id `449364A887C705AC`); GitHub
  repository secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`
  were set on 2026-12-17. Endpoint:
  `https://github.com/nazreb/rafale/releases/latest/download/latest.json` from 0.5.1 on
  (0.5.0 and earlier ask the old address and rely on GitHub's redirect),
  `windows.installMode: "passive"`, `bundle.createUpdaterArtifacts: true`.
- Git credentials on this machine: `~/.gitconfig` maps
  `credential.https://github.com.helper` to the winget `gh.exe`
  (`!'C:/Program Files/GitHub CLI/gh.exe' auth git-credential`, with the reset entry) instead
  of the bundled git's `helper-selector`, which hangs. `gh` (winget, 2.108.0) is logged in as
  `1bslinux-web` through the keyring.
- E2E artefacts (outside the repo): installers, pre-update config copy and hashes in
  `%TEMP%\rafale-e2e\` (the 0.4.0 release assets and the `pre-040` config backup are under
  `v0.4.0-release` and `pre-040`); the app is installed at `%LOCALAPPDATA%\Rafale` (0.4.0)
  and was left closed; the config in `%APPDATA%\app.rafale.desktop` is byte-identical to
  its pre-update state for the 0.3.0 → 0.4.0 run (`settings.json` `ecba3d8f…`,
  `history.json` `b513d4f4…`, `arcade-best.json` `4bdc7027…`).

## Known risks

- **Old commits may linger in GitHub caches.** The pre-rewrite commits (with the personal
  author address) are unreachable from refs now, but GitHub can keep old objects reachable by
  full SHA until it garbage-collects them; repository caches and search may lag.
- **Losing the updater private key** (`~/.tauri/rafale-updater.key` + password) means no
  installed copy accepts another update until users manually reinstall with a new key.
  Back up both files.
- **Unsigned installer.** Windows SmartScreen warns until a code-signing certificate is
  configured.
- **`v0.1.0` cannot update itself.** It shipped before the updater; one manual reinstall of
  a later release is needed. It is now a hidden draft (D29).
- **Native keyboard following is Windows only.**
- **Keyboard detection assumes the main thread.** `GetKeyboardLayoutNameW` reads the calling
  thread's layout; the Tauri command is synchronous, so it runs on the main thread. If the
  command ever becomes `async` or is called from another thread, it can read the wrong
  layout.
- **Crash before flush.** Writes flush on close and before an update installs; a hard crash
  can still lose the last queued write.
- **The old repository name must stay unused.** Installed copies up to 0.5.0 look for updates at
  `1bslinux-web/rafale`; a new repository with that name would end the redirect.
- **Moving a release tag retriggers the Release workflow.** The workflow runs on every `v*`
  tag push; a tag move starts a rebuild of that tag (a `v0.1.0` rebuild was cancelled during
  this publication). Do not move or force-push release tags.

## First next step

1. Upload `docs/images/social-preview.png` in Settings → Social preview (no API; one click)
   and check the link card.
2. Stage 4's first wave shipped in v0.3.0 (five layouts and three practice languages, D28)
   and the 2026-12-21 audit fixes shipped in v0.4.0 (D31, D32). Next feature work: more
   layouts (Nordic, Cyrillic, AZERTY variants) and interface languages, or Windows code
   signing when a certificate becomes available.
3. Merge `fix/v0.5.1` and cut the 0.5.1 release with the documented bump → CHANGELOG
   section → commit → annotated tag → push flow (`CONTRIBUTING.md`, "Releasing"); its
   release notes come from the `CHANGELOG.md` section.
4. Optionally run a real-build visual check of the import-confirmation dialog and the
   storage-error toast (shipped in 0.4.0 with unit/component tests only).
