## Implementation

- [x] 1. `demo/drag.ts` + `demo/snap.ts`: move, size (eight handles, minimum, Shift), x-axis snap targets and catch, the still (e256f325; e2e `each of the eight handles sizes`, `the left handle dragged within 6 px of column 3`)
- [x] 2. `demo/useDrag.ts`, `useSelection` `setFrames` / `moved`, `DesignStart` `caught` / `moved`, `DesignDemo` wiring (e256f325; e2e `a drag moves the hero after 3 px`, `Esc while dragging`)
- [x] 3. `SnapLine`, `SnapLabel`; `DesignSurface` grabs from `DesignTable`, draws the snap and opens the caught edge (e256f325; e2e FH03 paint)
- [x] 4. Scenarios FH03, FH04, GR03, GR06; Keys note in `pages/rd-design.ts` (e256f325; e2e FH04, GR03, GR06)
- [x] 5. `e2e/kit-next-design-move-size.spec.ts` (§6 D4): 9 tests green

## Manual test scenarios

1. `#/full/frame-selection-handles?scenario=Sizing, caught by a column`: magenta line and `column 3` on the hero's left edge; drag the hero and each handle; drag the left handle near column 3.
2. `#/full/layout-grids-render-snap?scenario=Snap off`: drag the left handle across column 3, no magenta.

- OK 1: clipped screenshot of the still matches `05` (line, open left edge, `column 3`); drags driven by `e2e/kit-next-design-move-size.spec.ts` (9/9).
- OK 2: GR06 test, DOM + paint probe, no magenta.
- Harness: `pnpm agent manual-qa` cannot drive the kit (waits for the product editor shell); kit `uikit:qa:quick` 63/63 instead.
