import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { tagsOf } from "../../demo/state"
import { tagEditDemo } from "../../demo/EditDemo"

/* rd-masters M1 (Spec 5, `master-tag`): the whole book in Design with a tag at the right end of every spread (`09`
   without the menu). The tags are live (M6: `tagDemo`); a tag's `Edit master A` opens the master (M235). */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 1,
    name: "Tags in the whole book",
    start: { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() },
    demo: tagEditDemo(),
  },
]
