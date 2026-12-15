## Implementation

- [x] 1. `pageLayouts.ts` + test: `pageLayouts(side)`, `PAGE_TEMPLATES`, `pageContactSheet`, `PAGE_OWN`
      (`pageLayouts.test.ts`, 6 tests).
- [x] 2. `book.ts` `ends`; `singleBook.ts` + test (`SINGLE_BOOK`, `label`, `named`, `pagerWords`, `sideOf`,
      `singleFrom`, `onPage`, `pageRow`); `paper.ts` numbers one page earlier (`singleBook.test.ts`, 12 tests).
- [x] 3. `SpreadOnTable` `side`; `BookDemo` (relabel, side, pager words, page row and picker, frames on the page,
      ←/→ on the single book); `useLayouts` `row` (e2e S1–S3).
- [x] 4. `rd-book.ts` hidden screen `single-pages`; `scenarios/single-pages/06-table.ts` (6, 7).
- [x] 5. `e2e/kit-single-pages.spec.ts` S1–S3 (3 passed).

## Manual test scenarios

1. `#/full/single-pages?scenario=Page%201`: page 1 on the right half, no picker, Shuffle and Previous off.
2. `Last page, photo selected`: page 110 on the left half, photo bar over the photo, two page thumbs; → does
   nothing, ← opens 108–109.
