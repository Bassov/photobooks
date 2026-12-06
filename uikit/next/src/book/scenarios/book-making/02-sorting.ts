import { FOCUS } from "../../demo/book"
import { makingDemo } from "../../Making/MakingDemo"
import type { BookScenario } from "../../scenarios"

/* B17 rd-book-making: the 38 photos change places into date order, each half-way to its new cell, with
   `Sorted by date taken` (hand-off 4.1, spec 4.1). The still holds 1.2 s (for ever under `?hold=1`). */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 2,
    name: "Sorting",
    start: { mode: "arrange", view: "book", spread: FOCUS },
    demo: makingDemo({ phase: "sort" }),
  },
]
