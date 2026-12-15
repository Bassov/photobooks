import { createElement, useEffect } from "react"
import { BookDemo, type BookStart } from "../../demo/BookDemo"
import { SINGLE_BOOK } from "../../demo/singleBook"
import type { BookScenario } from "../../scenarios"

/* KS4 (Designer Spec rd-prod-w2-1 §3.6 and §4, rows 7 and 9 of the coverage table; mock-up `82` row 3): the single
   sample's ends keep their places. 8: pages 4–5 in the hand over the gap after page 1, the line there and the two
   cells beside it 5 px aside; no gap before page 1 nor after `110`; a click drops them before 2–3. 9: page 1's row
   pressed and moved: nothing lifts, the status line says `Page 1 stays the first page` while the button is held.
   11: page 1 deleted: pages 2–3 are page 1 now, laid out again as one page (its two photos as `Offset pair`,
   rd-prod-w2-2 §4), so none goes back and the toast reads `Page deleted.`; its `Undo` puts both back. */

/** The press a person makes on page 1's label row, held and moved 6 px (the pointer stays down). */
const POINTER = 9
const MOVED = 6

/** The whole book with page 1's label row pressed and moved: the press is the person's, the pointer stays down. */
function PageOnePressed({ start }: { start: BookStart }) {
  useEffect(() => {
    let raf = 0
    let tries = 0
    const press = () => {
      const row = document.querySelector('.pk-fp-cell[data-side="right"] .pk-fp-label .pk-fp-notes')
      if (!row) {
        tries += 1
        if (tries < 60) raf = requestAnimationFrame(press)
        return
      }
      const r = row.getBoundingClientRect()
      const at = { pointerId: POINTER, button: 0, bubbles: true, clientX: r.left + 4, clientY: r.top + r.height / 2 }
      row.dispatchEvent(new PointerEvent("pointerdown", at))
      window.dispatchEvent(new PointerEvent("pointermove", { ...at, buttons: 1, clientX: at.clientX + MOVED }))
    }
    raf = requestAnimationFrame(press)
    return () => cancelAnimationFrame(raf)
  }, [])
  return createElement(BookDemo, { start })
}

export const scenarios: readonly BookScenario[] = [
  {
    nn: 8,
    name: "Spread carried to the start",
    start: { mode: "arrange", view: "book", spread: 2, book: SINGLE_BOOK, spreadCarry: { index: 2, gap: 1 } },
  },
  {
    nn: 9,
    name: "Page 1 does not move",
    start: { mode: "arrange", view: "book", spread: 2, book: SINGLE_BOOK },
    demo: PageOnePressed,
  },
  {
    nn: 11,
    name: "Page 1 deleted",
    start: { mode: "arrange", view: "book", spread: 2, book: SINGLE_BOOK, op: { kind: "delete", at: 0 } },
  },
]
