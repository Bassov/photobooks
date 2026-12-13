import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { itemDemo } from "../../demo/ItemDemo"

/* `master-items` "A master's items on a spread" (rd-masters Spec 4.4, 171; hand-off 4.4; M236): master A opened from
   pages 7–8 by the Spread panel's `Edit master` (`06`'s changes: the left head moved, the right page number hidden).
   The band, the master's panel; `Done` and Esc go back to pages 7–8 with its Spread panel, `Whole book` to the whole
   book. Every scenario with the Spread panel opens the master the same way. */

const start = { mode: "design", view: "spread", spread: FOCUS } as const
const changes = { "head-l": "changed", "number-r": "hidden" } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 17, name: "Master opened from a spread", start, demo: itemDemo({ changes, opened: "A" }) },
]
