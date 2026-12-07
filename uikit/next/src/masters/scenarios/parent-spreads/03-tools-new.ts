import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { editDemo } from "../../demo/EditDemo"
import { tagsOf } from "../../demo/state"

/* M10 rd-masters-tools-new (Designer spec rd-masters 3 "Tool that is off", `MasterInspector` name picked, 4.1 `New
   master`, 4.4, 5, 6 M10; Studio `10b`, `10d`): ME03 is master B (`10b`) with the Frame tool off, its tooltip
   `Photo frames come from layouts` standing; ME05 is `New master` just pressed: master C open, `Untitled` picked in
   the Name field, no spread uses it. */
const start = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 3, name: "Frame tool under the pointer", start, demo: editDemo({ edit: "B", frameTip: true }) },
  { nn: 5, name: "New master", start, demo: editDemo({ made: true }) },
]
