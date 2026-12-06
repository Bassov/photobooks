## Implementation

- [x] 1. `design/demo/spreads.ts`, `design/demo/state.ts`: pages 7–8 (`05`) and 11–12 (`06c`), grid, master items, start state. (6dd27ba8)
- [x] 2. `GridUnder`, `MasterItem` + `MasterTag` (with `changed`), screen-pixel lines and tags. (6dd27ba8; e2e zoom check)
- [x] 3. `DesignSurface` (table gradient, paper, empty frame, text frame at rest, ARIA) and `demo/DesignDemo.tsx` in the frame's table slot. (6dd27ba8)
- [x] 4. `design/scenarios.ts`, GR01, `pages/rd-design.ts` rewritten (four features, §5 names, FH12–FH15). (6dd27ba8; `kit-next-index` green)
- [x] 5. `e2e/kit-next-design-surface.spec.ts`: §6 D1 checks, `Grid` off, paint once. (3 passed)

## Manual test scenarios

1. `/uikit/next/#/full/layout-grids-render-snap?scenario=Grid on` at 1440 × 900: grid under the photos, dashed heads with tags; `Grid` in the bar hides the grid; Ctrl + wheel zoom keeps lines 1 px and tags 17 px.

OK: kit-only change; `pnpm agent manual-qa` drives the product editor, not the kit, so the walk is the 1440 × 900 screenshot of GR01 (spread 1056 × 396 at 42, 223, grid under the photos, tags `from master A`, `A`, `A`, matches Studio `05` without rulers and selection) plus `e2e/kit-next-design-surface.spec.ts` (Grid switch, Ctrl + zoom 108 % keeps tag 17 × 18 and row line 1 px).
