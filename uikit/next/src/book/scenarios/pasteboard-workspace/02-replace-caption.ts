import { FOCUS } from "../../demo/book"
import { HERO_GRID } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* B9: PW02 the tall photo of pages 7–8 selected with Caption on, its caption typed in the field (`03f`); PW03 the
   same caption at rest in the book's own type, nothing selected (a double click on it edits it). R2 (rd-demo-book
   4): the one edit `Hero + grid` pressed on 7–8 (`HERO_GRID`), its tall frame 06. */
const CAPTION = "Shark’s Cove, 9 February"

export const scenarios: readonly BookScenario[] = [
  {
    nn: 2,
    name: "Caption typed",
    start: { mode: "arrange", view: "spread", spread: FOCUS, book: HERO_GRID, selected: 3, on: "caption", draft: CAPTION },
  },
  {
    nn: 3,
    name: "Caption at rest",
    start: {
      mode: "arrange",
      view: "spread",
      spread: FOCUS,
      book: HERO_GRID,
      captions: [undefined, undefined, undefined, CAPTION],
    },
  },
]
