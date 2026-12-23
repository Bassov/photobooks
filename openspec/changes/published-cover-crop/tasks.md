## Implementation

- [x] 1. `coverCropOf(book)` in `bookSummary.ts`; `siteBookFacts` writes `coverCrop` (siteModel.book.test.ts)
- [x] 2. `coverOf` passes the crop to the kit cover (shelfData.test.ts D5)
- [x] 3. `renderCover` draws the crop box and the turn on designs A, B, D (engine.test.ts "renderCover: the front photo's crop")
- [x] 4. e2e `polka-published-cover-crop.spec.ts`: Preview and shelf paint as the Cover screen, book page covers, older site as placed; shared `e2e/fixtures/coverQuarters.ts`

## Manual test scenarios

1. A cropped (turned, zoomed, moved) cover: the Cover screen, the Preview and the published shelf side by side show the same part of the photo.
   - manual-qa: problem — expected editor-shell visible / observed missing (the tool stops at the welcome screen; it cannot make a library book). Evidence: `e2e/polka-published-cover-crop.spec.ts` (paint parity of the Cover screen with the Preview and the published shelf, passed ×3 with `--repeat-each=3`; fails with the fix reverted).
