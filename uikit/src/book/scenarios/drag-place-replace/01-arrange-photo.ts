import { BOOK, FOCUS, type Spread } from "../../demo/book"
import { HERO_GRID, withSpread } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* B8: DP01 pages 7–8 with an empty frame on the table; DP02 pages 7–8 with their photos, nothing selected (`03`).
   A click on a photo selects it. DP01 is R2 (rd-demo-book hand-off 3): the one edit `Remove` on page 8's photo
   (06): 05 stays, page 8's frame is empty, 06 back in the tray (`87 of 91 placed`), the cell `1 empty`, `Fill empty
   frames` on. DP02 is R2 (rd-demo-book 4): the one edit `Hero + grid` pressed on 7–8 (`HERO_GRID`). */
const focus = BOOK.spreads[FOCUS] as Spread
const REMOVED: Spread = {
  ...focus,
  photos: [focus.photos[0] ?? null, null],
  ...(focus.captions ? { captions: [focus.captions[0] ?? "", ""] } : {}),
}

export const scenarios: readonly BookScenario[] = [
  {
    nn: 1,
    name: "Empty frames",
    start: { mode: "arrange", view: "spread", spread: FOCUS, book: withSpread(BOOK, FOCUS, REMOVED) },
  },
  { nn: 2, name: "Photos placed", start: { mode: "arrange", view: "spread", spread: FOCUS, book: HERO_GRID } },
]
