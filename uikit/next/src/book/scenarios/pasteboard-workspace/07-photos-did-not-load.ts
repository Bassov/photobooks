import { FOCUS } from "../../demo/book"
import { heldDemo } from "../../demo/heldDemo"
import type { BookScenario } from "../../scenarios"

/* L4 demo-wait-toast (Designer Spec rd-demo-book-1 4, 7): pages 7–8 on the table with 05 and 06 that did not
   arrive. Their frames keep their colour, a selected one keeps its ring, photo bar and crop; one toast says it. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 7,
    name: "Photos did not load",
    start: { mode: "arrange", view: "spread", spread: FOCUS },
    demo: heldDemo({ fail: ["05", "06"] }),
  },
]
