import { bookOf, FOCUS } from "../../demo/book"
import type { BookScenario } from "../../scenarios"

/* B2 rd-book-flatplan (Designer spec rd-book 5 and 4.11, hand-off `02`). WB01: the whole book in Arrange, 17 cells
   in five columns, `1 empty` under pages 7–8; a click on a spread opens it, `Whole book` comes back. WB08: the same
   in a window 1024 × 768 (four columns, the book scrolls). WB09: a book of 78 pages (43 cells, it scrolls). */
export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Book", start: { mode: "arrange", view: "book", spread: FOCUS } },
  { nn: 8, name: "Window 1024", start: { mode: "arrange", view: "book", spread: FOCUS, window: 1024 } },
  { nn: 9, name: "Book of 78 pages", start: { mode: "arrange", view: "book", spread: FOCUS, book: bookOf(78) } },
]
