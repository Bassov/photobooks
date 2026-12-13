## Implementation

- [x] 1. `ARRANGED_7_8` / `startSpread` / `DesignStart.arranged`; `more78.ts` removed; the demos start from `startSpread`.
- [x] 2. Scenarios needing more than the book's two frames, a text or an empty frame start `arranged`; guides and snap
      samples moved to the arranged spread's edges.
- [x] 3. `e2e/kit-next-design-sample-spread.spec.ts`: every Design scenario, no start overlap, the Title over no photo.
- [x] 4. Existing `e2e/kit-next-design-*` pins moved with the geometry (titles kept).

## Manual test scenarios

1. `/uikit/#/full/frame-selection-handles?scenario=Three frames`: six frames apart, the Title on page 8 over paper.
2. `/uikit/#/full/frame-selection-handles?scenario=Frame selected`: pages 7–8 as the book has them (05, 06).
