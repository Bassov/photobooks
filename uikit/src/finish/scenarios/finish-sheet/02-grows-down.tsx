import { withOptions } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N4 rd-finish-grow. FS02 (Studio `13b`): FS01 with Options open on a booklet, 2 pages a side: the sheet grows down
   to 676.94, its top edge and the book stay. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 2, name: "Grows down", start: withOptions({ booklet: "2 pages a side", bleed: true }) },
]
