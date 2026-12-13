import { FOCUS } from "../../demo/book"
import type { BookScenario } from "../../scenarios"

/* B4 rd-book-keys (Designer spec rd-book 4.7 and 5, hand-off 4.7, `33` row 1 (1.1)). WB04: pages 11–12 (the sixth
   spread, as `33` draws it) has the keyboard's focus as the book opens: the ring 2 px ink, 4 px away, around its
   paper and label row, `Shuffle` and "…" shown. The arrows, Home, End, Enter, `S`, Del, Alt ↑ and Alt ↓ work from
   there; the book is one Tab stop. */
export const scenarios: readonly BookScenario[] = [
  { nn: 4, name: "Keyboard focus", start: { mode: "arrange", view: "book", spread: FOCUS, focusAt: 5 } },
]
