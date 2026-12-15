## Decisions

1. `design/Inspector/grid.ts` takes the pure part of `demo/spreadPanel.ts`: `GridKey`, `GridSource` (the Grid
   section's prop type), `GRID_RANGES`, `clampGrid`, `gridValue`, `BACKGROUNDS`; it imports only `DesignGrid` from
   `design/types`. `demo/spreadPanel.ts` re-exports them and keeps `MASTER_GRID`, `BOOK_GRID`, the panel's state
   and its `with*` steps (they read the sample's grids).
2. `GridSection` and `BackgroundSection` already take their numbers and swatches by props; `GridSection` now
   imports `./grid`. `TextSection` already takes parts, `photos` (`From photo` rows) and `hidden` (the frame's
   lines) by props; it imports the part helpers from the pure `design/typing` (KD3) instead of `demo/typing`.
   `parts` stays optional (all five by default, a pure table, not sample data) so `masters/**` is untouched.
3. Door lines: `kitDesign.ts` may hold only `DESIGN_MODULES` lines (T1); the list is off limits, so the four lines
   are proven locally (typecheck + T6 closure) and held back, named in the PR body (KD4 precedent).

## Touch-set & Test Plan

- Files: `uikit/src/design/Inspector/grid.ts` (new), `grid.test.ts` (new), `TextSection.test.ts` (new),
  `GridSection.tsx`, `TextSection.tsx`, `uikit/src/design/demo/spreadPanel.ts`. `BackgroundSection.tsx` is
  unchanged (it imports only `ui/` and takes its swatches by props).
- Reuse: `design/types` `DesignGrid`, `design/typing` part helpers; PhotoSection.test.ts render style.
- Tests: unit — `clampGrid` / `gridValue` at both edges of every `GRID_RANGES` key; `TextSection` renders
  non-sample `photos`, `parts`, `hidden` by prop. e2e — existing `kit-next-design-inspector-spread`,
  `kit-next-design-text-inspector`, `kit-next-design-inspector-frame` run unedited.
