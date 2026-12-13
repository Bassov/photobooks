import { withOptions } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N3 rd-finish-options. PE06 (Designer spec rd-finish 5, `45` fig 3; the old kit's Options): Options open, no
   booklet, bleed on; the line says what is made in one line. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 6, name: "Options open", start: withOptions({ booklet: "None", bleed: true }) },
]
