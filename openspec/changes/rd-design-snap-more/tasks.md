## Implementation

- [ ] 1. `demo/snap.ts`: two axes, `guide` kind, lying line, equal gaps, stills
- [ ] 2. `useDrag` + `DesignDemo`: guides in, Y catch on move and size, gaps on move
- [ ] 3. `SnapLine` lying axis, `SnapLabel` sides, new `GapMeasure`; `DesignSurface` draws them
- [ ] 4. Scenarios GR04 `Snap on a guide`, GR05 `Equal gaps`
- [ ] 5. `e2e/kit-next-design-snap-more.spec.ts`

## Manual test scenarios

1. GR04 at 1440 × 900: `guide` label left of the lying line; drag the frame off and back to the guide.
2. GR05: two measures, one label; drag the left frame away and back.
