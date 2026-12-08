# rd-masters-r67-row

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r67-row
Status: done

## Scope

Redesign program stage `rd-masters`, round 67 (Designer parity 2026-12-08, NOT PASS; Designer M220, M221), kit only, new tree `uikit/next/` only. On the `masters-row` page a click on a master's paper and `New master` do nothing beyond adding `C Untitled` (hand-off 4.1, 4.4; Spec 92, 107); the small master picture's column edges are `.4` where the mock-up has `.3` (kit.css 110 `.is-mini .k-col`).

- [x] M221: the `masters-row` scenarios run on `editDemo` (its new `row` start: the row's standing state until a master is first opened), so a click on a master's paper, Enter or `New master` opens that master with `EditBand` and `MasterInspector` (the new `C Untitled` with its name picked), and Done / Esc come back to the row
- [x] M220: `MasterPaper.css` draws `.pk-master-paper .pk-grid-col` edges at `rgba(0, 163, 224, .3)` (row cells, carried picture); the full-size grid keeps `.4`
- [x] `e2e/kit-next-masters-r67-row.spec.ts` (1440 × 900): B opened by a click (band painted, inspector `Master B`), Esc back to A, B; `New master` → C open, Name focused with `Untitled` selected, Done → A, B, C; mini edges `.3` in the row and on the carried picture
- **Browser check:** `/uikit/next/#/full/masters-row?scenario=Masters row` at 1440 × 900: click B's paper → `Editing master B` band and B's inspector; Esc → the row; `New master` → `Editing master C`, `Untitled` picked
- **Done when:** the new spec and the masters row, menu, keys, carry-fold, edit, inspector, tools-new specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
