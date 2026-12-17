# Rafale — notes for coding assistants

Read these before changing anything, in this order:

1. `AGENTS.md` — the working rules (tests, translations, dependencies, what never to commit).
2. `docs/ARCHITECTURE.md` — packages, modules and where data is stored.
3. `docs/DECISIONS.md` — why things are the way they are (desktop only, palette, Survival
   tuning, ghosts, sound). Do not undo a decision without asking.
4. `docs/DESIGN.md` — the visual language; `docs/ROADMAP.md` — what comes next.

## In short

- Rafale is an MIT-licensed touch typing tutor for the desktop (Tauri 2 + React 19 +
  TypeScript, pnpm monorepo). Modes: Training, Flow, Survival, Zen, Arcade, plus Progress
  and the copy desk.
- `pnpm dev` opens the desktop app; `pnpm dev:ui` serves only the interface at
  http://localhost:5173.
- Before finishing: `pnpm test`, `pnpm typecheck`, `pnpm build:ui` for interface changes and
  `cargo check` in `apps/desktop/src-tauri` for Rust changes.
- Interface strings go through `t()`/`msg()` and need Turkish and French entries in
  `packages/ui/src/i18n/`; a test fails on any missing or unused entry.
- For visual changes, look at the result: run `pnpm dev:ui`, then
  `node scripts/visual-qa.mjs --size 1440x900` and `--size 1024x640 --locale tr`, and read the
  screenshots in `qa-shots/`.
- Ask the project owner before pushing, merging into `main`, adding a dependency or building
  installers (`pnpm build`).
