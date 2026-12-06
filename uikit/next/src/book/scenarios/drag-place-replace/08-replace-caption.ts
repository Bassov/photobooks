import type { BookScenario } from "../../scenarios"

/* B9: DP08 the hero photo of pages 7–8 selected with Replace on (`03e`): the status line says where to click and
   the tray is the place to choose; a click on a tile puts its photo in the frame and Replace goes off. */
export const scenarios: readonly BookScenario[] = [
  { nn: 8, name: "Replace", start: { mode: "arrange", view: "spread", spread: 3, selected: 0, on: "replace" } },
]
