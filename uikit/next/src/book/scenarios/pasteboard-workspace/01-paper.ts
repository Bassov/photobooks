import { FOCUS } from "../../demo/book"
import { HERO_GRID } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* B1 rd-book-paper. PW01 (Designer spec rd-book 5, hand-off `03`): pages 7–8 on the table in Arrange, nothing
   selected, the bar under the spread alone. R2 (rd-demo-book 4): the one edit `Hero + grid` pressed on 7–8
   (`HERO_GRID`), so the spread shows its five frames, four photos and one empty frame. */
export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Spread", start: { mode: "arrange", view: "spread", spread: FOCUS, book: HERO_GRID } },
]
