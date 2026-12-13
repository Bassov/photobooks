import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { MASTER_GUIDE } from "../../demo/changes"
import { FRAMES_05_AS_06 as frames } from "../../demo/heads"
import { itemDemo } from "../../demo/ItemDemo"

/* `master-items` "A master's items on a spread" (rd-masters Spec 4.5 "A master's guide on a spread", M15, MI13):
   master A's guide on pages 7–8, `Guide at 14 mm, across`, rd-design's cyan `GuideLine`, beside `06`'s changes (the
   left head moved, the right page number hidden) and the Spread panel's list. It does not move: a drag says `Guide
   locked`; a right click on its 7 px strip opens `ItemMenu`'s two rows; overridden it moves as the spread's own guide
   and its row reads `moved`; hidden it is gone and its row reads `hidden`. R2 (Designer Spec rd-demo-book 4, the
   scenario's edit): photo 05's frame set to 06's size from page 7's middle (`FRAMES_05_AS_06`), so
   the 14 mm line runs over paper. */

const start = { mode: "design", view: "spread", spread: FOCUS } as const
const sample = { "head-l": "changed", "number-r": "hidden" } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 13, name: "A master's guide", start, demo: itemDemo({ changes: sample, guide: {}, frames }) },
  {
    nn: 14,
    name: "A master's guide's menu",
    start,
    demo: itemDemo({ changes: sample, guide: { menu: true }, frames }),
  },
  {
    nn: 15,
    name: "A master's guide moved",
    start,
    demo: itemDemo({ changes: { ...sample, [MASTER_GUIDE.id]: "changed" }, guide: { at: 24 }, frames }),
  },
  {
    nn: 16,
    name: "A master's guide hidden",
    start,
    demo: itemDemo({ changes: { ...sample, [MASTER_GUIDE.id]: "hidden" }, guide: {}, frames }),
  },
]
