import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { editDemo } from "../../demo/EditDemo"
import { tagsOf } from "../../demo/state"

/* M8 rd-masters-edit (Designer spec rd-masters 3 `EditBand`, `MasterSurface`, 4.4, 5, 6 M8; Studio `10`, `10b`): a
   master being edited, opened from the row; the pager pages through the masters, `Done` and Esc go back to the
   whole book. ME02 is `10b` without the pointer; the panel of both is M9's `MasterInspector`. */
const start = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Master A", start, demo: editDemo({ edit: "A" }) },
  { nn: 2, name: "Master B", start, demo: editDemo({ edit: "B" }) },
]
