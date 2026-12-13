import { FOCUS } from "../../demo/book"
import { HERO_GRID } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* B9: DP08 the hero photo of pages 7–8 selected with Replace on (`03e`): the status line says where to click and
   the tray is the place to choose; a click on a tile puts its photo in the frame and Replace goes off. R2
   (rd-demo-book 4): the one edit `Hero + grid` pressed on 7–8 (`HERO_GRID`). */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 8,
    name: "Replace",
    start: { mode: "arrange", view: "spread", spread: FOCUS, book: HERO_GRID, selected: 0, on: "replace" },
  },
]
