import { AT_REST } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N1 rd-finish-sheet. SE01 (Designer spec rd-finish 5, screen 13; the old kit's Options no folder): `Nothing is
   uploaded.`, `Choose folder…`. */
export const scenarios: readonly FinishScenario[] = [{ nn: 1, name: "No folder", start: AT_REST }]
