import { SAMPLE_MISSING } from "../../../frame/demo/sampleBook"
import { FOCUS } from "../../demo/book"
import type { BookScenario } from "../../scenarios"

/* B13: MF01 the book opens with two files gone from its folder (`02h` without the review, `33` rows 1 and 2): the
   toast with `Review`, the frames with the triangle, the labels `1 missing`, the tray's tiles and its link; MF06
   the missing photo of pages 7–8 (06) selected on the table, its bar `Replace` and `Remove` only (Spec 4.8). The two
   photos are rd-frame's (`SAMPLE_MISSING`: 06 on 7–8, 11 on 13–14; rd-demo-book 4), so the tray and the book
   agree. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 1,
    name: "Book opens, two files gone",
    start: { mode: "arrange", view: "book", spread: FOCUS, missing: SAMPLE_MISSING },
  },
  {
    nn: 6,
    name: "Missing photo on a spread, selected",
    start: { mode: "arrange", view: "spread", spread: FOCUS, selected: 1, missing: SAMPLE_MISSING },
  },
]
