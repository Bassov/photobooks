import { FOCUS } from "../../demo/book"
import { noPhotosDemo } from "../../demo/NoPhotosDemo"
import type { BookScenario } from "../../scenarios"

/* B19 rd-book-no-photos: the folder holds 14 files and none is a photo Polka can open, 12 of them HEIC (Studio
   `01g`, hand-off 4.2). No book is made: Start's screen; the start is not read. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 5,
    name: "No photos",
    start: { mode: "arrange", view: "book", spread: FOCUS },
    demo: noPhotosDemo({ count: 14, heic: 12 }),
  },
]
