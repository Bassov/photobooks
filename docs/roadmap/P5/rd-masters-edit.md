# rd-masters-edit

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-edit
Status: done

## Scope

Redesign program stage `rd-masters`, item M8 (Owner 2026-12-05; after M2 #870, D1 `DesignSurface`, D2 the Design bar, R1): a master being edited, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-masters` 4.4 (`10`, `10b`) and the Designer spec `rd-masters` (§3 `EditBand`, `MasterSurface`, §4.4, §5 `parent-spreads`, §6 M8, §7 M8). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). rd-design's `DesignSurface`, its demo, `Inspector`, `TextFrame` and `MasterItem` are read only (rendered as they are); the inspector is M9, the Frame tool off and a new master M10, a master's items M11.

- [x] `EditBand`: the table's width × 40 at its top, ink; `Editing master A` 600 13 `--paper` at x 16, 8 px, the second sentence (`Changes appear on 11 spreads`, `… on 1 spread`, `No spread uses it yet`) 400 `--paper` 72 %; `Done` 60 × 26, radius 6, `--paper` ground, ink 600 12.5, 10 px from the right end; `role="status"` on entering
- [x] `MasterSurface`: the master's spread on the Design table under the band, no photos line: table 1140 × 844, spread 1056 × 396 at x 42, y 262 at Fit; the Design bar's pager reads `Master A` and pages through the masters in the row's order, its arrows off at the first and the last master; the band and the table's name follow the page
- [x] Opening: a master in the Masters row (a click on its paper or label, Enter) and `Edit master A` of a tag's menu open it; `Done` and Esc go back to where it was opened from (the whole book, its row and focus)
- [x] The `parent-spreads` feature is renamed "Editing a master" with scenarios ME01 `Master A` and ME02 `Master B` (the table; the panel is M9)
- [x] `e2e/kit-next-masters-edit.spec.ts`
- **Browser check:** `/uikit/next/#/full/parent-spreads?scenario=Master%20A` at 1440 × 900: the ink band 1140 × 40 at y 56 reads `Editing master A` `Changes appear on 11 spreads`, `Done` 60 × 26 at x 1070; the spread 1056 × 396 at 42, 262; no photos line; the pager `Master A`, its left arrow off; the right arrow shows master B (`Changes appear on 1 spread`), its right arrow off; `Done` (or Esc) shows the whole book with the Masters row
- **Done when:** `e2e/kit-next-masters-edit.spec.ts` green at 1440 × 900 (±0.5 px, colours exact): ME01 band 1140 × 40 at y 56, `Done` 60 × 26 at x 1070, spread 1056 × 396 at 42, 262, pager `Master A`, no photos line; ME02 the table for master B; `Done` and Esc return to the opener; the pager pages A ↔ B, arrows off at the ends; `kit-next-pages`, `kit-next-index`, every `kit-next-masters-*` and `kit-next-design-*` spec green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
