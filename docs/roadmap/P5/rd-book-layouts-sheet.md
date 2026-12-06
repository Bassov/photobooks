# rd-book-layouts-sheet

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-layouts-sheet
Status: done

## Scope

Redesign program stage `rd-book`, item B11 (Owner 2026-12-05): the Layouts sheet beside the spread, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` (4.6, `04`) and the Designer spec `rd-book` (§3 row LayoutsSheet, §4.6, §6 B11, §7 B11). Owner decisions D8 (no interface size), D9 and D10. Templates (menu, rename, Save as template) are B12, not here.

- [x] `book/LayoutsSheet/` (`.tsx`, `.css`): the sheet 356 wide at the table's right, the table's height: head with Close, tabs `All 10` / `My templates 2`, chips `Any 1 2 3 4+`, the tile grid (2 × 154, tile 154 × 57.75, rows 80.94 apart), `Save as template`, `Contact sheet` with two steppers (1 to 6), Spacing (Margin, Gap) and Background (six swatches); head and tabs stay, the rest scrolls inside in a short window
- [x] `book/demo/useSheet.ts`, `book/demo/layouts.ts`: the sheet's state; the chips narrow both tabs, the counts stay; a tile under the pointer shows on the spread, a click keeps it; `Contact sheet` lays the spread out as columns × rows inside the Spacing margins, no tile pressed; the templates of `04b`
- [x] `book/demo/SheetDemo.tsx` and the scenario's `demo` in `book/scenarios.ts`: the sheet stands in the frame beside the table (spread 1028 × 385.5 at x 28, 142 under the table's top), `All layouts` opens and closes it and is pressed while open; BookDemo is left alone (open beside this item), a follow-up wires the sheet into it
- [x] Scenarios PW04 `Layouts open` (`pasteboard-workspace`), LS03 `All layouts`, LS04 `Chip 2`, LS05 `Contact sheet 3 × 2 applied` (`layouts-shuffle`)
- [x] `e2e/kit-next-book-layouts-sheet.spec.ts`
- **Browser check:** `/uikit/next/#/full/layouts-shuffle?scenario=All%20layouts` at 1440 × 900: the sheet at the right, the spread narrower beside it; point at a tile: the spread takes it, leave and it goes back, click keeps it; chip `2`: three tiles, the tabs still read 10 and 2; `Contact sheet`: a 3 × 2 grid; Close and `All layouts`
- **Done when:** `e2e/kit-next-book-layouts-sheet.spec.ts` green (PW04, LS03–LS05) at 1440 × 900: sheet box 356 × 746 at x 1084, head 46, tabs 320 × 30, chips 26 tall 6 apart, tile grid as §3, `Save as template` 125 × 28, `Contact sheet` 107 × 28 and steppers 70 × 28, Spacing 103 and Background 42 tall; chip `2` narrows, counts stay; Contact sheet 3 × 2 frames inside 18 mm margins and 5 mm gaps; sheet and contact frames checked by paint once; sizes ≤ 0.5 px, colours exact; `pages/rd-book.ts` untouched; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
