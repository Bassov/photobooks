import { CHECKING } from "../../demo/check"
import { withCheck } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N2 rd-finish-check. PE01 (Designer spec rd-finish 5, `45` fig 1): the one row with the ring, `Checking the
   book…`; it stays. */
export const scenarios: readonly FinishScenario[] = [{ nn: 1, name: "Checking", start: withCheck(CHECKING) }]
