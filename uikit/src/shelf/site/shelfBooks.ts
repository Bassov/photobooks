// The shelf's books as objects (shelf.ts): made when wanted, gone when out of sight a while, and the strip's book in
// hand, an object of its own.
import { Book3D } from "./book3d"
import { displaySpineCm } from "./engine"
import { GONE_MS, SEEN, seenRange } from "./row"
import { after, HAND_FAST, type Item, type ShelfCtx, type Tuned } from "./shelfCtx"

function newBook(c: ShelfCtx, i: number): Item {
  const book = c.books[i]
  if (!book) throw new RangeError(`no book at ${i}`)
  const { owner, photosById, creditOf } = c.opts
  return new Book3D({ book, photosById, author: owner.name, credit: creditOf(book), shadowLayer: c.dom.shadows, minSpineCm: displaySpineCm(book), pagesToShow: 12 })
}

export function bookAt(c: ShelfCtx, i: number): Item {
  const had = c.items[i]
  if (had) return had
  const it = newBook(c, i)
  if (c.size.cm) it.setSize(c.size.cm, c.size.pad)
  c.dom.stage.append(it.el)
  c.items[i] = it
  c.fresh.add(i)
  const hit = c.dom.hitEls[i]
  if (hit) hit.hidden = false
  return it
}

export function unmake(c: ShelfCtx, i: number) {
  const it = c.items[i]
  clearTimeout(c.goneTimers.get(i))
  c.goneTimers.delete(i)
  if (!it || i === c.sel) return
  clearTimers(it)
  it.destroy()
  c.items[i] = undefined
  c.fresh.delete(i)
  const hit = c.dom.hitEls[i]
  if (!hit) return
  // a book's button that has the keyboard (Tab from the map reaches the row's first made book, maybe out of sight)
  // does not take the focus with it: the book in hand's button gets it, and the keys go on in the row
  if (hit.matches(":focus")) {
    const to = c.mode === "strip" ? c.dom.handHit : c.dom.hitEls[c.sel]
    ;(to?.isConnected && !to.hidden ? to : c.app).focus({ preventScroll: true })
  }
  hit.hidden = true
}

export const makeAll = (c: ShelfCtx) => c.books.map((_, i) => bookAt(c, i))
export const each = (c: ShelfCtx, fn: (it: Item, i: number) => void) => c.items.forEach((it, i) => it && fn(it, i))

/** A book made now, or one that was there, keeps its slot in sight: no timer takes it away. */
export function keep(c: ShelfCtx, a: number, b: number) {
  for (let i = a; i <= b; i++) {
    bookAt(c, i)
    clearTimeout(c.goneTimers.get(i))
    c.goneTimers.delete(i)
  }
}

export function handOf(c: ShelfCtx, i: number) {
  let h = c.hands.get(i)
  if (!h) {
    const made = newBook(c, i)
    c.tune0.set(made, Object.fromEntries((Object.keys(HAND_FAST) as Tuned[]).map((k) => [k, [made.p[k].k, made.p[k].c]])) as Record<Tuned, [number, number]>)
    made.setShadow(0)
    c.hands.set(i, made)
    h = made
  }
  return h
}

// quick for a swap under the thumb, at a book's own pace for everything else (opening, the way to the reader)
export function fast(c: ShelfCtx, h: Item, on: boolean) {
  const t0 = c.tune0.get(h)
  if (!t0) return
  for (const k of Object.keys(HAND_FAST) as Tuned[]) [h.p[k].k, h.p[k].c] = on ? HAND_FAST[k] : t0[k]
}

// the object that is the book in hand: in the strip it is not the one standing in the row
export const inHand = (c: ShelfCtx) => (c.sel < 0 ? null : c.mode === "strip" ? handOf(c, c.sel) : c.items[c.sel])

export function clearTimers(it: Item) {
  for (const t of it.timers || []) clearTimeout(t)
  it.timers = []
}
export const later = (c: ShelfCtx, it: Item, ms: number, fn: () => void) => (it.timers ||= []).push(setTimeout(fn, c.REDUCED ? 0 : ms))

// whether a book's place reaches within `SEEN` of the box now (a long row's place, a strip's slot); else every book is
export function inSight(c: ShelfCtx, i: number) {
  const g = c.geo
  if (!g) return true
  if (c.mode === "strip" && g.strip) {
    const l = g.strip.x0 + i * g.strip.slot
    return l + g.strip.slot > -SEEN && l < g.W + SEEN
  }
  if (c.mode !== "row" || !g.row) return true
  const [a, b] = seenRange(g.row, g.W, g.row.x)
  return i >= a && i <= b
}

// a long row or a strip: a book that has left the box goes some time after, once it is out of sight where it is drawn
export function gone(c: ShelfCtx, i: number) {
  if (c.goneTimers.has(i)) return
  c.goneTimers.set(
    i,
    after(
      c,
      () => {
        c.goneTimers.delete(i)
        const it = c.items[i]
        if (!it || i === c.sel || inSight(c, i)) return
        const x = it.p.x.x
        if (x + it.T > -SEEN && x - it.T < (c.geo?.W ?? 0) + SEEN) gone(c, i)
        else unmake(c, i)
      },
      GONE_MS,
    ),
  )
}
