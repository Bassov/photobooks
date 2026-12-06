import { BOOK } from "../../demo/book"
import { layoutById } from "../../demo/layouts"
import type { BookScenario } from "../../scenarios"

/* B8: DP01 the spread just added (13–14, one empty frame a page) on the table; DP02 pages 7–8 with their photos,
   nothing selected (`03`). A click on a photo selects it. Since B2 the sample book's spreads are planned, so
   DP01's book has 13–14 as the new spread: `One per page`, both frames empty. */
const ADDED = {
  ...BOOK,
  spreads: BOOK.spreads.map((x, i) =>
    i === 6 ? { pages: x.pages, layout: layoutById("one-per-page"), photos: [null, null] } : x,
  ),
}

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Empty frames", start: { mode: "arrange", view: "spread", spread: 6, book: ADDED } },
  { nn: 2, name: "Photos placed", start: { mode: "arrange", view: "spread", spread: 3 } },
]
