import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { tagsOf } from "../../demo/state"

/* M1 rd-masters-tags (Designer spec rd-masters 3, 5, 6 M1; Studio `09` without the menu): the whole book in Design,
   each spread's master tag at the right end of its label row; none on the Cover, the endpapers and the back. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 1,
    name: "Tags in the whole book",
    start: { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() },
  },
]
