import { ROWS_CLEAN } from "../../demo/check"
import { withCheck } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N2 rd-finish-check. PE02 (Designer spec rd-finish 5, `45` fig 2): nothing found, two ticks. */
export const scenarios: readonly FinishScenario[] = [{ nn: 2, name: "No problems", start: withCheck(ROWS_CLEAN) }]
