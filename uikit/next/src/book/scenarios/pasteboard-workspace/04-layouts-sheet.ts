import { FOCUS } from "../../demo/book"
import { HERO_GRID } from "../../demo/r2"
import { sheetDemo } from "../../demo/SheetDemo"
import type { BookScenario } from "../../scenarios"

/* B11 rd-book-layouts-sheet. PW04 (Designer spec rd-book 5, Studio `04`): pages 7–8 in Arrange with the Layouts
   sheet open: the spread 1028 wide beside it. R2 (rd-demo-book 4): the one edit `Hero + grid` pressed on 7–8
   (`HERO_GRID`), as the sheet's other scenarios. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 4,
    name: "Layouts open",
    start: { mode: "arrange", view: "spread", spread: FOCUS, book: HERO_GRID },
    demo: sheetDemo({}),
  },
]
