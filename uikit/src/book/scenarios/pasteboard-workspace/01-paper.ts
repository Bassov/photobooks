import { FOCUS } from "../../demo/book"
import type { BookScenario } from "../../scenarios"

/* B1 rd-book-paper. PW01 (Designer spec rd-book 5, hand-off `03`): pages 7–8 on the table in Arrange, nothing
   selected, the bar under the spread alone. R1 (rd-demo-book 3): the sample book as it is, pages 7–8 its own
   `Custom, 2 frames` with 05 and 06; the tray reads `88 of 91 placed`. */
export const scenarios: readonly BookScenario[] = [{ nn: 1, name: "Spread", start: { mode: "arrange", view: "spread", spread: FOCUS } }]
