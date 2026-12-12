import { FOCUS } from "../../demo/book"
import { TITLE_AND_HEADS } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* P1 rd-paper-gap (Designer spec rd-demo-1 4.4, accepted `03`): pages 7–8 in Arrange draw what Design put on the
   paper: the Title on page 8, the master's running heads and page number `7`, Arrange's quiet `+` at the Title's
   corner. R2 (rd-demo-book 4: text on a picture spread, a running head): `TITLE_AND_HEADS`, the sample book with
   `Hero + grid` pressed on 7–8, a running head added to master A and the Title added on page 8. */
export const scenarios: readonly BookScenario[] = [
  { nn: 5, name: "Title and heads", start: { mode: "arrange", view: "spread", spread: FOCUS, book: TITLE_AND_HEADS } },
]
