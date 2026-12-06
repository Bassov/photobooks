import { AT_REST } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N1 rd-finish-sheet. PE03 (Designer spec rd-finish 5, screen 13; the old kit's Issues): the rows of 13. */
export const scenarios: readonly FinishScenario[] = [{ nn: 3, name: "To look at", start: AT_REST }]
