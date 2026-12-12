## Implementation

- [x] 1. Merge the train (B2–B10, `demo-talk`, main); fix the merged tree (`say.ts`, talk's `OAHU` line).
- [x] 2. Shelf library: drop the `salt-water` series (manifest, config, hero slug), sample series for the hundred's `s`, `creditOf` of the sample, `sets.sample`; unit tests.
- [x] 3. Components page, credits, start credits, bucket names, comments and tests: no `salt-water` / `oahu` left; remove the §2 files and their `CREDITS.md` rows.
- [x] 4. Layouts sheet `Background` sets the live spread's ground in `BookDemo`.
- [x] 5. Shelf screen's live demo holds the Thailand book.
- [x] 6. `e2e/kit-next-demo-book-clean.spec.ts`: check 8, swatch paint, Preview's cover 91 and its line, the Shelf screen's book in hand, credits row; update specs naming removed values.
- [x] 7. Retake the nine index shots with the real host (`SHOTS_KIT=next` `shots.mjs`).
- [x] 8. Train joins: `rowFor` on a spread with no photo frame once a layout is taken; earlier specs read the sample's numbers.

## Manual test scenarios

1. `#/demo`: open pages 7–8 (own ground White) in Arrange, `All layouts`, Background Cream: the pages turn cream; White brings them back. (107–108 is a full-bleed photo in the Thailand book: its ground does not show.)
   - OK: built kit (`dist/next`), 7–8: `Background #ffffff` pressed; Cream paints the right page cream around 06, White restores it (by eye on screenshots; by pixel in `kit-next-demo-book-clean`).
2. `#/screen/shelf`: the Thailand book stands in hand; `#/credits`: the Thailand row, no Oahu row.
   - OK: index shot `shelf.webp` shows `Thailand, summer 2026` in hand with cover 91; `kit-next-demo-book-clean` checks the shelf (label, line, 9 books, cover paint) and the credits row (9 rows, Thailand first). The agent manual-qa cannot drive the kit (it waits for the prod editor shell), so these are the evidence.
