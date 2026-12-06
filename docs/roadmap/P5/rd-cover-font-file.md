# rd-cover-font-file

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-font-file
Status: done

## Scope

Redesign program stage `rd-cover`, item C16 (Owner 2026-12-05): a font file added to the book in the new kit, kit only, new tree `uikit/next/` only; first of the font chain C16 → C17 → C18 → C19 → C20. Design: the Studio hand-offs `rd-cover` and `rd-cover-1` (4.3, `.k-font`, kit.js `fontList`) and the Designer specs `rd-cover-1` (§2, §3 an added font's row, 4.9.0, 4.9.1, §5 CV24, CV25, §6 C16, §7 C16) and `rd-cover` (§2, §3 `FontButton`, `FontList`, `CoverFace`, spine text). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new faces), D10. After C3 `rd-cover-bar`, C1 `rd-cover-screen`, C5 `rd-cover-text`.

- [x] the sample font `uikit/next/public/fonts/sample/Lato-Regular.ttf` with `OFL-Lato.txt` beside it, copied whole from the Studio; a row in `public/fonts/LICENCES.md`; a row `Lato` on the Credits page (`Łukasz Dziedzic, 2010–2015; the sample of an added font`)
- [x] `cover/demo/fonts.ts`: the book's added fonts (`Cover.fonts`), one face per file under a private family `pk-added-<n>` declared 400 upright, set at 400 with `font-synthesis: none`; `titleFace` resolves the title's face for the cover, the spine, the four designs in the bar and the whole book's Cover cell; `cover/demo/fontName.ts`: the row's words from the file's `name` table (`Lato-Regular.ttf` → `Lato`)
- [x] `FontList`: an added font's row last under `In this book`, in its own face, the tick when it is the title's; the list 32 taller a font (375), bottom 728; `Add a font file…` stays as C3 drew it (the way in, the busy row, refusals are C17, C18)
- [x] the title set in the added font is one step of the top bar's Undo: Undo sets the title back in the design's face, the font stays in the list; Redo sets it again
- [x] scenarios CV24 `Font added`, CV25 `Added font the title does not use`
- [x] `e2e/kit-next-cover-font-file.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Font%20added` at 1440 × 900: the list open with `Lato` last under `In this book` with the tick, the title and the spine's text in Lato; Undo in the top bar sets the title back in Schibsted Grotesk and `Lato` stays in the list; `#/credits` lists Lato with its licence
- **Done when:** `e2e/kit-next-cover-font-file.spec.ts` green (CV24, CV25 with the Spec's numbers ±0.5 px after `document.fonts` has loaded the added face; one paint check that the title is drawn in the added face, not the built-in one); the Credits page lists Lato and its licence ships beside the font; `kit-next-cover-*.spec.ts` and `kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
