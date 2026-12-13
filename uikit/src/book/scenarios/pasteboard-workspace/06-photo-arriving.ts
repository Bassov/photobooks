import { FOCUS } from "../../demo/book"
import { heldDemo } from "../../demo/heldDemo"
import type { BookScenario } from "../../scenarios"

/* L2 demo-wait-paper (Designer Spec rd-demo-book-1 7, hand-off `75`): pages 7–8 on the table with 05 on its way. Its
   frame is its colour; the paper, the page numbers, the pager, the tray and its counts are drawn at once. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 6,
    name: "A photo arriving",
    start: { mode: "arrange", view: "spread", spread: FOCUS },
    demo: heldDemo({ late: ["05"] }),
  },
]
