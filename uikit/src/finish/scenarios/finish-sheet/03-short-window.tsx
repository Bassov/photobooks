import { ROWS_13B } from "../../demo/check"
import { withCheck } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N4 rd-finish-grow. FS03 (Studio `25`): FS01 in a window 1440 × 560: the sheet 528, the right side scrolls. Over
   the four rows of `13b` (R3 of Designer Spec rd-demo-book 4: a list of warnings in Finish), as the Studio draws it. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 3, name: "Short window", start: withCheck(ROWS_13B), window: { width: 1440, height: 560 } },
]
