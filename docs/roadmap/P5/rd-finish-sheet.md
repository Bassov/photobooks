# rd-finish-sheet

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-sheet
Status: done

## Scope

Redesign program stage `rd-finish`, item N1 (Owner 2026-12-05): the Finish sheet at rest in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-finish` and the Designer spec `rd-finish` (§1, §2 tree, §3 rows FinishSheet, BookSide, OutcomeCard, ResultFoot, §4.1 the box at rest, §5, §6 N1, §7 N1). Owner decisions D8 (no interface size), D9 and D10. Uses rd-frame's frame read-only (`frame/**` untouched; the Finish button is N7). Check rows' kinds and `Show`, Options, the growth, the runs and the toasts are N2–N7.

- [ ] `uikit/next/src/finish/`: `FinishSheet` (scrim, 1040 × 620, top `max(16, H/2 − 310)`, cross, `Finish` and the title line, Esc / cross / scrim close, focus on the PDF card's button on opening and back on closing), `BookSide` (the cover, eight crop marks, the facts line), `OutcomeCard` (`stack` / `row`), `ResultFoot`
- [ ] `finish/demo/` (the words, the sheet's open / close state) and the three cards at rest with the rows of `13`
- [ ] Scenarios as files `finish/scenarios/<slug>/<nn>-<name>.tsx` collected with `import.meta.glob`; `pages/rd-finish.ts` rewritten once with the four pages of spec §5 (finish-sheet, pdf-export, in-app-publish, static-export) and every scenario listed; built: FS01, PE03, IP02, SE01
- [ ] `e2e/kit-next-finish-sheet.spec.ts`
- **Browser check:** `/uikit/next/#/full/finish-sheet?scenario=At rest` at 1440 × 900: the sheet 1040 × 620 at 200, 140 over the book, the cover at the left, three cards at rest; Esc closes it; `#/screen/finish` lists four pages
- **Done when:** `e2e/kit-next-finish-sheet.spec.ts` green: screen `finish` lists four pages; FS01 boxes (sheet 200, 140, 1040 × 620; cards 265 / 73.5 / 73.5 at x 636; book 250, 314.75, 300 × 225; cross 1194, 152), the top-edge rule, the rows of `13`, SE01 and IP02 copy, numbers from `measure.json`, sizes ≤ 0.5 px, colours exact; the cards checked by paint once; Esc, cross and scrim close and focus returns; focus on opening; existing `e2e/kit-next-*.spec.ts` green (Finish 3 → 4 features, totals +1); `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `frame/**` untouched
