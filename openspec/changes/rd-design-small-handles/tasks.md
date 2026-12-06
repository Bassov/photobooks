## Implementation

- [x] 1. `demo/selection.ts`: the sets of rd-masters-1 3.1; the old hit rule goes (`kit-next-design-small-frames.spec.ts` FH16, FH17)
- [x] 2. `Handles` (`set?`, `data-handles`, offsets, whole 15 × 15 hits) and `Handles.css` (same spec, `expectSet`, `expectBodyFree`)
- [x] 3. Hold the set during a sizing drag: `useDrag` → `DesignDemo` → `DesignSurface` → `Handles` (spec `D4 A sizing drag holds…`)
- [x] 4. Scenarios FH16, FH17 in `16-small-frames.ts`; nn 16 out of `01-select.ts`; the page's two notes (kit qa:quick 63/63)
- [x] 5. `e2e/kit-next-design-small-frames.spec.ts`; the `rd-design-1 D3` block deleted; move-size spec's scenario name (kit-next e2e 404 passed)

## Manual test scenarios

1. `Small frame, four corners` at 1440 × 900: four handles outside the corners, the middle moves the frame.
2. `One short side`: four handles at the sides; Ctrl + until eight; Ctrl 0 back to four.
3. `Frame selected`: drag `se` small: eight while held, four after release.
