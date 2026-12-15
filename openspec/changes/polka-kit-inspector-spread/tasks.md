## Implementation

- [ ] 1. New `uikit/src/design/Inspector/grid.ts` (pure part of `demo/spreadPanel.ts`); the demo file re-exports.
- [ ] 2. `GridSection.tsx` imports `./grid`; `TextSection.tsx` imports `../typing`; no section imports `design/demo/`.
- [ ] 3. Unit tests: `grid.test.ts` (edges of every `GRID_RANGES` key), `TextSection.test.ts` (non-sample props).
- [ ] 4. Door lines for `grid` and the three sections proven locally and held back (PR body).

## Manual test scenarios

N/A: kit-only refactor with no pixel or behaviour change; the kit design e2e specs run unedited.
