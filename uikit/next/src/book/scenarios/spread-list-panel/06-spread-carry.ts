import { FOCUS } from "../../demo/book"
import type { BookScenario } from "../../scenarios"

/* B7 rd-book-spread-carry (Designer spec rd-book 4.3, 5, 6; hand-off 4.7 *Carried*, `33` row 1 (1.4)). WB06: pages
   19–20 carried by their label row, held over the gap between 7–8 and 9–10: the paper lifted (`--shadow-lifted`, 1.03,
   −0.6°), its own place at 32 % with no shadow, the line with no word, the cells beside it 5 px aside. The real
   pointer takes it on; a click on the line moves it there (`Pages 19–20 moved before 9–10`, `Undo`). */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 6,
    name: "Spread carried",
    start: { mode: "arrange", view: "book", spread: FOCUS, spreadCarry: { index: 9, gap: 4 } },
  },
]
