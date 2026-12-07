import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { itemDemo } from "../../demo/ItemDemo"

/* `master-items` "A master's items on a spread" (rd-masters Spec 5, M14): `Changed on this spread` in the Spread
   panel of pages 7–8 (`06`: the left running head moved, the right page number hidden; states on `49`). MI09 the
   moved head's row under the pointer, its item's line on the page; MI10 the hidden number's row reset, the number
   back on the page; MI11 `Reset to master` under the list, its toast with `Undo`; MI12 master B chosen in the
   inspector's select, the changed head kept as the spread's own, the toast with `Undo` (as TG06). */

const start = { mode: "design", view: "spread", spread: FOCUS } as const
const changes = { "head-l": "changed", "number-r": "hidden" } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 9, name: "The list, a row under the pointer", start, demo: itemDemo({ changes, row: "head-l" }) },
  { nn: 10, name: "One item reset", start, demo: itemDemo({ changes, reset: "number-r" }) },
  { nn: 11, name: "Reset to master, with Undo", start, demo: itemDemo({ changes, resetAll: true }) },
  { nn: 12, name: "Master changed from the inspector", start, demo: itemDemo({ changes, master: "B" }) },
]
