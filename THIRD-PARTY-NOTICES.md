# Third-Party Notices

Rafale's own code and content are released under the MIT License (see `LICENSE`).
The following third-party material is included and keeps its own license.

## vkeyboardhand (hand guide artwork)

- **Source:** https://github.com/ayuday/vkeyboardhand — package `vkeyboardhand@1.0.5`, file `svg/hand.svg`
- **Used groups:** `hand-neutral-left`, `hand-neutral-right` (silhouette and crease paths)
- **Usage:** the path data is embedded in `packages/ui/src/components/HandGuide.tsx`
  (modified: recoloured through CSS theme tokens, a wrist fade through an SVG gradient mask,
  fingertip highlight dots, and a visible left-thumb outline derived from the right-thumb
  silhouette, because the original left silhouette hides that thumb inside the palm; the
  geometry is otherwise unmodified and never stretched on one axis).
- **License:** MIT License (text below, as published with the package).

```
MIT License

Copyright (c) 2026 ayuday

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Fonts (Inter, JetBrains Mono)

- **Source:** Inter and JetBrains Mono, WOFF2 subsets (`latin`, `latin-ext`) bundled under
  `apps/desktop/public/assets/fonts/`.
- **License:** SIL Open Font License 1.1. Full texts:
  `apps/desktop/public/assets/fonts/LICENSES/inter-OFL.txt` and `jetbrains-mono-OFL.txt`.
- **Usage:** self-hosted `@font-face` rules in `packages/ui/src/themes/themes.css`; no network
  requests at runtime.

## Keyboard layout tables

- **Source:** the Windows keyboard layout tables KBDSF, KBDSG, KBDTUQ, KBDTUF, KBDFR, KBDFC,
  KBDGR and KBDUS (retrieved 2026-12-16), and KBDSP, KBDIT, KBDPO, KBDDV and KBDCMK
  (retrieved 2026-12-19), as published in XML form by kbdlayout.info. The KBDCMK table is
  the Windows 11 Colemak keyboard layout.
- **Usage:** key assignments (normal, Shift, AltGr, Shift+AltGr), dead key tables and
  fingerprint entries, converted to `data/keyboards/layouts.json`. These are factual layout
  data; no Microsoft code or documentation text is included.

## Practice word lists (FrequencyWords)

- **Source:** https://github.com/hermitdave/FrequencyWords —
  `content/2018/{tr,en,fr,de}/{lang}_50k.txt` (retrieved 2026-12-16) and `{es,it,pt}`
  (retrieved 2026-12-19).
- **License:** the word list content is **CC-BY-SA-4.0** (per the repository README; derived
  from OpenSubtitles2018). The derived lists in `data/practice/words/` and
  `data/practice/raw/words-*.txt` stay under CC-BY-SA-4.0: redistribution must keep this
  attribution and the share-alike terms.
- **Processing:** the first 1000 alphabetic words of 2–10 letters per language, lowercased and
  deduplicated, without contraction fragments, filler words and offensive words;
  `200.json` holds the 200 most common, `1k.json` all 1000. The training lessons also draw
  their practice words from these lists.

## Quotes and code snippets

`data/practice/quotes/*.json` (proverbs, short public-domain quotes and sentences written for
Rafale) and `data/practice/code/snippets.json` (code written for Rafale) are project content
under the MIT License.
