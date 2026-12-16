## Decisions

1. Kit gap: `PhotoInFrame`/`PhotoExtent` fail T6 through `paperSrc`; `CropHost` draws their look in `po-crop-*`
   classes with the kit's values (`--ink`, `--surface` tokens, `--pk-px` lengths); no `uikit/` edit.
2. Geometry is the engine's: `cropModel.extentOf` reads the resolved item (crop window, quarter turns, straighten)
   exactly as `PaperPhoto` / `turnedPhotoStyle` lay the image out, so line, corners and pale photo share one box.
3. Pale photo = `PaperPhoto` (paper's picture address, same decoded image) at opacity 0.3, clipped by an evenodd
   hole on the frame box, as the kit's `.pk-extent-pale`.
4. Gestures: drag → `panCrop`; corner → `scaleCrop` (fill), stopped at 400 %; wheel → kit `wheelZoom`. Each
   press-to-release (and each wheel burst) dispatches `setCrop` with one fresh key, label `Crop photo`; an unchanged
   crop dispatches nothing (C5). The hand held: presses stay the camera's.
5. Security: no new blob or object URL; the pale photo reuses the paper's picture address. A wheel over the
   frame is the photo's (`preventDefault`), past it the page's; no page scroll. `ui-review` runs before push.
6. A click on the pale photo off the frame stops there (keeps the pick); a click on the frame bubbles (double click
   still opens the caption).

## Touch-set & Test Plan

- Files: `src/polka/editor/spread/cropModel.ts`, `CropHost.tsx`, `spread.css`, `SpreadHost.tsx`; tests
  `cropModel.test.ts`, `CropHost.test.tsx`; `e2e/polka-crop.spec.ts`.
- Reuse: `cropMath.ts`, `core` `COVER_CROP`, `paper/PaperPhoto`, `kitFrame` `ZOOM_MIN/MAX`, `photoActions.photoZoom`.
- Tests: unit (extent vs `imageCropBox`, pan/size/wheel limits, PBT extent round trip); e2e C1–C6 at 1440 × 900
  and 1024 × 768, paint checks for C1/C2.
