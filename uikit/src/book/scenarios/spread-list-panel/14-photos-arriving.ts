import { FOCUS } from "../../demo/book"
import { heldDemo, lateBut } from "../../demo/heldDemo"
import type { BookScenario } from "../../scenarios"

/* L2 demo-wait-paper (Designer Spec rd-demo-book-1 7, hand-off `74`): the whole book while its pictures are on their
   way. There: 91 (the cover) and 01–39 but the nineteen below; every other picture waits in its colour. */
const WAITING = [
  ...["05", "08", "11", "13", "15", "16", "18", "20", "22", "23"],
  ...["24", "27", "29", "30", "32", "33", "35", "36", "38"],
]
const THERE = [
  "91",
  ...Array.from({ length: 39 }, (_, i) => String(i + 1).padStart(2, "0")).filter((id) => !WAITING.includes(id)),
]

export const scenarios: readonly BookScenario[] = [
  {
    nn: 14,
    name: "Photos arriving",
    start: { mode: "arrange", view: "book", spread: FOCUS },
    demo: heldDemo({ late: lateBut(THERE) }),
  },
]
