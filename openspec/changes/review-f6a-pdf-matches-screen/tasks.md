## Implementation

- [x] 1. Move `adjustFilter` to `src/core/ops/frameLook.ts`; `frameLookCss` re-exports it (`src/render/frameLookCss.test.ts` green)
- [x] 2. `rasterizePhoto` in the PDF worker path (`src/core/pdf/rasterizePhoto.test.ts`)
- [x] 3. `embedPhotos` per `PhotoNeed`: adjusted / non-embeddable photos rasterized, unadjusted JPEG / PNG original bytes (`src/core/pdf/paintPdf.adjust.test.ts`)
- [x] 4. e2e repro `e2e/pdf-matches-screen.spec.ts`: both tests fail on main (red 220,40,30 printed; WebP `skipped: unsupported`), pass on the branch

## Manual test scenarios

N/A: no UI change; the PDF painter path is covered in a real Chromium page by `e2e/pdf-matches-screen.spec.ts`.
