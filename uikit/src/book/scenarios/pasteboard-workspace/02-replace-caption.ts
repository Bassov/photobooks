import { FOCUS } from "../../demo/book"
import type { BookScenario } from "../../scenarios"

/* B9: PW02 the tall photo of pages 7–8 selected with Caption on, its caption typed in the field (`03f`); PW03 the
   same caption at rest in the book's own type, nothing selected (a double click on it edits it). R1 (rd-demo-book
   3, hand-off row pasteboard-workspace): the sample book as it is, pages 7–8 its own `Custom, 2 frames`, the tall
   photo 06 in frame 1, its caption `Bangkok, June`. */
const CAPTION = "Bangkok, June"

export const scenarios: readonly BookScenario[] = [
  {
    nn: 2,
    name: "Caption typed",
    start: { mode: "arrange", view: "spread", spread: FOCUS, selected: 1, on: "caption", draft: CAPTION },
  },
  {
    nn: 3,
    name: "Caption at rest",
    start: { mode: "arrange", view: "spread", spread: FOCUS, captions: [undefined, CAPTION] },
  },
]
