## Implementation

- [ ] 1. `extentOf` in `PhotoInFrame.tsx` + unit tests (PD10, quarter turn, flip, contain)
- [ ] 2. `book/PhotoExtent` component + CSS (pale photo in a clip-path hole, 1 px ink line)
- [ ] 3. DesignSurface: the extent first in `.pk-design-over` for the frame in Crop, styled frames on `.pk-slot-in`'s box
- [ ] 4. CropBox: the extent's `[data-crop]` press box under the frame's, one drag, `photoUnder` at the frame's middle
- [ ] 5. `e2e/kit-next-design-crop.spec.ts`: checks 1 (no corners) and 3; the old "nothing outside" pin updated

## Manual test scenarios

1. PD10 at 1440 × 900: the pale photo and its line around the hero; drag on the pale part moves the photo; click at
   (700, 500) ends Crop with the hero selected.
