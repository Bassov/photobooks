## Decisions

1. `SINGLE_BOOK` keeps the `Spread` shape (spread fractions); a single page is its spread's half, drawn as the
   Spec's `pageOf` by `SpreadOnTable` `side` (KS1's `OnTable` `side`). Frames over the paper go to page fractions.
2. `bookFrom` (off limits) relabels in pairs: `BookDemo` relabels the single book after it; `paper.ts` numbers
   one page earlier when `ends === "single"`.
3. The page's bar row comes from `pageLayouts(side)`; `useLayouts` gains an optional `row`.
4. `single-pages` sits on a hidden screen in `rd-book.ts`: a listed one moves the unedited index pins.
5. UI: the kit's existing tokens and parts only, no new token; skill `ui-review` before push.

## Touch-set & Test Plan

| File                                                |
| --------------------------------------------------- |
| `uikit/src/book/demo/book.ts`                       |
| `uikit/src/book/demo/singleBook.ts`                 |
| `uikit/src/book/demo/singleBook.test.ts`            |
| `uikit/src/book/demo/pageLayouts.ts`                |
| `uikit/src/book/demo/pageLayouts.test.ts`           |
| `uikit/src/book/demo/paper.ts`                      |
| `uikit/src/book/demo/useLayouts.ts`                 |
| `uikit/src/book/demo/BookDemo.tsx`                  |
| `uikit/src/book/SpreadOnTable/SpreadOnTable.tsx`    |
| `uikit/src/pages/rd-book.ts`                        |
| `uikit/src/book/scenarios/single-pages/06-table.ts` |
| `e2e/kit-single-pages.spec.ts`                      |

- Reuse: `OnTable`, `LayoutThumb` `page` (KS1), `trayOf`, `SpreadBar`.
- Tests: unit (56 cells, labels, numbers, 89 of 91; 4.2's table ± 0.01 mm both sides; 3 × 2 → 77 × 84.5); e2e
  S1–S3 by rects; existing kit specs unedited.
