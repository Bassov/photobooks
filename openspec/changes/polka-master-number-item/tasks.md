## Implementation

- [x] 1. Move `pageNumberingOf` / `formatPageNumber` to `src/core/pageNumberFormat.ts`, re-exported by `pageNumbers.ts` (`pageNumbers.test.ts` unchanged, green).
- [x] 2. `hideParentItem` accepts a page-number id; `folioOn` skips hidden or copied items (`pageNumberItem.test.ts` C5).
- [x] 3. `overrideParentFrame` on a page-number id makes the `{page}` caption copy (guards: unknown, off-page, hidden, copied, no master; `pageNumberItem.test.ts`).
- [x] 4. `resolveText` `{page}` (C6: left copy 6 → 8, right 7 → 9 after an inserted two-page spread, equal to the folio's number; format, start, side by middle).
- [x] 5. PDF test: hidden folio absent, copy prints equal to the folio (Δ 0 mm, same glyphs; `paintPdf.folioCopy.test.ts`); byte-identical property for books without folio ids.

## Manual test scenarios

N/A (engine prep, no UI; covered by unit and PDF tests).
