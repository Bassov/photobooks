import { FOCUS } from "../../demo/book"
import { sheetDemo } from "../../demo/SheetDemo"
import type { BookScenario } from "../../scenarios"

/* B11 rd-book-layouts-sheet. PW04 (Designer spec rd-book 5, Studio `04`): pages 7–8 in Arrange with the Layouts
   sheet open: the spread 1028 wide beside it. R1 (rd-demo-book 3): the sample book as it is, pages 7–8 its own
   `Custom, 2 frames`. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 4,
    name: "Layouts open",
    start: { mode: "arrange", view: "spread", spread: FOCUS },
    demo: sheetDemo({}),
  },
]
