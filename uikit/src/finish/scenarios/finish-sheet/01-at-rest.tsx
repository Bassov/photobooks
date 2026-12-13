import { AT_REST } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N1 rd-finish-sheet. FS01 (Designer spec rd-finish 5, screen 13; map M: one button, one sheet): the three cards
   at rest, the rows of 13, Options closed. */
export const scenarios: readonly FinishScenario[] = [{ nn: 1, name: "At rest", start: AT_REST }]
