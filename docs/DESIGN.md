# Rafale design

Rafale is a desktop touch typing tutor. People open it to get into a typing rhythm quickly and to
see themselves get faster. *Rafale* is French for a gust of wind, and that is the idea behind the
interface: the window is a quiet, dark tunnel and your typing is the gust going through it.

## Principles

1. **The text is the hero.** The line you type has no box around it. Everything else (controls,
   numbers, the keyboard) is quieter and steps back while you type.
2. **Speed shows as wind.** The caret leaves a short trail that grows with your speed. In
   Survival the whole tunnel speeds up. Motion always answers the typist; nothing moves on its own,
   except the very slow light in Zen.
3. **Numbers speak, labels whisper.** Readouts are set large in a condensed face with tabular
   figures. Labels are short, in sentence case, never in capitals, never joined with dots.
4. **One accent per mode, amber for the ghost.** Each mode has its own accent colour. Amber is
   reserved for your ghost, so it always means "your best run".
5. **A program, not a page.** A side rail for the modes, keyboard shortcuts for every action, no
   page scrolling, and a layout that fits the window from 1024 × 640 upward.

## Colour

The palette is "Ultraviolet", chosen by the project owner.

| Name            | Value     | Role                                                  |
| --------------- | --------- | ----------------------------------------------------- |
| Night           | `#040607` | Window background                                     |
| Velvet Purple   | `#5B2A62` | Lines, surfaces (mixed into Night), the rail          |
| Ultrasonic Blue | `#4928C2` | Depth: the light behind the typing line               |
| Hyper Magenta   | `#BF40FA` | Accent: caret, progress, primary actions (Training)   |
| Periwinkle      | `#E3D9FC` | Text                                                  |
| Ghost amber     | `#F59E0B` | Only the ghost of your best run                       |

Mode accents: Training `#BF40FA`, Flow `#8B6DFF`, Survival `#FF7A59`, Zen `#B9A8FF`,
Arcade `#FF5CCB`. Status colours keep their meaning: green `#5BE3A9` for goals met, rose `#FF5D7D`
for mistakes. Every text token is checked for at least 4.5:1 contrast in `theme.test.ts`.

## Type

- **Interface and numbers:** Bahnschrift, the DIN face that ships with Windows, falling back to
  Inter (bundled) elsewhere. DIN is the face of keycap legends and instrument panels; its condensed
  widths carry the speed readouts.
- **Typed text:** JetBrains Mono (bundled). A monospace face keeps `l`, `I` and `1` apart, which a
  typing tutor must, and lets the caret and the ghost move in even steps.

Scale (px): 12, 13, 14, 16, 18, 21, 24, 30, 36, 48, 64. The interface body is 14 px; typed text
is 30 to 36 px depending on the window height.

## Layout

```
┌──────┬────────────────────────────────────────────────────────┐
│ logo │ context bar: lesson or test options          actions   │
│      │                                                        │
│ Train│      the line you type, left aligned, three lines      │
│ Flow │      57 wpm   98.3 % accuracy   1 error   0:13   ghost │
│ Surv │      ──────────── progress ────────────                │
│ Zen  │                                                        │
│ Arc  │            keyboard                     hands          │
│      │                                                        │
│ Prog │                                                        │
│ ⌨  ⚙ │                                                        │
└──────┴────────────────────────────────────────────────────────┘
```

Content is left aligned inside a centred column of at most 1120 px. Results replace the typing
line in place, so the eye does not have to travel.

## Notes for future passes

- The previous look used rounded cards with glows around every block; it read as a generic
  dashboard. Keep surfaces flat and let spacing do the grouping.
- Avoid all-caps eyebrow labels, `A · B` meta strings and monospace for small labels.
- Results and the Flow line sit in the middle of the free height (a little above centre), not
  at the top: an empty lower half read as unfinished.
- Arcade is the one full-bleed screen: the sky runs to the window edges, readouts float on it without
  panels, and score texts stay below them.
- Nothing above the on-screen keyboard may change height while typing; hints use a fixed row.
- Zen never moves the caret on a wrong key; one slip must not throw the rest of the line off.
