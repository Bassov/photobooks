import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { rowOf, tagsOf } from "../../demo/state"

/* M2 rd-masters-row (Designer spec rd-masters 3, 4.1, 5, 6 M2; Studio `09`, `47`): the Masters row above the whole
   book in Design, A `Default`, B `Chapter opener` and `New master`; MR02 master A under the pointer. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 1,
    name: "Masters row",
    start: { mode: "design", view: "book", spread: FOCUS, tags: tagsOf(), above: rowOf() },
  },
  {
    nn: 2,
    name: "Under the pointer",
    start: { mode: "design", view: "book", spread: FOCUS, tags: tagsOf(), above: rowOf(undefined, { under: "A" }) },
  },
]
