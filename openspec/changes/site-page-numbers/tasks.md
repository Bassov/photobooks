## Implementation

- [x] 1. Kit: `Book.singleEnds`, `spreadPages` / `pagesTotal`; `viewLabel` and the reader's counter read them (`uikit/src/shelf/site/book3d.pages.test.ts`, f698d710).
- [x] 2. Product: `bookOf` sets `singleEnds` (`src/shelf/model/bookOf.test.ts`, "a book of 4 / 20 pages", 3 failed with main's sources; f698d710).
- [x] 3. e2e `e2e/site-page-numbers.spec.ts` (2 passed): `#p6` → `6–7 / 20`, `#p1` → `1 / 20`, `#p20` → `20 / 20`; at 390 px `1`, `6`, `20` of `20` (f698d710).

## Manual test scenarios

Playwright walk (scratch spec, DOM text read, no screenshots kept):

1. Editor `/?testLibrary` (4 pages) at 1440 × 900. Seen: the pager reads `1 / 4 | 2–3 / 4 | 4 / 4`. In Preview, after Open the book, the strip reads `Title | 1 | 2–3 | 4 | End` and the counter steps `1 / 4`, `2–3 / 4`, `4 / 4`, the same as the editor.
2. The same at 390 × 844. Seen: the editor pager reads `1 / 4 | 2–3 / 4 | 4 / 4`; the Preview strip is the same and the counter reads `1 / 4`, `2–3 / 4`, `4 / 4` (this book's middle spread is shown whole).
3. Published site `/site.html?book=alps` (20 pages). Seen at 1440: `#p6` → `6–7 / 20`, `#p1` → `1 / 20`, `#p20` → `20 / 20`; the strip reads 1, 2–3 … 18–19, 20. Seen at 390: `1 / 20`, `6 / 20`, `20 / 20`.
