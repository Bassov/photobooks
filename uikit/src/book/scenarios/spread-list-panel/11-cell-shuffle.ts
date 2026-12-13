import { FOCUS } from "../../demo/book"
import { HERO_GRID } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* Round 68 M224 (Shuffle in a cell moves the photos in 240 ms) on the Thailand book: its picture spreads are
   Custom, whose Shuffle takes a layout instead (rd-book-1 2.6). R2 (rd-demo-book 4): the one edit `Hero + grid`
   pressed on pages 7–8 (`HERO_GRID`), a spread that is not Custom, with three layouts that suit; by the pointer and
   with the keyboard's focus in the grid (as `Keyboard focus`). */
const AT = { mode: "arrange", view: "book", spread: FOCUS, book: HERO_GRID } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 11, name: "Book, a layout pressed", start: AT },
  { nn: 12, name: "Keyboard focus, a layout pressed", start: { ...AT, focusAt: 5 } },
]
