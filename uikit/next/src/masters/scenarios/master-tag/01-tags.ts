import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { tagsOf } from "../../demo/state"
import { tagDemo } from "../../demo/TagDemo"

/* rd-masters M1 (Spec 5, `master-tag`): the whole book in Design with a tag at the right end of every spread (`09`
   without the menu). The tags are live (M6: `tagDemo`). */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 1,
    name: "Tags in the whole book",
    start: { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() },
    demo: tagDemo(),
  },
]
