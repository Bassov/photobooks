## Implementation

- [ ] 1. `demo/drag.ts` + `demo/snap.ts`: move, size (eight handles, minimum, Shift), x-axis snap targets and catch, the still
- [ ] 2. `demo/useDrag.ts`, `useSelection` `setFrames` / `moved`, `DesignStart` `caught` / `moved`, `DesignDemo` wiring
- [ ] 3. `SnapLine`, `SnapLabel`; `DesignSurface` grabs from `DesignTable`, draws the snap and opens the caught edge
- [ ] 4. Scenarios FH03, FH04, GR03, GR06; Keys note in `pages/rd-design.ts`
- [ ] 5. `e2e/kit-next-design-move-size.spec.ts` (§6 D4)

## Manual test scenarios

1. `#/full/frame-selection-handles?scenario=Sizing, caught by a column`: magenta line and `column 3` on the hero's left edge; drag the hero and each handle; drag the left handle near column 3.
2. `#/full/layout-grids-render-snap?scenario=Snap off`: drag the left handle across column 3, no magenta.
