import type { BookScenario } from "../../scenarios"

/* B9: PW02 the tall photo of pages 7–8 selected with Caption on, its caption typed in the field (`03f`); PW03 the
   same caption at rest in the book's own type, nothing selected (a double click on it edits it). */
const CAPTION = "Shark’s Cove, 9 February"

export const scenarios: readonly BookScenario[] = [
  {
    nn: 2,
    name: "Caption typed",
    start: { mode: "arrange", view: "spread", spread: 3, selected: 3, on: "caption", draft: CAPTION },
  },
  {
    nn: 3,
    name: "Caption at rest",
    start: { mode: "arrange", view: "spread", spread: 3, captions: [undefined, undefined, undefined, CAPTION] },
  },
]
