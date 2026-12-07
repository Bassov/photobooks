import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { tagsOf } from "../../demo/state"
import { tagDemo } from "../../demo/TagDemo"

/* M3 rd-masters-row-menu (Designer spec rd-masters 3 `MasterMenu`, 4.1, 5, 6 M3; hand-off 4.1, Studio `09b`, `47`): a
   master's menu, the default master's `Delete` off with its tooltip, the default moved to B, a master deleted with
   `Undo`. MR05 Rename is M4. */
const start = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 3, name: "Master menu", start, demo: tagDemo({ row: true, under: "B", menu: "B" }) },
  { nn: 4, name: "The default master: Delete off", start, demo: tagDemo({ row: true, menu: "A", tip: true }) },
  { nn: 6, name: "Default moved to B", start, demo: tagDemo({ row: true, op: { default: "B" } }) },
  { nn: 7, name: "Master deleted, with Undo", start, demo: tagDemo({ row: true, op: { delete: "B" } }) },
]
