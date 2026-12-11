import { FOCUS } from "../../demo/book"
import { HERO_GRID } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* B8: CR01 the hero photo of pages 7–8 selected with its bar (`03`); CR02 the same photo at Zoom 160 %, moved
   right and down (`03d`: translate 9 %, 11 %), the status line held. R2 (rd-demo-book 4): the one edit
   `Hero + grid` pressed on 7–8 (`HERO_GRID`), its hero 05. */
export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Photo selected", start: { mode: "arrange", view: "spread", spread: FOCUS, book: HERO_GRID, selected: 0 } },
  {
    nn: 2,
    name: "Photo moved",
    start: {
      mode: "arrange",
      view: "spread",
      spread: FOCUS,
      book: HERO_GRID,
      selected: 0,
      crops: [{ zoom: 160, x: 0.09, y: 0.11, turn: 0 }],
      moving: true,
    },
  },
]
