import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { editDemo } from "../../demo/EditDemo"
import { tagsOf } from "../../demo/state"
import { tagDemo } from "../../demo/TagDemo"

/* M5 rd-masters-carry-fold (Designer spec rd-masters 3 `CarriedMaster`, the taking spread, `MastersRow` folded, 4.1,
   5, 6 M5; hand-off 4.1 *Carried*, *Folded*, Studio `09c`, `09d`): master B carried from the row and held over pages
   11–12 (the pointer 14 px in from the paper's right edge, 34 up from its bottom, as `09c`); the row folded, kept
   while a master or a spread is opened and closed. */
const start = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() } as const

export const scenarios: readonly BookScenario[] = [
  {
    nn: 8,
    name: "Master carried",
    start,
    demo: tagDemo({ row: true, carry: { letter: "B", pages: "11–12", at: { x: 0.95, y: 0.66 } } }),
  },
  { nn: 9, name: "Row folded", start, demo: editDemo({ folded: true }) },
]
