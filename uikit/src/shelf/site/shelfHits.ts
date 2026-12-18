// The shelf's buttons and the wave (shelf.ts): a button over every book, kept on its book each frame, and the books
// near the pointer tipping out as if a finger ran along the spines.
import { each } from "./shelfBooks"
import { local, RAISE, type Item, type ShelfCtx } from "./shelfCtx"

export const handHitEl = (c: ShelfCtx) => (c.mode === "strip" ? c.dom.handHit : c.dom.hitEls[c.sel])
export const isHand = (c: ShelfCtx, b: Element | null) => !!b && b === handHitEl(c)
export const hitOf = (e: Event) => (e.target as Element | null)?.closest?.(".ps-hit") as HTMLButtonElement | null

const hitName = (c: ShelfCtx, i: number, inStrip: boolean) => {
  const book = c.books[i]
  if (!book) return ""
  if (inStrip) return `${book.title}, ${book.year}`
  return i === c.sel ? `Open ${book.title}` : `Pull out ${book.title}, ${book.year}`
}

export function syncHits(c: ShelfCtx) {
  const inStrip = c.mode === "strip"
  c.books.forEach((_, i) => {
    const b = c.dom.hitEls[i]
    if (!b) return
    b.classList.toggle("is-facing", !inStrip && i === c.sel)
    if (inStrip && i === c.sel) b.setAttribute("aria-current", "true")
    else b.removeAttribute("aria-current")
    b.setAttribute("aria-label", hitName(c, i, inStrip))
  })
  const selBook = c.sel >= 0 ? c.books[c.sel] : undefined
  if (selBook) c.dom.handHit.setAttribute("aria-label", `Open ${selBook.title}`)
}

function putHit(c: ShelfCtx, b: HTMLElement, r: { left: number; top: number; width: number; height: number }) {
  const key = `${r.left | 0},${r.top | 0},${r.width | 0},${r.height | 0}`
  if (c.hitKey.get(b) === key) return
  c.hitKey.set(b, key)
  b.style.transform = `translate(${r.left.toFixed(1)}px,${r.top.toFixed(1)}px)`
  b.style.width = Math.max(10, r.width).toFixed(1) + "px"
  b.style.height = Math.max(10, r.height).toFixed(1) + "px"
}

// a spine's target is its whole slot, from above the tallest book down to the ground
function placeStripHits(c: ShelfCtx) {
  const s = c.geo?.strip
  if (!s) return
  c.dom.hitEls.forEach((b, i) => putHit(c, b, { left: s.x0 + i * s.slot, top: s.top, width: s.slot, height: s.h }))
  const h = c.hands.get(c.sel)
  if (h && h.el.isConnected) putHit(c, c.dom.handHit, h.rect())
}

// a book's target is what it covers on the screen; a book not in hand, its place in the row (or the pile)
function hitRect(c: ShelfCtx, it: Item, i: number) {
  const r = it.rect()
  if (!it.slot || i === c.sel) return r
  return c.mode === "row" ? { ...r, left: it.slot.x, width: it.slot.w } : { ...r, top: it.slot.y ?? r.top, height: it.slot.h ?? r.height }
}

export function placeHits(c: ShelfCtx) {
  if (c.dead) return
  if (c.mode === "strip") return placeStripHits(c)
  each(c, (it, i) => {
    const r = hitRect(c, it, i)
    const hit = c.dom.hitEls[i]
    if (hit) putHit(c, hit, r)
  })
}

// the spine under the thumb is the chosen one and stands highest; its neighbours rise less
function waveStrip(c: ShelfCtx, X: number, Y: number, s: { x0: number; slot: number; top: number }) {
  each(c, (it, i) => {
    const d = X - (s.x0 + (i + 0.5) * s.slot)
    const k = Y < s.top - 40 ? 0 : Math.exp(-(d * d) / (s.slot * s.slot * 1.3))
    it.to({ lift: i === c.sel ? RAISE : RAISE * 0.72 * k, out: 12 * k })
  })
}

// how near the pointer a book is, and how far its nearness reaches (row: across; pile: up and down)
function nearness(c: ShelfCtx, it: Item, slot: NonNullable<Item["slot"]>, X: number, Y: number) {
  if (c.mode !== "row") return { d: Y - ((slot.y ?? 0) + (slot.h ?? 0) / 2), sigma: Math.max(20, it.T * 1.2) }
  const r = it.rect()
  const d = Y < r.top - 60 || Y > r.bottom + 40 ? 1e6 : X - (slot.x + slot.w / 2)
  return { d, sigma: Math.max(34, it.T * 1.25) }
}

// the wave: every book near the pointer tips out a little, as if a finger ran along the spines
export function wave(c: ShelfCtx, px: number, py: number) {
  const { x: X, y: Y } = local(c, { clientX: px, clientY: py })
  const s = c.geo?.strip
  if (c.mode === "strip" && s) return waveStrip(c, X, Y, s)
  each(c, (it, i) => {
    if (i === c.sel || it.busy || !it.slot) return
    const { d, sigma } = nearness(c, it, it.slot, X, Y)
    const k = Math.exp(-(d * d) / (sigma * sigma))
    if (c.mode === "row") it.to({ tip: 7.5 * k, out: 22 * k })
    else it.to({ out: 30 * k })
  })
}

export function calm(c: ShelfCtx) {
  if (c.mode === "strip") return each(c, (it, i) => it.to({ lift: i === c.sel ? RAISE : 0, tip: 0, out: 0 }))
  each(c, (it, i) => i !== c.sel && !it.busy && it.to({ tip: 0, out: 0 }))
}
