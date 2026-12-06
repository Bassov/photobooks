# rd-design-inspector-spread

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-inspector-spread
Status: done

## Scope

Redesign program stage `rd-design`, item D12 (Owner 2026-12-05): the inspector of a spread with nothing selected in Design, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.7 and `06`, `06c`, `38`; the Designer spec `rd-design` (§3 rows MasterSection, GridSection, BackgroundSection; §4.7; §5 IN02, GS01–GS04 by glob, `pages/rd-design.ts` not edited; §6 D12; §7 D12) and the rd-masters spec's D12 line (`MasterSection` takes its rows as a prop). Owner decisions D8 (no interface size), D9 and D10.11. Wiring the panel into rd-design's live surface state is a later item.

- [x] `MasterSection`: the master select 170 × 28 and `Edit master` 90 × 28; `Changed on this spread` with its rows (each 24 tall with its 22 × 22 reset) and `Reset to master` only when something is changed, the rows as a prop; `None` turns `Edit master` off
- [x] `GridSection`: `From master` / `Custom` 268 × 30; Columns, Rows, Gutter, Row gap, `Margins` Top, Bottom, Inside, Outside (the word over a 130 × 28 field); From master the numbers are read (`--ink-2`, `--hair` edge, not typed); `Custom` copies them; a number of the spread's own carries the dot; `Same on all sides`; `Reset to master`; numbers clamped on leaving (Columns and Rows 1–12, gaps 0–50, margins 0–100 mm)
- [x] `BackgroundSection`: six swatches, 24 round, one chosen
- [x] The Spread panel in the inspector demo for nothing selected; the grid under the spread follows the panel's numbers
- [x] Scenarios IN02 `Spread` (`inspector`) and GS01–GS04 (`layout-grids-settings`, built through the glob)
- [x] `e2e/kit-next-design-inspector-spread.spec.ts`
- **Browser check:** `/uikit/next/#/full/inspector?scenario=Spread` at 1440 × 900: the Spread panel at the right; `From master` turns the eight fields read; typing 99 in Columns and leaving gives 12 and twelve columns a page under the spread.
- **Done when:** `e2e/kit-next-design-inspector-spread.spec.ts` green at 1440 × 900 for every §6 D12 check: Master 199 with two changes, 77 at rest; Grid 404.2 Custom, 338.2 From master, 374.2 with no master; read fields `--ink-2` with a `--hair` edge (by paint) and not editable; `Custom` copies the numbers; Columns 99 becomes 12 on leaving; the grid under the spread follows; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
