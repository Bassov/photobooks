import { BOOK, FOCUS } from "../../../book/demo/book"
import { withMissing } from "../../../book/demo/missing"
import type { BookScenario } from "../../../book/scenarios"
import { tagsOf } from "../../demo/state"
import { tagEditDemo } from "../../demo/EditDemo"

/* M7 rd-masters-label-fold (Designer spec rd-masters 4.3, 5 TG07; hand-off 4.3, Studio `09d`): the Masters row
   folded and pages 7–8 under the pointer, the second photo's file gone: `Shuffle` and "…" come before the tag, 2 px
   apart, the quiet count steps out, the warning stays in full. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 7,
    name: "Pages 7–8 under the pointer",
    start: { mode: "design", view: "book", spread: FOCUS, book: withMissing(BOOK, ["09"]), under: FOCUS, tags: tagsOf() },
    demo: tagEditDemo({ row: true, folded: true }),
  },
]
