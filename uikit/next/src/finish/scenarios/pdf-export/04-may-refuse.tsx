import { ROWS_REFUSE } from "../../demo/check"
import { withCheck } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N2 rd-finish-check. PE04 (Designer spec rd-finish 5, `45` fig 4; the old kit's Cover check): nine rows of three
   kinds, the cover's rows after the pages', the line under the list. */
export const scenarios: readonly FinishScenario[] = [{ nn: 4, name: "May refuse", start: withCheck(ROWS_REFUSE) }]
