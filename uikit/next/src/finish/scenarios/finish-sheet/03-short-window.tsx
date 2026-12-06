import { AT_REST } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N4 rd-finish-grow. FS03 (Studio `25`): FS01 in a window 1440 × 560: the sheet 528, the right side scrolls. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 3, name: "Short window", start: AT_REST, window: { width: 1440, height: 560 } },
]
