import { FOCUS } from "../../demo/book"
import { heldDemo, lateBut } from "../../demo/heldDemo"
import type { BookScenario } from "../../scenarios"

/* L2 demo-wait-paper (Designer Spec rd-demo-book-1 7, hand-off `74`): the tray while its pictures are on their way.
   88, 89, 01, 02 and 04 are there; every other picture waits in its colour for as long as the page is open. */
const start = { mode: "arrange", view: "book", spread: FOCUS } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 8, name: "Photos arriving", start, demo: heldDemo({ late: lateBut(["88", "89", "01", "02", "04"]) }) },
]
