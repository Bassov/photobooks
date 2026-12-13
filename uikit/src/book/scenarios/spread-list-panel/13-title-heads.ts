import { FOCUS } from "../../demo/book"
import { TITLE_AND_HEADS } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* P1 rd-paper-gap (Designer spec rd-demo-1 4.4, accepted `02`): the whole book's cells draw the paper: 7–8 its Title,
   both heads and the number `7`; 3–4 both heads and both numbers; 1–2, on master B, nothing of master A. R2
   (rd-demo-book 4: text on a picture spread, a running head): `TITLE_AND_HEADS`, the sample book with `Hero + grid`
   pressed on 7–8, a running head added to master A and the Title added on page 8. */
export const scenarios: readonly BookScenario[] = [
  { nn: 13, name: "Book, Title and heads", start: { mode: "arrange", view: "book", spread: FOCUS, book: TITLE_AND_HEADS } },
]
