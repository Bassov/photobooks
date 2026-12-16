## Implementation

- [ ] 1. `gridValues.ts` (+ test): map M, panel state, ops per field / source / Same / Background.
- [ ] 2. `GridLayer.tsx` + `slots/Grid.tsx` (+ tests); `DesignHost` gives `<Grid />` to `Paper`'s `under`.
- [ ] 3. `SpreadPanel.tsx` + `panel/slots/Spread.tsx` (+ tests), `grid.css`.
- [ ] 4. Door lines `kitDesign.ts` (+ test, `DESIGN_MODULES`).
- [ ] 5. `e2e/polka-design-grid.spec.ts`: G1, G2, G6, G7, I1 "Spread", layout-grids behaviours.

## Manual test scenarios

1. `?ui=polka&testLibrary`, open a spread, Design: cyan columns/rows under the photo; `Ctrl '` hides them.
2. Panel: Grid and Background; type 3 in Columns → three columns per page; `Ctrl Z` returns.
3. Arrange Spacing Gap 9 → Design Gutter reads 9.
