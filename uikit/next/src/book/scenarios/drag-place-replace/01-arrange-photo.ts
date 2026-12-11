import { BOOK, FOCUS } from "../../demo/book"
import { layoutById } from "../../demo/layouts"
import { HERO_GRID } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* B8: DP01 the spread just added (13–14, one empty frame a page) on the table; DP02 pages 7–8 with their photos,
   nothing selected (`03`). A click on a photo selects it. DP01's book has 13–14 as the new spread: `One per page`,
   both frames empty. DP02 is R2 (rd-demo-book 4): the one edit `Hero + grid` pressed on 7–8 (`HERO_GRID`). */
const ADDED = {
  ...BOOK,
  spreads: BOOK.spreads.map((x, i) =>
    i === 6 ? { pages: x.pages, layout: layoutById("one-per-page"), photos: [null, null] } : x,
  ),
}

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Empty frames", start: { mode: "arrange", view: "spread", spread: 6, book: ADDED } },
  { nn: 2, name: "Photos placed", start: { mode: "arrange", view: "spread", spread: FOCUS, book: HERO_GRID } },
]
