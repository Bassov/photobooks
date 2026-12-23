## Decisions

1. Carry the crop, not a cropped picture: `SiteBookFacts.coverCrop?` = `coverCropOf(book)` (`coverCropMove` on the trim at the photo's turned ratio, moved out of `bookSummaryFromBook` so the Start tile and the site share it). `siteBookFacts` feeds both the written catalog entry and the polka Preview's entry, so Preview and the published page agree by construction.
2. Draw it in the kit shelf engine's `renderCover` (shelf, the reader's book and end card, the Preview all use it) as `CoverFaceView`'s `Photo` does: a `.ps-pb-cover-crop` box translated by the move and scaled by the zoom, a quarter turn on the image sized as its place turned. The engine is behind the site's closed door (`shelf/site` only), so it mirrors the few CSS lines rather than importing `uikit/src/cover`; the geometry stays `coverCropMove`'s.
3. Back compat: the field is optional; no field → the old `<img>` with object-position, same DOM. `coverOf` drops it for an entry with no picture.
4. Clip: `.ps-pb-cover-plate` / `.ps-pb-cover-top` clip only when they hold a crop box (`:has`), so uncropped paint is unchanged.

## Touch-set & Test Plan

| File                                     | Why                                                     |
| ---------------------------------------- | ------------------------------------------------------- |
| `src/project/bookSummary.ts`             | `coverCropOf(book)`, shared by the summary and the site |
| `src/site/siteInput.ts`                  | `SiteBookFacts.coverCrop?`                              |
| `src/site/siteModel.ts`                  | `siteBookFacts` writes it                               |
| `src/shelf/model/kitShape.ts`            | kit `Cover.crop?` by shape                              |
| `src/shelf/model/coverOf.ts`             | entry → kit cover crop                                  |
| `uikit/src/shelf/site/engine.ts`         | `renderCover` draws the crop                            |
| `uikit/src/shelf/site/engine.css`        | crop box, clip of plate/top                             |
| `uikit/src/shelf/site/engine.test.ts`    | renderCover crop DOM                                    |
| `src/site/siteModel.book.test.ts`        | facts carry / omit the crop                             |
| `src/shelf/model/shelfData.test.ts`      | coverOf carries / omits it                              |
| `e2e/fixtures/coverQuarters.ts`          | quarters photo + Cover screen crop, shared              |
| `e2e/polka-cover-print-crop.spec.ts`     | uses the shared fixture                                 |
| `e2e/polka-published-cover-crop.spec.ts` | Preview / shelf paint, book page, older site            |

- Reuse: `coverCropMove`, `pixelsAt`, `polkaPublish` fixtures.
- Tests: unit above; e2e paint parity with the Cover screen; fails with the fix reverted.
