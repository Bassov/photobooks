import { FOCUS } from "../../demo/book"
import { makingDemo } from "../../Making/MakingDemo"
import type { BookScenario } from "../../scenarios"

/* B18 rd-book-making-fly: the photos fly from the sorted sheet into the whole book, 900 ms in (Studio `02f`,
   hand-off 4.1, spec 4.1). The still holds 1.2 s (for ever under `?hold=1`), then plays on to the finished book. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 3,
    name: "Into the book",
    start: { mode: "arrange", view: "book", spread: FOCUS },
    demo: makingDemo({ phase: "fly" }),
  },
]
