import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { itemDemo } from "../../demo/ItemDemo"

/* `master-items` "A master's items on a spread" (rd-masters Spec 5, M13): the right running head of pages 7–8
   changed on this spread. MI05 at 160 % with the head's left top where `06e` has it (addendum rd-masters-1 5:
   647.22, 137.69 of the window); MI06 its menu (`49`); MI07 let go again, at rest as any item. */

const start = { mode: "design", view: "spread", spread: FOCUS } as const

export const scenarios: readonly BookScenario[] = [
  {
    nn: 5,
    name: "Changed on this spread",
    start,
    demo: itemDemo({ own: "head-r", zoom: { percent: 160, at: { x: 647.22, y: 137.69 } } }),
  },
  { nn: 6, name: "Changed item's menu", start, demo: itemDemo({ own: "head-r", menu: "head-r" }) },
  { nn: 7, name: "Changed item at rest", start, demo: itemDemo({ own: "head-r", rest: true }) },
]
