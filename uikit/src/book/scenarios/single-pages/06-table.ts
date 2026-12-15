import { SINGLE_BOOK, SINGLE_LAST } from "../../demo/singleBook"
import type { BookScenario } from "../../scenarios"

/* KS2 (Designer Spec rd-prod-w2-1 §2, rows 4–6 of the coverage table; mock-ups `81`, `81b`): a single page on the
   table. 6: page 1, the title page, with no photo frame: no picker, Shuffle and Previous off. 7: page 110, the
   closing photograph selected, its bar over it; the bar's two page thumbs, `One per page` pressed (rd-prod-w2-2
   §2); Next off. */
export const scenarios: readonly BookScenario[] = [
  { nn: 6, name: "Page 1", start: { mode: "arrange", view: "spread", spread: 0, book: SINGLE_BOOK } },
  {
    nn: 7,
    name: "Last page, photo selected",
    start: { mode: "arrange", view: "spread", spread: SINGLE_LAST, book: SINGLE_BOOK, selected: 0 },
  },
]
