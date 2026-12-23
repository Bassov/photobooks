## Implementation

- [x] 1. Core `coverCropMove` + `coverPhotoRect` in the screen's terms; `kitCrop` wraps it (`src/core/pdf/pdfGeometry.test.ts`, `pdfGeometry.pbt.test.ts`).
- [x] 2. `paintCoverPdf` lays, grows and turns the front photo as the screen (`src/polka/cover/coverPrintCrop.parity.test.ts`).
- [x] 3. Start tile draws the summary's crop (`src/polka/start/TileCover.test.tsx`, `src/project/bookSummary.cover.test.ts`).
- [x] 4. Unit test: screen vs print over zooms, centres and turns (`coverPrintCrop.parity.test.ts`: 3/3 red with main's `pdfGeometry.ts` + `paintCoverPdf.ts`).
- [x] 5. e2e `polka-cover-print-crop`: quarters photo at 200 %, off centre, turned; PDF via pdf.js vs the Cover screen (`e2e/polka-cover-print-crop.spec.ts`: red on main's print, green on the fix).

## Manual test scenarios

1. A photo on the cover, zoomed in and moved to a corner, then turned: the PDF shows the same picture as the Cover screen.
   - problem (harness entry, not reached): `pnpm agent manual-qa` times out on the old welcome screen's `start-session` (header intercepts the pointer; inherited from main).
   - OK (e2e `e2e/polka-cover-print-crop.spec.ts`): turned once in the Polka bar, 200 %, dragged off its middle; the saved cover PDF drawn by pdf.js has the screen's quarter at every probe spot; the rendered sheet read by eye shows the turned photo (green | red over blue | yellow), split off centre.
