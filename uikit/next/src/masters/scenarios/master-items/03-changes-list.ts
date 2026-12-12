import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { FRAMES_05_AS_06 as frames } from "../../demo/heads"
import { itemDemo } from "../../demo/ItemDemo"

/* `master-items` "A master's items on a spread" (rd-masters Spec 5, M14): `Changed on this spread` in the Spread
   panel of pages 7–8 (`06`: the left running head moved, the right page number hidden; states on `49`). MI09 the
   moved head's row under the pointer, its item's line on the page; MI10 the hidden number's row reset, the number
   back on the page; MI11 `Reset to master` under the list, its toast with `Undo`; MI12 master B chosen in the
   inspector's select, the changed head kept as the spread's own, the toast with `Undo` (as TG06). R2 (Designer Spec
   rd-demo-book 4, the scenario's edit): photo 05's frame set to 06's size from page 7's middle
   (`FRAMES_05_AS_06`), so page 7's items and B's title lie on paper, the title's right end under 05. */

const start = { mode: "design", view: "spread", spread: FOCUS } as const
const changes = { "head-l": "changed", "number-r": "hidden" } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 9, name: "The list, a row under the pointer", start, demo: itemDemo({ changes, row: "head-l", frames }) },
  { nn: 10, name: "One item reset", start, demo: itemDemo({ changes, reset: "number-r", frames }) },
  { nn: 11, name: "Reset to master, with Undo", start, demo: itemDemo({ changes, resetAll: true, frames }) },
  { nn: 12, name: "Master changed from the inspector", start, demo: itemDemo({ changes, master: "B", frames }) },
]
