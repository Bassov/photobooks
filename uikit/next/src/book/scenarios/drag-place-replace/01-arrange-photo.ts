import type { BookScenario } from "../../scenarios"

/* B8: DP01 the spread just added (13–14, one empty frame a page) on the table; DP02 pages 7–8 with their photos,
   nothing selected (`03`). A click on a photo selects it. */
export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Empty frames", start: { mode: "arrange", view: "spread", spread: 6 } },
  { nn: 2, name: "Photos placed", start: { mode: "arrange", view: "spread", spread: 3 } },
]
