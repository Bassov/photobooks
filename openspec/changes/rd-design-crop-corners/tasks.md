## Implementation

- [x] 1. `sized` in `PhotoInFrame.tsx` + unit tests (`PhotoInFrame.test.ts` "sized (Designer spec rd-design-3 2.2)")
- [x] 2. `ExtentCorners` + CSS in `book/PhotoExtent` (e2e check 1 corners)
- [x] 3. `CropBox` corner drag, `data-sizing` cursor (e2e check 2)
- [x] 4. Zoom field rounding, `MOVING` words (e2e checks 1, 2)
- [x] 5. PD11–PD13 scenarios and rows; `DesignStart.fits` (e2e "PD11–PD13")
- [x] 6. Old pins: `MOVING` in `kit-next-design-crop.spec.ts`, `kit-next-book-arrange-photo.spec.ts`; check 5 `#/demo`

## Manual test scenarios

1. PD10 at 1440 × 900: four round corners on the pale extent; drag se out → Zoom 173 %, nw still; drag in → stops at
   the frame's right edge; Alt drag keeps the middle.
