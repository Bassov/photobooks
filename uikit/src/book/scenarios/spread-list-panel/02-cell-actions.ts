import { FOCUS } from "../../demo/book"
import type { BookScenario } from "../../scenarios"

/** Pages 23–24: the spread the Studio draws under the pointer in `02` (row 3, the fourth cell). */
const UNDER = 11

/* B3 rd-book-cell-actions (Designer spec rd-book 5, hand-off 4.7, `02`, `33` row 1). WB02: pages 23–24 under the
   pointer, its label row's right end `Shuffle` and "…". WB03: its menu open, 188 wide. WB05: a spread added after
   pages 11–12, `13–14  2 empty`, the pages after it counted on by two. WB07: pages 23–24 deleted, the toast with
   the photo count and `Undo`. */
export const scenarios: readonly BookScenario[] = [
  { nn: 2, name: "Spread under the pointer", start: { mode: "arrange", view: "book", spread: FOCUS, under: UNDER } },
  { nn: 3, name: "Spread menu", start: { mode: "arrange", view: "book", spread: FOCUS, menuAt: UNDER } },
  { nn: 5, name: "Spread added", start: { mode: "arrange", view: "book", spread: FOCUS, op: { kind: "add", at: 5 } } },
  {
    nn: 7,
    name: "Spread deleted",
    start: { mode: "arrange", view: "book", spread: FOCUS, op: { kind: "delete", at: UNDER } },
  },
]
