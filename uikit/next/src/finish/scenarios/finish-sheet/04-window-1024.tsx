import { AT_REST } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N4 rd-finish-grow. FS04 (Studio `13g`): a window 1024 × 768, the narrow sheet (the book's side 352, the book 252).
   The website card's chosen folder is N6's (SE02); until it lands the card stands at rest and the sheet at 620. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 4, name: "Window 1024", start: AT_REST, window: { width: 1024, height: 768 } },
]
