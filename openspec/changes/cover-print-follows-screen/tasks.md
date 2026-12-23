## Implementation

- [ ] 1. Core `coverCropMove` + `coverPhotoRect` in the screen's terms; `kitCrop` wraps it.
- [ ] 2. `paintCoverPdf` lays, grows and turns the front photo as the screen.
- [ ] 3. Start tile draws the summary's crop.
- [ ] 4. Unit test: screen vs print over zooms, centres and turns (fails on the old rule).
- [ ] 5. e2e `polka-cover-print-crop`: quarters photo at 200 %, off centre, turned; PDF via pdf.js vs the Cover screen (fails on the old print).

## Manual test scenarios

1. A photo on the cover, zoomed in and moved to a corner, then turned: the PDF shows the same picture as the Cover screen.
