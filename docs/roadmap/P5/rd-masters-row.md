# rd-masters-row

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-row
Status: done

## Scope

Redesign program stage `rd-masters`, item M2 (Owner 2026-12-05; after M1 #864): the Masters row above the whole book in Design, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-masters` 4.1 (accepted `09`, `47`, `09d`) and the Designer spec `rd-masters` (§2 tree, §3 `MastersRow`, `MasterCell` rest and hover, `MasterPaper`, `NewMasterCell`, §4.1 the wrap, §5 MR01 and MR02, §6 M2, §7 M2). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). The master's menu, Delete with Undo, keys, renaming, carry and the folded row's drag are M3–M5; the tag's menu is M6.

- [x] `MasterPaper` (`master`, `width`): the master's spread small, its grid by rd-design's `GridUnder` (read-only import), A's running heads and `#` chips, B's `Chapter title`
- [x] `MastersRow` (open and folded): head button `Masters` with its mark and the hint at the right end (`Drag onto a spread, or use the tag on a spread`; folded `2 masters`), cells 18 px apart wrapping with row gap 16, hairline under it
- [x] `MasterCell` at rest and under the pointer (paper 4 px up with the whole book's hover shadow); `NewMasterCell` at rest, under the pointer (ink 3.5 % ground, `--edge-hover` edge) and with focus (the kit's ring, 2 px off)
- [x] The row mounted above the whole book's grid in Design; scenarios MR01 `Masters row` and MR02 `Under the pointer` (`masters/scenarios/masters-row/`)
- [x] `e2e/kit-next-masters-row.spec.ts`
- **Browser check:** `/uikit/next/#/full/masters-row?scenario=Masters%20row` at 1440 × 900: above the whole book the row `Masters` shows A `Default` (`used on 11 spreads`), B `Chapter opener` (`used on 1 spread`) and `New master`; the grid starts under the row's hairline; Arrange shows no row
- **Done when:** `e2e/kit-next-masters-row.spec.ts` green at 1440 × 900 (±0.5 px, colours exact): MR01 row 1402 × 210 at y 68, grid at 294, cells 360 × 159 at x 19 and 397, `New master` 180 × 135 at 775, label parts 8 px apart, the count `--ink-3`; folded row 35 tall with the `2 masters` hint; MR02 paper −4 px with the hover shadow, `New master` hover ground and edge; the row's papers painted (clipped screenshot pixels); `kit-next-masters-tags.spec.ts` and every `kit-next-book-*` spec green (Arrange unchanged); `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
