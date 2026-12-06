## Implementation

- [x] 1. `demo/snap.ts`: two axes, `guide` kind, lying line, equal gaps, stills (195a723b)
- [x] 2. `useDrag` + `DesignDemo`: guides in, Y catch on move and size, gaps on move (195a723b)
- [x] 3. `SnapLine` lying axis, `SnapLabel` sides, new `GapMeasure`; `DesignSurface` draws them (195a723b)
- [x] 4. Scenarios GR04 `Snap on a guide`, GR05 `Equal gaps` (195a723b)
- [x] 5. `e2e/kit-next-design-snap-more.spec.ts` (4 passed; all 48 `kit-next-*` specs, 403 passed)

## Manual test scenarios

1. GR04 at 1440 × 900: `guide` label left of the lying line; drag the frame off and back to the guide.
2. GR05: two measures, one label; drag the left frame away and back.

OK (kit-only: `pnpm agent manual-qa` drives the product editor, not `/uikit/next/`): both scenarios walked by `e2e/kit-next-design-snap-more.spec.ts` (stills, live drags, Guides off) and `pnpm uikit:qa:quick` 63 passed, 0 console errors.
