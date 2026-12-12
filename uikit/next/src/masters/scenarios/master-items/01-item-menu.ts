import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { FRAMES_05_AS_06 as frames } from "../../demo/heads"
import { itemDemo } from "../../demo/ItemDemo"

/* rd-masters M12 (Spec 5, `master-items`; hand-off 4.5, Studio `06`, `06d`, `49`): a master's items on pages 7–8
   in Design: at rest, under the pointer, a click's sentence, the item's menu, hidden with `Undo`. The right running
   head is the item the boards point at; the left page number is the one hidden (`Page number hidden on pages 7–8`).
   R2 (Designer Spec rd-demo-book 4, the scenario's edit): photo 05's frame set to 06's size from page 7's
   middle (`FRAMES_05_AS_06`), so page 7's items lie on paper. */
const start = { mode: "design", view: "spread", spread: FOCUS } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "At rest", start, demo: itemDemo({ frames }) },
  { nn: 2, name: "Under the pointer", start, demo: itemDemo({ under: "head-r", frames }) },
  { nn: 3, name: "A click says", start, demo: itemDemo({ said: "head-r", frames }) },
  { nn: 4, name: "Item menu", start, demo: itemDemo({ menu: "head-r", frames }) },
  { nn: 8, name: "Hidden, with Undo", start, demo: itemDemo({ hide: "number-l", frames }) },
]
