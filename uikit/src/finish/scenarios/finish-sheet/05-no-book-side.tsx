import { AT_REST } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N4 rd-finish-grow. FS05 (hand-off 4.1, a rule; `mockup.png` 6): a window 880 × 700, under 912 px: the right side
   alone, 640 wide, centred. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 5, name: "No book's side", start: AT_REST, window: { width: 880, height: 700 } },
]
