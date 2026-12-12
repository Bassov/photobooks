import { FOCUS } from "../../demo/book"
import { heldDemo } from "../../demo/heldDemo"
import type { BookScenario } from "../../scenarios"

/* L4 demo-wait-toast (Designer Spec rd-demo-book-1 4, 7): the tray when no picture arrived. Every tile keeps its
   colour, the counts are the book's, and one toast says it with `Try again`. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 9,
    name: "Photos did not load",
    start: { mode: "arrange", view: "book", spread: FOCUS },
    demo: heldDemo({ fail: "all" }),
  },
]
