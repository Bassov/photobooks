## Implementation

- [ ] 1. `spread/cropModel.ts` + `cropModel.test.ts`: extent, drag, corner, wheel over the engine's crop.
- [ ] 2. `spread/CropHost.tsx` + `CropHost.test.tsx` + `spread.css`: ring, pale photo, line, corners, one step per
      gesture.
- [ ] 3. `spread/SpreadHost.tsx`: mount `CropHost` over the paper while a photo is picked.
- [ ] 4. `e2e/polka-crop.spec.ts`: C1–C6 at 1440 × 900 and 1024 × 768.

## Manual test scenarios

1. Open a spread with photos, click a photo: ring, pale photo past the frame, four corners.
2. Drag the photo, Ctrl Z: one step back, still picked; drag a corner: the bar's zoom follows.
3. Wheel over the photo zooms; over the pale part the page's.
