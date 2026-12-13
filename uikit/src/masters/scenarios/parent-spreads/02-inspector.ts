import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { editDemo } from "../../demo/EditDemo"
import { tagsOf } from "../../demo/state"

/* M9 rd-masters-inspector (Designer spec rd-masters 3 `MasterInspector`, 4.4, 5, 6 M9; Studio `10`, `10b`): the
   master's panel. ME01 and ME02 show it (01-edit); ME09 is master A with its page numbers switched off: the `#`
   chips gone from the master, its picture and its spreads, the section 101.1 tall with `Its spreads print no page
   numbers`. */
const start = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 9, name: "Page numbers switched off", start, demo: editDemo({ edit: "A", numbers: false }) },
]
