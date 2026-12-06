# rd-finish-book-cover

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-book-cover
Status: done

## Scope

Redesign program stage `rd-finish`, round 50 (Designer parity 2026-12-07, NOT PASS; Owner 2026-12-05): Musts M164 and M165, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-finish` and mock-up `13`; Studio engine.css `.pb-cover-A`, kit.css `.k-nd`, kit.js `ranges`. Owner decisions D8 (no interface size), D9 and D10.8. The hidden runs (M161–M163) are rd-finish-hidden-runs.

- [x] M164: the book on the Finish sheet (every scenario with the book's side) is rd-cover's `CoverFace` (design A, the front), the photo the 640 px rendition of photo 07, the title in ink, 10.5 / 600 / 13.125, letter-spacing 1.68 px, at 275.5, 499.94
- [x] M165: one shared helper `ui/NumRange` draws an en dash between two digits 1.45× wide with 0.1em at each side; the Finish check rows, their pages and the result rows use it (`26 pages, within Generic's 20–120`: text 215.69, dash 10.15)
- [x] `e2e/kit-next-finish-book-cover.spec.ts`
- **Browser check:** `/uikit/next/#/full/finish-sheet?scenario=At%20rest` at 1440 × 900: the book is the sharp surf photo with `OAHU, FEBRUARY 2026` in ink set low; the first row's `20–120` has the long dash.
- **Done when:** `e2e/kit-next-finish-book-cover.spec.ts` pins both Musts with the numbers above (≤ 0.5 px, colours and fonts exact, the title and the dash checked by paint); every `e2e/kit-next-finish-*.spec.ts` and `e2e/kit-next-widths.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
