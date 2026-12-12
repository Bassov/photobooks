import { FOCUS } from "../../demo/book"
import { heldDemo } from "../../demo/heldDemo"
import type { BookScenario } from "../../scenarios"

/* L4 demo-wait-toast (Designer Spec rd-demo-book-1 4, 7, hand-off `77`): the whole book with no network. No picture
   arrived; every cell keeps its colour, `88 of 91 placed` stands, and one toast says it with `Try again`. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 15,
    name: "Photos did not load",
    start: { mode: "arrange", view: "book", spread: FOCUS },
    demo: heldDemo({ fail: "all" }),
  },
]
