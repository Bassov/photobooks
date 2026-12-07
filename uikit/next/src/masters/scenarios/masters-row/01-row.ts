import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { tagsOf } from "../../demo/state"
import { tagDemo } from "../../demo/TagDemo"

/* M2 rd-masters-row (Designer spec rd-masters 3, 4.1, 5, 6 M2; Studio `09`, `47`): the Masters row above the whole
   book in Design, A `Default`, B `Chapter opener` and `New master`; MR02 master A under the pointer. The row is the
   live one of M3 (its menus act on the book). */
const start = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Masters row", start, demo: tagDemo({ row: true }) },
  { nn: 2, name: "Under the pointer", start, demo: tagDemo({ row: true, under: "A" }) },
]
