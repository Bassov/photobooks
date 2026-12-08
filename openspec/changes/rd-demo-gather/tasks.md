## Implementation

- [ ] 1. `book3d.ts`: pose `front` (`facing` with `ry: 0`).
- [ ] 2. `FinishDemo`: optional `onFinish(open, host)` for the bar's Finish.
- [ ] 3. `demo/Gather.tsx` + `Gather.css`: ghosts, Book3D, the sheet's open, Esc / press, teardown; `BookPart` mounts it.
- [ ] 4. `e2e/kit-next-demo-gather.spec.ts`: Done when.

## Manual test scenarios

1. `#/demo?scenario=Whole%20book`, bar's `Finish`: spreads gather into an open book that closes into the sheet.
2. The same, Esc mid-way: the sheet stands open, nothing flying.
3. From pages 7–8 in Arrange, `Finish`: the rise alone.
