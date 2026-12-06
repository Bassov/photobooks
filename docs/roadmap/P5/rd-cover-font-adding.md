# rd-cover-font-adding

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-font-adding
Status: done

## Scope

Redesign program stage `rd-cover`, item C17 (Owner 2026-12-05): adding a font file (the busy row) in the new kit, kit only, new tree `uikit/next/` only; second of the font chain C16 → C17 → C18 → C19 → C20. Design: the Studio hand-offs `rd-cover` and `rd-cover-1` (4.1, 4.2, 4.3; `.k-fontadd.is-busy`) and the Designer specs `rd-cover-1` (§3 the busy row, 4.9.1–4.9.4, 4.9.6, §5 CV22, CV23, CV26, §6 C17, §7 C17) and `rd-cover` (§2, §3 `FontList`). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new faces), D10. After C16 `rd-cover-font-file`, F6 `Spinner`. Refusals stay C18.

- [x] the way in: `Add a font file…` (click, Enter, Space) opens a hidden file input for one `.ttf` / `.otf` file; the list stays open; Cancel changes nothing, focus on the row; the chosen file is read in the browser (`FontFace` from its bytes, its own name from `fontName.ts`); a name already in the list adds no row and that row becomes the title's font
- [x] the busy row: Spinner where the plus stood, `Adding…` 13 / 600, the file's name in Geist Mono 11.5 `--ink-2` cut at its end; shown only after 120 ms (`&read=<ms>` slows the kit's reader); no click, no hover, `aria-busy`, the list keeps its height; Esc closes and the read goes on; reopened before the answer it is busy again
- [x] the answer: the font's row last under `In this book`, the title set in it as one step of Undo (unless another font was picked meanwhile), focus on the new row; a visually hidden status line says `Adding …`, then `… added`
- [x] the list in its room: as tall as the table allows (8 px under its top, 10 px above the bar), the rows between the search and the foot scroll, hairlines only where rows lie beyond, the title's row brought into view; long names cut in a row (208 / 185) with the whole name as tooltip, and in the button (168 wide, room 126)
- [x] scenarios CV22 `Font file being added`, CV23 `Long file name being added`, CV26 `Many fonts, short window`
- [x] `e2e/kit-next-cover-font-adding.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Title%20font%20list&read=600` at 1440 × 900: `Add a font file…` with the sample `Lato-Regular.ttf` shows the busy row after 120 ms, then `Lato` last under `In this book` with the tick, the title in Lato and focus on the row; `Font file being added` shows the busy row with its spinner; `Many fonts, short window` at 1280 × 720 scrolls only the rows
- **Done when:** `e2e/kit-next-cover-font-adding.spec.ts` green (CV22, CV23, CV26 with the Spec's numbers ±0.5 px, the 120 ms with the page's clock, one paint check that the busy row's spinner shows, a focus check); `kit-next-cover-*.spec.ts` and `kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
