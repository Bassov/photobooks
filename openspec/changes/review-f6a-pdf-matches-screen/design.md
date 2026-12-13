## Decisions

1. One mapping: `adjustFilter` moves from `src/render/frameLookCss.ts` to `src/core/ops/frameLook.ts` (beside `isAdjusted`); `frameLookCss` re-exports it, so the canvas, the DOM and the PDF share one formula.
2. `rasterizePhoto(bytes, filter)` (`src/core/pdf/rasterizePhoto.ts`): `createImageBitmap` (EXIF applied) → OffscreenCanvas on white → `ctx.filter` → JPEG q 0.95. It runs inside the PDF worker (the painter's default `rasterize`), never on the main thread.
3. `embedPhotos` takes `PhotoNeed { assetId, filter? }`: each file is read once and embedded once per distinct filter (key `assetId` unadjusted, `assetId\nfilter` adjusted). Unadjusted JPEG / PNG embed as their own bytes (unchanged); an adjusted frame or a file pdf-lib rejects (WebP) goes through the rasterizer; a failed raster is `skipped: unsupported`, once per asset.
4. Rasterized images are upright (`orientation` undefined), so their aspect equals the oriented original's; the page layout keeps one aspect per asset.

## Touch-set & Test Plan

| File                                   | Why                     |
| -------------------------------------- | ----------------------- |
| `src/core/ops/frameLook.ts`            | `adjustFilter` (moved)  |
| `src/core/index.ts`                    | export                  |
| `src/render/frameLookCss.ts`           | re-export               |
| `src/core/pdf/rasterizePhoto.ts`       | new rasterizer          |
| `src/core/pdf/paintPdf.ts`             | needs, keys, embed path |
| `src/core/pdf/paintCoverPdf.ts`        | `PhotoNeed` call        |
| `src/core/pdf/rasterizePhoto.test.ts`  | unit                    |
| `src/core/pdf/paintPdf.adjust.test.ts` | unit                    |
| `e2e/pdf-matches-screen.spec.ts`       | repro                   |

- Reuse: `adjustFilter`, `isAdjusted`, the `page-painter` IIFE harness pattern.
- Unit: original bytes for unadjusted JPEG / PNG, filter passed, one read per asset, WebP raster, skip once.
- e2e (fails on main): Saturation −100 → sampled pixels R = G = B ± 2; WebP → not skipped, blue image drawn.
