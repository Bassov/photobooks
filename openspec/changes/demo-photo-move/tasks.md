## Implementation

- [x] 1. `Crop` optional fields, `clampCrop` keeps them, `SlotPhoto` draws focus / flips / adjust / straighten.
- [x] 2. `panned`, `wheelZoom`, `photoUnder` + unit tests (spec 4 B1 numbers) — `PhotoInFrame.test.ts`.
- [x] 3. Arrange: `PhotoInFrame` move via `panned`, wheel zoom on the ring; bar Zoom double click → 100 %.
- [x] 4. Design: `dragged` / `wheeled` / `CropBox` use them.
- [x] 5. `e2e/kit-next-demo-fix-photo-move.spec.ts`.

## Manual test scenarios

1. `#/demo?scenario=Spread`: select a photo, drag it sideways at 100 %, wheel, double click the bar's Zoom. OK
   (agent manual-qa cannot drive the kit; covered by `e2e/kit-next-demo-fix-photo-move.spec.ts` Arrange, paint).
2. `#/demo?scenario=Design`: double click the hero, drag it at 100 %. OK (same spec, Design, paint).
