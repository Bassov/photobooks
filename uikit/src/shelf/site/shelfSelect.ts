// Choosing a book (shelf.ts): the book in hand goes back and the chosen one comes out; in the strip the book that
// faces you is changed for another; the poses every book takes; opening the book in hand.
import { renderViewSide } from "./book3d"
import type { Book } from "./engine"
import { bookAt, clearTimers, each, fast, handOf, inHand, later } from "./shelfBooks"
import { after, clamp, face, OPEN, PILE_OPEN, RAISE, type Item, type ShelfCtx } from "./shelfCtx"
import { calm, syncHits } from "./shelfHits"
import { label, wash } from "./shelfLabel"
import { decideMode, layout } from "./shelfLayout"
import { hush, slideTo } from "./shelfPointer"

type Pose = Parameters<Item["setPose"]>[0]

function stripPoses(c: ShelfCtx, immediate: boolean) {
  each(c, (it, i) => {
    it.setPose("spine", { immediate })
    it.to({ ry: it.spineRy ?? 90, z: 0, lift: i === c.sel ? RAISE : 0 }, { immediate })
  })
  const h = inHand(c)
  if (h && !h.busy) {
    h.setPose(c.ajar ? "ajar" : "facing", { immediate })
    h.to(c.ajar ? PILE_OPEN : { ry: face(c) }, { immediate })
    h.to({ z: 0 }, { immediate })
  }
}

const poseOf = (c: ShelfCtx, i: number): Pose => (i === c.sel ? (c.ajar ? "ajar" : "facing") : c.mode === "row" ? "spine" : "pile")

// the book in hand, in the row or the pile: how it is held for the pose it has
function poseHand(c: ShelfCtx, it: Item, pose: Pose, immediate: boolean) {
  if (c.mode === "row" && pose === "ajar" && it.open) it.to({ ry: OPEN.ry, cover: it.open.cover, fan: OPEN.fan }, { immediate })
  if (c.mode === "pile" && pose === "facing") it.to({ ry: face(c) }, { immediate })
  if (c.mode === "pile" && pose === "ajar") it.to(PILE_OPEN, { immediate })
}

function poseBook(c: ShelfCtx, it: Item, i: number, immediate: boolean) {
  const pose = poseOf(c, i)
  it.setPose(pose, { immediate })
  if (pose === "spine") it.to({ ry: it.spineRy ?? 90 }, { immediate })
  if (i === c.sel) poseHand(c, it, pose, immediate)
  it.to({ z: i === c.sel && c.mode === "row" ? 34 : 0 }, { immediate })
}

export function applyPoses(c: ShelfCtx, { immediate = false } = {}) {
  if (c.mode === "strip") return stripPoses(c, immediate)
  each(c, (it, i) => poseBook(c, it, i, immediate))
}

// strip: the book in hand is changed for another. The old one drops back and turns away on a layer under the
// new one, which comes forward; a thumb that moves on before they are done takes over from where they are, and
// there are never more than these two on the page.
export function dropHand(h: Item) {
  clearTimers(h)
  h.setShadow(0)
  h.el.remove()
  h.el.style.visibility = ""
  h.busy = false
  h.unmountLeaves()
  h.setPose("facing", { immediate: true })
}

// the old book in hand drops back and turns away on its own layer, then goes
function sendOff(c: ShelfCtx, old: Item, dir: number) {
  const outStage = c.dom.outStage
  c.outgoing = old
  clearTimers(old)
  old.setShadow(0)
  fast(c, old, true)
  outStage.append(old.el)
  old.setPose("facing")
  old.to({ x: old.p.x.t - dir * 30, y: old.p.y.t + 10, z: -280, ry: face(c) + 24 * dir, sc: 1 })
  outStage.classList.remove("is-leaving")
  outStage.getBoundingClientRect() // a reflow, so `is-leaving` restarts its animation
  outStage.classList.add("is-leaving")
  c.outTimer = after(
    c,
    () => {
      if (c.outgoing === old) c.outgoing = null
      dropHand(old)
    },
    230,
  )
}

function swapHand(c: ShelfCtx, was: number, i: number, { instant, dir }: { instant: boolean; dir: number }) {
  const h = handOf(c, i),
    old = was >= 0 ? c.hands.get(was) : undefined
  clearTimeout(c.outTimer)
  if (c.outgoing && c.outgoing !== h) dropHand(c.outgoing)
  c.outgoing = null
  if (old && old !== h && old.el.isConnected) {
    if (instant || c.REDUCED) dropHand(old)
    else sendOff(c, old, dir)
  }
  const fresh = !h.el.isConnected // (one that was on its way out turns round where it is)
  clearTimers(h)
  if (h.el.parentNode !== c.dom.handStage) c.dom.handStage.append(h.el)
  return fresh
}

function arrive(c: ShelfCtx, h: Item, { instant, fresh, dir }: { instant: boolean; fresh: boolean; dir: number }) {
  const r = c.geo?.hand
  if (!r) return
  h.setShadow(1)
  if (instant || c.REDUCED) {
    h.setPose("facing", { immediate: true })
    h.to({ x: r.x, y: r.y, z: 0, ry: r.ry, sc: 1, lift: 0, tip: 0, out: 0 }, { immediate: true })
    return
  }
  fast(c, h, true)
  if (fresh) {
    h.setPose("facing", { immediate: true })
    h.to({ x: r.x + dir * 24, y: r.y + 8, z: -150, ry: r.ry - 12 * dir, sc: 1, lift: 0, tip: 0, out: 0 }, { immediate: true })
  } else h.setPose("facing")
  h.to({ x: r.x, y: r.y, z: 0, ry: r.ry, sc: 1 })
}

