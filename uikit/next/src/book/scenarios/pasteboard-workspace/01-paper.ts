import type { BookScenario } from "../../scenarios"

/* B1 rd-book-paper. PW01 (Designer spec rd-book 5, hand-off `03`): pages 7–8 on the table in Arrange, nothing
   selected, the bar under the spread alone. */
export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Spread", start: { mode: "arrange", view: "spread", spread: 3 } },
]
