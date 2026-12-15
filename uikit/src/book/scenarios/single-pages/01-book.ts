import { createElement } from "react"
import { BookDemo, type BookStart } from "../../demo/BookDemo"
import { SINGLE_BOOK, SINGLE_LAST } from "../../demo/singleBook"
import { EndpapersContext } from "../../FlatplanCell/endpapers"
import type { BookScenario } from "../../scenarios"

/* KS3 (Designer Spec rd-prod-w2-1 §2 and §3.1, rows 1, 2 and 8 of the coverage table; mock-ups `80`, `80b`, `82`
   row 3): the single sample's whole book. 1: page 1 under the pointer, in the right half of its cell beside the
   endpaper; its row shows `Shuffle` (off: no photo frame) and "…". 2: the book's end, the keyboard's focus on
   page 110 in the left half of its cell: the ring around the half. 10: Book settings' `Endpapers` off: the Cover
   and page 1 are neighbours, each in the right half of its own cell. */

const ENDPAPERS_OFF = { shown: false }

/** The book with Book settings' `Endpapers` off (rd-cover C13): their cells are away. */
function EndpapersOff({ start }: { start: BookStart }) {
  return createElement(EndpapersContext.Provider, { value: ENDPAPERS_OFF }, createElement(BookDemo, { start }))
}

export const scenarios: readonly BookScenario[] = [
  {
    nn: 1,
    name: "Whole book: single pages",
    start: { mode: "arrange", view: "book", spread: 0, book: SINGLE_BOOK, under: 0 },
  },
  {
    nn: 2,
    name: "Whole book: the last page, focus",
    start: { mode: "arrange", view: "book", spread: SINGLE_LAST, book: SINGLE_BOOK, focusAt: SINGLE_LAST },
  },
  {
    nn: 10,
    name: "Endpapers off",
    start: { mode: "arrange", view: "book", spread: 0, book: SINGLE_BOOK },
    demo: EndpapersOff,
  },
]
