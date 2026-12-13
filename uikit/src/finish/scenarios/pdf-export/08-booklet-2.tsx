import { withOptions } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N3 rd-finish-options. PE08 (Designer spec rd-finish 5, `13b`; the old kit's 2-up): a booklet of 2 pages a side,
   bleed on, 7 sheets, no cover file. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 8, name: "Booklet, 2 a side", start: withOptions({ booklet: "2 pages a side", bleed: true }) },
]
