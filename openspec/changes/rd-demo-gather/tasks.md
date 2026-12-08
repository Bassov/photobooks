## Implementation

- [x] 1. `book3d.ts`: pose `front` (`facing` with `ry: 0`). (29487421)
- [x] 2. `FinishDemo`: optional `onFinish(open, host)` for the bar's Finish. (29487421)
- [x] 3. `demo/Gather.tsx` + `Gather.css`: ghosts, Book3D, the sheet's open, Esc / press, teardown; `BookPart` mounts it. (29487421)
- [x] 4. `e2e/kit-next-demo-gather.spec.ts`: Done when (7 tests green; wide kit e2e 2117 passed).

## Manual test scenarios

1. `#/demo?scenario=Whole%20book`, bar's `Finish`: spreads gather into an open book that closes into the sheet.
2. The same, Esc mid-way: the sheet stands open, nothing flying.
3. From pages 7–8 in Arrange, `Finish`: the rise alone.

- OK 1: demo walk at 1440 × 900 (Playwright screenshots at 650 / 1000 / 2900 ms): 17 ghosts → open Book3D in the
  middle → the shut book travelling into the sheet → `BookSide`'s cover with crop marks; e2e test 1.
- OK 2: e2e `Esc mid-way` and `a press mid-way`. OK 3: e2e `from a spread`. (Agent manual-qa cannot drive the kit.)
