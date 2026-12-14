## Implementation

- [x] 1. `coverDesignPdf.ts`: `designedCover` (photo / band boxes grown to the open edges, title lines, ink, spine) + unit test. Evidence: `src/core/pdf/coverDesignPdf.test.ts`, `coverDesignPdf.pbt.test.ts` (8fbaa200, 8d9ca075).
- [x] 2. `paintCoverPdf.ts`: with `design` paint from `designedCover`; without it the same ops as main (F4 byte pin). Evidence: `paintCoverPdf.design.test.ts` F4, `paintCoverPdf.test.ts` unedited (8fbaa200).
- [x] 3. `paintCoverPdf.design.test.ts`: F1–F4 on the PDF content stream. Evidence: 8 tests green (8fbaa200, 8d9ca075).
- [x] 4. `e2e/polka-cover-pdf.spec.ts`: a `band` cover exported and opened with the design's boxes. Evidence: 1 passed locally; `test:e2e:changed:quiet` OK.

## Manual test scenarios

N/A: no UI changes. The e2e exports and opens the PDF.
