# Status — 2026-12-17

## Summary

Rafale is a Tauri 2 + React 19 desktop touch typing tutor in a pnpm monorepo (about 21k
lines of TypeScript/TSX). Five modes (Training, Flow, Survival, Zen, Arcade) plus Progress and
the copy desk work against pure TypeScript engines in `packages/core`. On the desktop,
settings, history, saved texts and arcade bests live as JSON files in the app config folder
(DECISIONS D20), writes are flushed before the window closes, and the keyboard layout follows
the Windows layout (Win+Space) unless picked by hand (D22). The first-run card opens in
English and asks for the interface language (D21). A strict CSP protects the release build
(D23). Progress offers a "Practice weak keys" lesson, and a Ctrl+K command palette reaches
every mode, every lesson and the main settings actions. The desktop now updates itself:
Settings → Updates checks the release `latest.json`, downloads the signed NSIS installer and
installs it (D24), and the release workflow signs the installer, writes `latest.json` and
uploads `.exe.sig` alongside it. Manifests are at **0.2.0**; `v0.1.0` is the only GitHub
release so far, the repository is still private and `v0.2.0` is not tagged yet.

## Verified commands

| Command | Result |
| --- | --- |
| `pnpm test` | passed — 42 test files, 340 tests (core 10 files / 118 tests, ui 31 / 219, datagen 1 / 3) |
| `pnpm typecheck` | passed — all 4 workspace packages |
| `pnpm build:ui` | passed — Vite built `apps/desktop/dist` |
| `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo check --locked`, `cargo test --locked` in `apps/desktop/src-tauri` | passed — 6 tests; `tauri-plugin-updater` 2.14.1 and `tauri-plugin-process` 2.4.0 compile; capabilities `updater:default` and `process:default` validate |
| Local signed release build (`pnpm build` with `TAURI_SIGNING_PRIVATE_KEY` / `…_PASSWORD` from `~/.tauri`) | passed — `Rafale_0.2.0_x64-setup.exe` (3.27 MiB) **and** `Rafale_0.2.0_x64-setup.exe.sig` (436 bytes, minisign signature) in `bundle/nsis` |
| `node scripts/update-manifest.mjs --tag v0.2.0 --exe … --repo 1bslinux-web/rafale --out …` | wrote `version: 0.2.0`, `platforms.windows-x86_64.{signature,url}`; a non-version tag fails |
| Workflow YAML (`ci.yml`, `release.yml`) | both parse with PyYAML; steps and action majors (`checkout@v7`, `setup-node@v7`, `upload-artifact@v7`, `pnpm/action-setup@v6`) updated off Node 20 |
| GitHub Actions secrets | `gh secret list` shows `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (set 2026-12-17) |
| Release 0.2.0 executable smoke | started `target/release/rafale.exe`: the Turkish Flow screen rendered and the Settings drawer opened (screenshot inspected); app closed and the real config restored from a backup afterwards. The Updates section itself was not driven here — it is covered by component tests and the pending end-to-end update test |
| Release workflow on GitHub (v0.1.0) | run `50113742958` completed `success`; release "Rafale v0.1.0" has `Rafale_0.1.0_x64-setup.exe` (2,277,462 bytes, downloaded and checked) — built before the updater existed |
| Command palette in the browser (`pnpm dev:ui`) | Ctrl+K opened 58 commands (Go to / Actions / Lessons for tr-Q); accent-insensitive search, Enter ran Flow and opened `2. Top row · 1` (saved `lastCourseId: top`, `lastLessonId: 1`), `toggle mute` flipped `muted` both ways; screenshot inspected |
| Weak-keys lesson in the browser (`pnpm dev:ui`) | seeded history with weak `k` and `z` showed "Practice weak keys"; clicking opened Training with the "Weak keys" chip and a Turkish drill of words containing `k` or `z`; 1024×640 screenshot clean |
| Visual QA at 1024×640 (`onboarding`, `settings`, `progress`) | inspected screenshots: no overflow or cut text |

## Skipped checks

- **Updater end to end** (install `v0.2.0`, publish `v0.2.1`, update from Settings → Updates,
  confirm the new version and intact settings/history): waiting for the owner's approval to
  make the repository public and publish two releases. The repository is private, so a
  running app cannot fetch `releases/latest/download/latest.json` yet.
- Windows code signing: not configured — no certificate; installers remain unsigned.
- macOS/Linux builds and updates: the plugin supports them; the release workflow builds
  Windows only.
- `pnpm data:generate`: not run — `data/practice/raw` untouched.
- `node scripts/visual-qa.mjs` scenes for the Updates section: not added; `UpdatePanel` has
  component tests (5) plus storage `flushAppStorage` tests (2).

## Environment

- Windows 11 (git-bash), Node v26.15.0, pnpm 10.34.7, rustc/cargo 1.100.0.
- Repository: branch `main`, version **0.2.0** in every manifest (`package.json` files,
  `Cargo.toml`/`Cargo.lock`, `tauri.conf.json`). Tag `v0.1.0` and GitHub release "Rafale
  v0.1.0" exist; the repository is **private**.
- Updater key material (keep private, back it up): `~/.tauri/rafale-updater.key`,
  `rafale-updater.key.pub` (public key, also in `tauri.conf.json`), `rafale-updater.password.txt`
  (`%USERPROFILE%\.tauri\` on Windows).
  Config: endpoint `https://github.com/1bslinux-web/rafale/releases/latest/download/latest.json`,
  `windows.installMode: "passive"`, `bundle.createUpdaterArtifacts: true`.
- Real app config backed up/restored at
  `…\dev-agent\cache\scratch\rafale-cfg-backup-20261217b` (`settings.json`, `history.json`).

## Known risks

- **Private repository blocks updates.** Installed apps fetch `latest.json` and the installer
  without GitHub credentials; until the repository is public the update check fails with
  "Could not check for updates." (that is the expected error state right now).
- **`v0.1.0` cannot update itself.** It shipped before the updater; one manual reinstall of
  `v0.2.0` is needed. Users then update from inside the app.
- **Losing the updater private key** (`~/.tauri/rafale-updater.key` + password) means no
  installed copy accepts another update until users manually reinstall with a new key.
  Back up both files.
- **Unsigned installer.** Windows SmartScreen warns until a code-signing certificate is
  configured.
- **Native keyboard following is Windows only.**
- **Crash before flush.** Writes flush on close and before an update installs; a hard crash
  can still lose the last queued write.

## First next step

1. Owner approves making the repository public (or names another public host for
   `latest.json`) and publishing releases.
2. Push tag `v0.2.0` → workflow publishes the signed installer, `.sig` and `latest.json`.
3. Commit a version bump to `0.2.1`, tag and push → install `v0.2.0`, put known data in
   `settings.json`/`history.json`, use Settings → Updates in the installed app, confirm the
   passive installer runs, the app restarts as `0.2.1` and the settings/history are intact.
4. Then Stage 4: new layouts (Spanish, Italian, Portuguese, Dvorak, Colemak) with practice
   data and licence entries.
