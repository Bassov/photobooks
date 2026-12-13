import { FOCUS } from "../../demo/book"
import { KeepsFolderDemo } from "../../demo/NoPhotosDemo"
import type { BookScenario } from "../../scenarios"

/* B19 rd-book-no-photos: a book with photos is given an empty folder by `Change photo folder…`; it keeps its own,
   the whole book stands with the plain toast (hand-off 4.2). */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 7,
    name: "Empty folder for a book with photos",
    start: { mode: "arrange", view: "book", spread: FOCUS },
    demo: KeepsFolderDemo,
  },
]
