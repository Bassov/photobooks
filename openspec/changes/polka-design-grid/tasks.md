## Implementation

- [x] 1. `gridValues.ts` (+ test): map M, panel state, ops per field / source / Same / Background.
- [x] 2. `GridLayer.tsx` + `slots/Grid.tsx` (+ tests); `DesignHost` gives `<Grid />` to `Paper`'s `under`.
- [x] 3. `SpreadPanel.tsx` + `panel/slots/Spread.tsx` (+ tests), `grid.css`.
- [x] 4. Door lines `kitDesign.ts` (+ test, `DESIGN_MODULES`).
- [x] 5. `e2e/polka-design-grid.spec.ts`: G1, G2, G6, G7, I1 "Spread", layout-grids behaviours.

## Manual test scenarios

`pnpm agent manual-qa` stops at the welcome screen (header intercepts the click); evidence is the e2e below (9/9 green, with polka-design-panel 20 passed).

1. `?ui=polka&testLibrary`, open a spread, Design: cyan columns/rows under the photo; `Ctrl '` hides them. — OK: `polka-design-grid.spec.ts` G1 (rects + paint under photo / bare column), G2.
2. Panel: Grid and Background; type 3 in Columns → three columns per page; `Ctrl Z` returns. — OK: G6 Custom / no-master tests, I1 Spread.
3. Arrange Spacing Gap 9 → Design Gutter reads 9. — OK: G7.
