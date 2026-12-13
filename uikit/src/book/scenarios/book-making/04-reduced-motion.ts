import { FOCUS } from "../../demo/book"
import { makingDemo } from "../../Making/MakingDemo"
import type { BookScenario } from "../../scenarios"

/* B18 rd-book-making-fly: the reduced path whatever the system says (hand-off 4.1, spec 4.1): nothing flies, the
   sorted sheet cross-fades to the whole book in 240 ms. The sheet is the still (1.2 s; for ever under `?hold=1`). */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 4,
    name: "Reduced motion",
    start: { mode: "arrange", view: "book", spread: FOCUS },
    demo: makingDemo({ phase: "fly", reduced: true }),
  },
]
