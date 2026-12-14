## Decisions

1. `Sheet` is an interface in `LayoutsSheet/sheet.ts` with the constants the sheet draws (`CHIPS`, `BACKGROUNDS`,
   limits); `demo/useSheet.ts` re-exports them and its return value is passed as a `Sheet` (structural).
2. The contact sheet's grid type is `MakingSheet` in `Making/timing.ts` (a door holding both `export *` lines would
   otherwise export `Sheet` twice); `demo/making.ts` re-exports it as `Sheet`.
3. `Save as template` off = `isDisabled` (the kit Button's `[data-disabled]` look: `--off`, `--ink-3`) plus
   `aria-disabled="true"`; no CSS added beyond §3.2.
4. The flight's print takes the tone of the photo that flies (by id), as the tile it leaves shows it.
5. No door line: T1 holds `kitBook.ts` to `BOOK_MODULES` (`check-polka-tree.mjs`, off limits; as K5).

## Touch-set & Test Plan

| File                                                        | Why                        |
| ----------------------------------------------------------- | -------------------------- |
| `uikit/src/book/LayoutsSheet/sheet.ts`                      | new: `Sheet`               |
| `uikit/src/book/LayoutsSheet/words.ts`                      | new: words                 |
| `uikit/src/book/LayoutsSheet/LayoutsSheet.tsx`              | takes `Sheet`; §3.3        |
| `uikit/src/book/LayoutsSheet/LayoutsSheet.css`              | §3.2                       |
| `uikit/src/book/Making/timing.ts`                           | new: moved timing          |
| `uikit/src/book/Making/Making.tsx`                          | `tone`, `timing.ts`        |
| `uikit/src/book/demo/useSheet.ts`                           | re-exports                 |
| `uikit/src/book/demo/custom.ts`                             | re-exports                 |
| `uikit/src/book/demo/making.ts`                             | re-exports                 |
| `uikit/src/book/demo/MakingDemo.tsx`                        | moved; passes `tone`       |
| `uikit/src/book/scenarios/book-making/01-reading.ts`        | import path                |
| `uikit/src/book/scenarios/book-making/02-sorting.ts`        | import path                |
| `uikit/src/book/scenarios/book-making/03-into-the-book.ts`  | import path                |
| `uikit/src/book/scenarios/book-making/04-reduced-motion.ts` | import path                |
| `uikit/src/demo/parts/BookPart.tsx`                         | import path                |
| `uikit/src/book/LayoutsSheet/LayoutsSheet.test.ts`          | component tests + snapshot |
| `uikit/src/book/Making/Making.test.ts`                      | component tests            |

- Tests: snapshot written from the pre-change `LayoutsSheet.tsx`; e2e: the kit's layouts-sheet, custom, templates and
  making specs pass unedited.
