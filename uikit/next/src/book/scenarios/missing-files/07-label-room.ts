import { FOCUS } from "../../demo/book"
import { withMissing } from "../../demo/missing"
import { HERO_GRID } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* B21 rd-book-label-room (rd-cover-3 Spec 3.3, 4.10.4 and 5; hand-off rd-cover-3 4.4, Studio `42` 3.1, 3.2). Pages
   7–8 with a missing and an empty frame: its label row reads `7–8`, ▲ `1 missing`, `1 empty`, 12 px apart. MF07 at
   rest. MF08 the same under the pointer (as WB02 starts its own): in a narrow cell (234, a window of 1280 × 800)
   `Shuffle` and "…" take the room and the quiet count steps out. R2 (rd-demo-book 4): pages 7–8 under `Hero + grid`
   (`HERO_GRID`, its fifth frame empty) with the file of 06 gone (the Spec's missing file of 7–8). The book comes
   marked, not through `missing`, so no opening toast covers the grid. */
const GONE = withMissing(HERO_GRID, ["06"])

export const scenarios: readonly BookScenario[] = [
  {
    nn: 7,
    name: "Spread with a missing and an empty frame",
    start: { mode: "arrange", view: "book", spread: FOCUS, book: GONE },
  },
  {
    nn: 8,
    name: "The same under the pointer, narrow cell",
    start: { mode: "arrange", view: "book", spread: FOCUS, book: GONE, under: FOCUS, window: { width: 1280, height: 800 } },
  },
]
