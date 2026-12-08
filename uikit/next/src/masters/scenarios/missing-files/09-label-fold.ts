import { BOOK, FOCUS } from "../../../book/demo/book"
import { withMissing } from "../../../book/demo/missing"
import type { BookScenario } from "../../../book/scenarios"
import { LONG_AT, LONG_BOOK, LONG_MASTERS, LONG_PAGES } from "../../demo/longBook"
import { tagsOf } from "../../demo/state"
import { tagEditDemo } from "../../demo/EditDemo"

/* M7 rd-masters-label-fold (Designer spec rd-masters 4.3, 5, 6 M7; hand-off 4.3, Studio `48`): a spread's label in
   Design, listed on rd-book's `missing-files` page (`pages/rd-book.ts`). MF09: the sample book with the file of the
   second photo on pages 7–8 gone, pages 7–8 under the pointer at 1440: `Shuffle`, "…" and the tag take the right
   end (120), the quiet count steps out, the warning stays in full. MF10: the 120-page book (`longBook.ts`), pages
   109–110 with two files gone under the pointer in a window of 1280 × 800: the warning folds to its triangle, which
   says the book's opening line under the pointer. The books come marked, so no opening toast covers the grid. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 9,
    name: "Label in Design",
    start: { mode: "design", view: "book", spread: FOCUS, book: withMissing(BOOK, ["09"]), under: FOCUS, tags: tagsOf() },
    demo: tagEditDemo(),
  },
  {
    nn: 10,
    name: "Three digits, narrow cell",
    start: {
      mode: "design",
      view: "book",
      spread: FOCUS,
      book: LONG_BOOK,
      under: LONG_AT,
      window: { width: 1280, height: 800 },
      tags: tagsOf(LONG_MASTERS),
    },
    demo: tagEditDemo({ of: LONG_MASTERS, reveal: LONG_PAGES }),
  },
]
