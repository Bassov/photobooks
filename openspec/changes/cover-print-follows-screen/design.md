## Decisions

1. One rule in core (`pdfGeometry.ts`, zod-free): `coverCropMove(trim, crop, ratio)` is today's `kitCrop` math (zoom %, move in fractions of the place, turns, held to the kit's reach); `kitCrop` wraps it, so the screen is unchanged.
2. `coverPhotoRect(box, aspect, move, bleedBox)` is the kit's CSS in mm: cover fit in the place turned, zoom about its middle, moved by `x · width`, `y · height`; the turned photo's box and its turns. The PDF lays it in the place the screen draws (trim front, or the design's `box`, not the wrapped box), grows it about the middle by the least k ≥ 1 that covers wrap + bleed, and turns it in its matrix. Straighten / flips: not settable on a cover, ignored by screen and print.
3. Start tile: the summary carries `coverCrop` (`coverCropMove`), drawn as the kit crop, focus in the middle.

## Touch-set & Test Plan

| File                                   | Why                   |
| -------------------------------------- | --------------------- |
| `src/core/pdf/pdfGeometry.ts`          | the rule              |
| `src/core/pdf/paintCoverPdf.ts`        | print uses it         |
| `src/polka/cover/coverModel.ts`        | screen uses it        |
| `src/render/CoverView.tsx`             | own anchor            |
| `src/project/bookSummary.ts`           | `coverCrop`           |
| `src/project/types.ts`                 | `coverCrop`           |
| `src/polka/start/TileCover.tsx`        | tile crop             |
| `src/core/pdf/pdfGeometry.test.ts`     | screen vs print       |
| `src/core/pdf/pdfGeometry.pbt.test.ts` | cover, bleed          |
| `src/core/pdf/paintCoverPdf.test.ts`   | turn in matrix        |
| `src/project/bookSummary.test.ts`      | `coverCrop`           |
| `src/polka/start/TileCover.test.tsx`   | tile crop             |
| `e2e/polka-cover-print-crop.spec.ts`   | PDF vs screen colours |

- Tests: the unit test models the kit's CSS chain on image points over zooms, centres, turns; it and the e2e (quarters photo, pdf.js) fail on the old code.
