import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { itemDemo } from "../../demo/ItemDemo"

/* rd-masters M12 (Spec 5, `master-items`; hand-off 4.5, Studio `06`, `06d`, `49`): a master's items on pages 7–8
   in Design: at rest, under the pointer, a click's sentence, the item's menu, hidden with `Undo`. The right running
   head is the item the boards point at; the left page number is the one hidden (`Page number hidden on pages 7–8`). */
const start = { mode: "design", view: "spread", spread: FOCUS } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "At rest", start, demo: itemDemo() },
  { nn: 2, name: "Under the pointer", start, demo: itemDemo({ under: "head-r" }) },
  { nn: 3, name: "A click says", start, demo: itemDemo({ said: "head-r" }) },
  { nn: 4, name: "Item menu", start, demo: itemDemo({ menu: "head-r" }) },
  { nn: 8, name: "Hidden, with Undo", start, demo: itemDemo({ hide: "number-l" }) },
]
