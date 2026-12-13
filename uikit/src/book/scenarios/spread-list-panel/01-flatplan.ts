import { BOOK, bookOf, FOCUS, type SampleBook } from "../../demo/book"
import type { BookScenario } from "../../scenarios"

/* B2 rd-book-flatplan (Designer spec rd-book 5 and 4.11, hand-off `02`). WB01: the whole book in Arrange, 59 cells
   in five columns (twelve rows at 1440, it scrolls); a click on a spread opens it, `Whole book` comes back. WB08:
   the same in a window 1024 × 768 (four columns). WB09: a book of 78 pages (43 cells). The label row's count
   (`1 empty` under pages 7–8) on the sample book with one edit (rd-demo-book 4, R2): 06 taken out of its frame. */

/** The sample book with the second frame of pages 7–8 (06) empty. */
const ONE_EMPTY: SampleBook = {
  ...BOOK,
  spreads: BOOK.spreads.map((s, i) => (i === FOCUS ? { ...s, photos: s.photos.map((p, k) => (k === 1 ? null : p)) } : s)),
}

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Book", start: { mode: "arrange", view: "book", spread: FOCUS } },
  { nn: 8, name: "Window 1024", start: { mode: "arrange", view: "book", spread: FOCUS, window: 1024 } },
  { nn: 9, name: "Book of 78 pages", start: { mode: "arrange", view: "book", spread: FOCUS, book: bookOf(78) } },
  { nn: 10, name: "Book, a frame empty", start: { mode: "arrange", view: "book", spread: FOCUS, book: ONE_EMPTY } },
]
