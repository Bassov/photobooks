import { withOptions } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N3 rd-finish-options. PE07 (Designer spec rd-finish 5, hand-off 4.3; the old kit's No bleed): no booklet, the
   switch off, `Trim size, no marks`. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 7, name: "No bleed", start: withOptions({ booklet: "None", bleed: false }) },
]
