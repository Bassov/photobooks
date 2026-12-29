## Decisions

1. The kit's `Book` gets an optional `singleEnds` flag (first and last spread are single pages) and does not carry ready-made labels. The kit computes the numbers itself, so a book that is not opened yet (`views` only) gets them too.
2. One kit helper, `spreadPages(book, i)` → `{ L, R }` (0 means that side has no page), plus `pagesTotal(book)`. `viewLabel`, the counter (whole spread or one side on a phone) and the strip and grid all read it. When the flag is unset the numbers are as before (two pages a spread).
3. The product sets `singleEnds: true` in `bookOf` (`kitShape.ts` mirrors the field). The opened book spreads the shelved one, so the flag carries over.

## Touch-set & Test Plan

| File                                        | Why                                                                  |
| ------------------------------------------- | -------------------------------------------------------------------- |
| `uikit/src/shelf/site/engine.ts`            | `Book.singleEnds`                                                    |
| `uikit/src/shelf/site/book3d.ts`            | `spreadPages`, `pagesTotal`, `viewLabel`                             |
| `uikit/src/shelf/site/reader.ts`            | the counter reads them                                               |
| `src/shelf/model/bookOf.ts`                 | the product sets the flag                                            |
| `src/shelf/model/kitShape.ts`               | the field mirrored                                                   |
| `src/shelf/model/bookOf.test.ts`            | 4 and 20 pages: counter, strip and All pages vs `pageLabel`; total   |
| `uikit/src/shelf/site/book3d.pages.test.ts` | sample books keep their numbers; single ends                         |
| `e2e/site-page-numbers.spec.ts`             | `#p6`, first and last page, 390 px one-page counter, counter painted |

- Reuse: `pageLabel` / `pagesOf` / `spreadsForPages` (`src/core/pages.ts`) in the tests.
