import { FOCUS } from "../../demo/book"
import { noPhotosDemo } from "../../demo/NoPhotosDemo"
import type { BookScenario } from "../../scenarios"

/* B19 rd-book-no-photos: the folder is empty (hand-off 4.2, the other wording of `01g`). */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 6,
    name: "No photos: empty folder",
    start: { mode: "arrange", view: "book", spread: FOCUS },
    demo: noPhotosDemo(null),
  },
]
