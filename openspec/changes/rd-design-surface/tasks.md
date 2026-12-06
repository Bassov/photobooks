## Implementation

- [ ] 1. `design/demo/spreads.ts`, `design/demo/state.ts`: pages 7–8 (`05`) and 11–12 (`06c`), grid, master items, start state.
- [ ] 2. `GridUnder`, `MasterItem` + `MasterTag` (with `changed`), screen-pixel lines and tags.
- [ ] 3. `DesignSurface` (table gradient, paper, empty frame, text frame at rest, ARIA) and `demo/DesignDemo.tsx` in the frame's table slot.
- [ ] 4. `design/scenarios.ts`, GR01, `pages/rd-design.ts` rewritten (four features, §5 names, FH12–FH15).
- [ ] 5. `e2e/kit-next-design-surface.spec.ts`: §6 D1 checks, `Grid` off, paint once.

## Manual test scenarios

1. `/uikit/next/#/full/layout-grids-render-snap?scenario=Grid on` at 1440 × 900: grid under the photos, dashed heads with tags; `Grid` in the bar hides the grid; Ctrl + wheel zoom keeps lines 1 px and tags 17 px.
