import { FOCUS } from "../../demo/book"
import { makingDemo } from "../../Making/MakingDemo"
import type { BookScenario } from "../../scenarios"

/* B17 rd-book-making: the folder being read, 23 of its 38 photos on the table in the contact sheet (Studio `02e`,
   hand-off 4.1). The still holds 1.2 s (for ever under `?hold=1`), then the making plays on. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 1,
    name: "Reading",
    start: { mode: "arrange", view: "book", spread: FOCUS },
    demo: makingDemo({ phase: "read", read: 23 }),
  },
]
