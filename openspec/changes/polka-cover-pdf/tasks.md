## Implementation

- [ ] 1. `coverDesignPdf.ts`: `designedCover` (photo / band boxes grown to the open edges, title lines, ink, spine) + unit test.
- [ ] 2. `paintCoverPdf.ts`: with `design` paint from `designedCover`; without it the same ops as main (F4 byte pin).
- [ ] 3. `paintCoverPdf.design.test.ts`: F1–F4 on the PDF content stream.
- [ ] 4. `e2e/polka-cover-pdf.spec.ts`: a `band` cover exported and opened with the design's boxes.

## Manual test scenarios

N/A: no UI changes. The e2e exports and opens the PDF.