// strip: where the row must stand for the chosen spine, and a little of its neighbours, to be in the box
function scrollFor(c: ShelfCtx, i: number) {
  const strip = c.strip
  if (!strip.max) return 0
  const { slot, side, max } = strip,
    W = c.geo ? c.geo.W : c.app.clientWidth
  const stops = [...Array(Math.ceil(max / slot)).keys()].map((j) => j * slot).concat(max)
  const hi = Math.max(0, side + i * slot - slot * 0.6),
    lo = side + (i + 1) * slot + slot * 0.6 - W
  let v = strip.scroll
  if (v > hi) v = Math.max(...stops.filter((p) => p <= hi), 0)
  if (v < lo) v = Math.min(...stops.filter((p) => p >= lo), max)
  return clamp(v, 0, max)
}

// While a thumb is on the row it moves one spine at a time, however far the thumb has run; a thumb held at the
// end of the box keeps the row coming. Says whether the row moved.
export function keepInView(c: ShelfCtx): boolean {
  const strip = c.strip
  clearTimeout(strip.timer)
  const want = scrollFor(c, c.sel)
  if (want === strip.scroll) return false
  if (!c.slide) {
    strip.scroll = want
    return true
  }
  const wait = 260 - (performance.now() - strip.t)
  if (wait <= 0) {
    strip.scroll = clamp(want, strip.scroll - strip.slot, strip.scroll + strip.slot)
    strip.t = performance.now()
  }
  strip.timer = after(
    c,
    () => {
      const slide = c.slide
      if (!slide) return
      const before = c.sel
      slideTo(c, slide.lx, slide.ly) // the row has moved under a thumb that has not: another spine may be under it now
      if (c.sel === before && keepInView(c)) layout(c)
    },
    wait > 0 ? wait : 260,
  )
  return wait <= 0
}

// the first spreads of the book in hand are fetched at reading size before anyone asks for them
function warmFirst(c: ShelfCtx, book: Book) {
  if (c.warmed.has(book.slug)) return
  c.warmed.add(book.slug)
  after(
    c,
    () => {
      if (c.books[c.sel] !== book) return c.warmed.delete(book.slug)
      for (const v of [1, 2]) for (const side of ["L", "R"] as const) void renderViewSide(book, v, side, { photosById: c.opts.photosById, res: 1600 })
    },
    300,
  )
}

// the chosen book is the one the page speaks of: its spreads fetched, its wash, its label, the buttons' names
function greet(c: ShelfCtx, book: Book, instantLabel: boolean) {
  warmFirst(c, book)
  wash(c, book.cover.wash || book.color)
  label(c, book, instantLabel)
  syncHits(c)
}

function selectInStrip(c: ShelfCtx, was: number, i: number, next: Item, { instant, dir }: { instant: boolean; dir: number }) {
  const h = handOf(c, i)
  const d = dir || Math.sign(i - was) || 1
  const fresh = swapHand(c, was, i, { instant, dir: d })
  keepInView(c)
  layout(c, { immediate: instant })
  arrive(c, h, { instant, fresh, dir: d })
  if (instant) applyPoses(c, { immediate: true })
  else if (!c.slide) calm(c)
  // its pages and its large cover are fetched once the thumb has stopped on it
  later(c, h, 320, () => {
    if (c.hands.get(c.sel) !== h) return
    h.mountLeaves()
    h.sharpen()
  })
  greet(c, next.book, instant || !!c.slide)
}

// the row and the pile: the book in hand goes back, the chosen one comes out
function swapInRow(c: ShelfCtx, prev: Item | undefined, next: Item) {
  const row = c.mode === "row"
  if (prev) {
    // the book in hand goes back: turn, then slide in
    clearTimers(prev)
    prev.setPose(row ? "spine" : "pile")
    later(c, prev, 700, () => prev.unmountLeaves())
    if (row) prev.to({ ry: prev.spineRy ?? 90 })
    prev.to({ z: row ? prev.W * 0.34 : prev.W * 0.5, tip: 0, out: 0 })
    later(c, prev, 230, () => prev.to({ z: 0 }))
  }
  // the chosen one comes out towards you, then turns to face you
  clearTimers(next)
  next.to({ z: next.W * (row ? 0.62 : 0.7), tip: 0, out: 0 })
  later(c, next, 110, () => {
    next.setPose("facing")
    if (c.mode === "pile") next.to({ ry: face(c) })
  })
  later(c, next, 380, () => next.to({ z: c.mode === "row" ? 34 : 0 }))
}

export function select(c: ShelfCtx, at: number, { instant = false, dir = 0, edge }: { instant?: boolean; dir?: number; edge?: "start" | "end" } = {}) {
  const i = clamp(at, 0, c.books.length - 1)
  decideMode(c)
  // a long row: the book comes to hand where its place stands and the row follows; Home and End take it to its end
  const r = c.mode === "row" ? c.geo?.row : undefined
  c.pin = r ? (edge ?? { i, left: r.x + (r.at[i] ?? 0) }) : null
  if (i === c.sel) {
    if (c.pin && edge) layout(c, { immediate: instant })
    c.pin = null
    return
  }
  const was = c.sel
  const prev = c.items[c.sel],
    next = bookAt(c, i)
  c.sel = i
  c.ajar = false
  hush(c, instant ? 300 : 900)
  clearTimeout(c.ajarTimer)
  clearTimeout(c.closeTimer)
  if (c.mode === "strip") return selectInStrip(c, was, i, next, { instant, dir })
  layout(c, { immediate: instant })
  if (instant) applyPoses(c, { immediate: true })
  else swapInRow(c, prev, next)
  next.mountLeaves()
  next.sharpen()
  greet(c, next.book, instant)
}

export function openBook(c: ShelfCtx, view = 0) {
  const it = inHand(c)
  if (!it) return
  c.opts.onOpen?.(it.book, view)
}
