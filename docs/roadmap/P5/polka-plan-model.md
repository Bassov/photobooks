# polka-plan-model

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-plan-model
Status: done

## Scope

`[prep]` P11a of `rd-prod-w2` (spec §7 P11a, §13 lane `plan`): the whole book as plan cells and which cells are
drawn for a scroll position. Core/model only, no UI: P11b (`plan/PlanHost.tsx`) and P11c call it. Only
`src/polka/plan/{planModel,planWindow}.ts` + their tests and this file are touched; no `uikit/**`,
`src/polka/{start,screens}/**`, `src/polka/kit*.ts`, `src/core/**`, `src/editor/**`, `knip.json`,
`.dependency-cruiser.cjs` or `scripts/check-polka-tree.mjs` edit.

- [ ] `src/polka/plan/planModel.ts`: the editor's book → `PlanCell[]` in reading order: `Cover`, the front endpaper
      (only when endpapers are on), one cell per spread labelled by `pageLabel(i, spreadCount)`, the back endpaper
      (only when endpapers are on). A spread cell has `empty` = its own photo frames with no photo
      (`getSpreadEmptyFrameCount`) and `missing` = its painted frames whose file is missing (the relink store's
      predicate `missingAssetChecker` over the resolved spread, as the old list's badge reads it). No copy of
      the engine's logic.
- [ ] `src/polka/plan/planWindow.ts`: for a grid of cells (columns, row height, row gap) and a scroll position, the
      rows in view plus one above and one below are drawn; the window returns the drawn cell range, the drawn rows
      and the row count so the caller sizes the other cells as boxes of the same size.
- **Browser check:** none (no UI; P11b draws the plan).

## Done when

- planModel unit tests: endpapers on and off, `empty` and `missing` counts (text frames and placed photos not
  empty; a missing file counts, a found one does not), labels equal `pageLabel` (`1`, `2–3`, …, last single page).
- planWindow unit tests: top, middle and bottom of a 100-spread book; a property test: the drawn rows always cover
  every row that intersects the viewport and are never more than those rows + 2.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
