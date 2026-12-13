import { withOptions } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N3 rd-finish-options. PE09 (Designer spec rd-finish 5, `45` fig 5; the old kit's 4-up no bleed): a booklet of 4
   pages a side, no bleed, 14 sheets; the line says what is made in two lines. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 9, name: "Booklet, 4 a side, no bleed", start: withOptions({ booklet: "4 pages a side", bleed: false }) },
]
