## Implementation

- [x] 1. `extentOf` in `PhotoInFrame.tsx` + unit tests (PD10, quarter turn, flip, contain) — `PhotoInFrame.test.ts` "extentOf (Designer spec rd-design-3 2.1)"
- [x] 2. `book/PhotoExtent` component + CSS (pale photo in a clip-path hole, 1 px ink line) — `PhotoExtent.tsx`, `.css`
- [x] 3. DesignSurface: the extent first in `.pk-design-over` for the frame in Crop, styled frames on `.pk-slot-in`'s box — e2e check 1
- [x] 4. CropBox: the extent's press box inside the frame's `[data-crop]` box, one drag, `photoUnder` at the frame's middle, wheel on the frame's box only — e2e check 3
- [x] 5. `e2e/kit-next-design-crop.spec.ts`: checks 1 (no corners) and 3; the old "nothing outside" pin updated — 8/8 green

## Manual test scenarios

1. PD10 at 1440 × 900: the pale photo and its line around the hero; drag on the pale part moves the photo; click at
   (700, 500) ends Crop with the hero selected.
   - OK (e2e paint walk; agent manual-qa cannot drive the kit): `.pk-extent-photo` 419.75 × 279.92 at (134.62, 201.71),
     paint at (180, 215) and (300, 450) differs from after Esc, frame inside unchanged; pale drag +20 px moves photo
     and extent 20 px; (700, 500) ends Crop, layer and press box gone in the same frame.
