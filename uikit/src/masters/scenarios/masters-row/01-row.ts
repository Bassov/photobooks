import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { editDemo } from "../../demo/EditDemo"
import { tagsOf } from "../../demo/state"

/* M2 rd-masters-row (Designer spec rd-masters 3, 4.1, 5, 6 M2; Studio `09`, `47`): the Masters row above the whole
   book in Design, A `Default`, B `Chapter opener` and `New master`; MR02 master A under the pointer. The row is the
   live one of M3 (its menus act on the book); a click on a master's paper, Enter or `New master` opens that master
   (hand-off 4.1, 4.4: the band, the master's panel; the new `C Untitled` with its name picked). */
const start = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Masters row", start, demo: editDemo() },
  { nn: 2, name: "Under the pointer", start, demo: editDemo({ row: { under: "A" } }) },
]
