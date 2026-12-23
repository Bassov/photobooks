## Implementation

- [x] 1. e2e reproduces: two drags of Zoom, one Ctrl Z, on the cover and an endpaper (`e2e/polka-zoom-undo-steps.spec.ts`; fails with the hosts reverted).
- [x] 2. `useStepPerPress`: a press or a key on a bar starts a new step (`useStepPerPress.test.tsx`).
- [x] 3. Cover and endpaper bars release the gesture on a press (`CoverPhotoHost.tsx`, `EndpaperScreen.tsx`).
- [x] 4. Frame bar: `zoomPhoto` takes a key per press (`PhotoBarHost.test.tsx`, `photoActions.test.ts`).

## Manual test scenarios

1. Cover: select the photo, drag Zoom twice, Ctrl Z: the first drag's zoom; Ctrl Z again: 100 %.
2. Endpaper: the same on the front endpaper's photo.
3. A photo in a frame: Zoom on its bar twice, Ctrl Z: the first zoom.
