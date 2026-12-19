// The shelf's page furniture (shelf.ts): the count, the hint, the wash behind the books and the label under the book
// in hand.
import type { Book } from "./engine"
import { labelFacts } from "./page"
import { after, type ShelfCtx } from "./shelfCtx"

// a line of facts: each one its own span, kept apart by a gap (no dot between them)
const facts = (node: HTMLElement, list: (string | number)[]) =>
  node.replaceChildren(...list.map((t) => Object.assign(document.createElement("span"), { textContent: String(t) })))

/** The count of books and their years, and the hint's words for this pointer. */
export function furnish(c: ShelfCtx) {
  const { books } = c
  const years = books.map((b) => +b.year).filter(Boolean)
  const y0 = Math.min(...years),
    y1 = Math.max(...years)
  facts(c.q(".ps-count"), [`${books.length} ${books.length === 1 ? "book" : "books"}`, y0 === y1 ? y0 : y0 + "–" + y1])
  c.dom.hintEl.textContent = c.coarse ? "Drag across the book to thumb through it" : "Move across the book to thumb through it"
}

export function wash(c: ShelfCtx, color: string) {
  const els = c.dom.washEls
  c.washOn = 1 - c.washOn
  els[c.washOn]?.style.setProperty("--w", color)
  els[c.washOn]?.classList.add("on")
  els[1 - c.washOn]?.classList.remove("on")
}

export function labelText(c: ShelfCtx, book: Book) {
  const title = c.q(".ps-label-title")
  title.textContent = book.title
  facts(c.q(".ps-label-meta"), labelFacts(book))
  title.style.setProperty("--chars", String(Math.max(8, book.title.length))) // a long title is set smaller on a phone, not cut
  c.q(".ps-label-note").textContent = book.note || ""
  c.dom.openBtn.setAttribute("aria-label", `Open ${book.title}`)
}

export function label(c: ShelfCtx, book: Book, instant: boolean) {
  const fill = () => {
    labelText(c, book)
    placeLabel(c)
    c.dom.labelIn.classList.remove("is-out")
  }
  clearTimeout(c.labelTimer)
  if (instant || c.REDUCED) return fill()
  c.dom.labelIn.classList.add("is-out")
  c.labelTimer = after(c, fill, 110)
}

// the label sits under the book in hand, like the caption under a work
export function placeLabel(c: ShelfCtx) {
  const labelIn = c.dom.labelIn
  const l = c.geo && c.geo.label
  if (!l) {
    labelIn.style.marginLeft = labelIn.style.width = labelIn.style.maxWidth = ""
    return
  }
  labelIn.style.marginLeft = l.left.toFixed(1) + "px"
  labelIn.style.width = l.width.toFixed(1) + "px"
  labelIn.style.maxWidth = "none"
}

export function hintDone(c: ShelfCtx) {
  if (c.hintSeen) return
  c.hintSeen = true
  c.dom.rackHint.classList.add("is-done")
}
