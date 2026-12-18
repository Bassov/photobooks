// The pointer on the shelf (shelf.ts): over the book in hand it opens and is thumbed through; a finger runs along
// the books; in the strip a thumb on the row chooses the spine under it and a flick across the book in hand turns to
// the next one.
import { fast, inHand } from "./shelfBooks"
import { after, clamp, face, listen, local, OPEN, PILE_OPEN, type Drag, type ShelfCtx } from "./shelfCtx"
import { calm, hitOf, isHand, handHitEl, wave } from "./shelfHits"
import { hintDone } from "./shelfLabel"
import { layout } from "./shelfLayout"
import { keepInView, openBook, select } from "./shelfSelect"

export function setAjar(c: ShelfCtx, on: boolean) {
  if (c.ajar === on || c.sel < 0) return
  c.ajar = on
  if (on) c.dom.hintEl.classList.add("is-done")
  const it = inHand(c)
  if (!it) return
  fast(c, it, false)
  it.mountLeaves()
  layout(c)
  it.setPose(on ? "ajar" : "facing")
  if (c.mode !== "row") it.to(on ? PILE_OPEN : { ry: face(c) })
  else if (on && it.open) it.to({ ry: OPEN.ry, cover: it.open.cover, fan: OPEN.fan })
}

// the hand only ever finds photographs: the left edge is the first spread, the right edge the last one;
// the title page, the colophon and the endpapers are not in reach
function reach(sample: number[], lastSpread: number) {
  let lo = sample.findIndex((v) => v >= 1),
    hi = sample.length - 1
  while (hi > lo && (sample[hi] ?? -Infinity) > lastSpread) hi--
  if (lo < 0) lo = hi = 0
  return { lo, hi }
}

function thumb(c: ShelfCtx, px: number) {
  const it = inHand(c)
  if (!it || !c.ajar || !it.slot || !it.sample) return
  const x = local(c, { clientX: px, clientY: 0 }).x
  const p = clamp((x - it.slot.x - it.slot.w * 0.14) / (it.slot.w * 0.72), 0, 1)
  const { lo, hi } = reach(it.sample, it.views.length - 2)
  const at = (lo + p * (hi - lo)) / it.N
  it.riffle(at, { loose: true })
  clearTimeout(c.idleTimer)
  c.idleTimer = after(c, () => c.ajar && it.riffle(clamp(Math.round(it.rp * it.N), lo, hi) / it.N), 240)
}

// strip: a thumb on the row. The spine under it is the chosen one, at once and all the way along.
export function slideTo(c: ShelfCtx, px: number, py: number) {
  const s = c.geo?.strip
  if (!s) return
  const i = clamp(Math.floor((local(c, { clientX: px, clientY: py }).x - s.x0) / s.slot), 0, c.books.length - 1)
  if (i !== c.sel) select(c, i)
  wave(c, px, py)
}

// After a book is chosen or closed the pointer is usually still on it. The cover holds: while the book is
// still turning nothing opens it, and after that only a pointer that has left the book and come back, or
// has moved a clear way across it. (A book that moves under a resting pointer raises the same events as a
// pointer that moves over a resting book, so they are told apart by where the pointer really is.)
export const hush = (c: ShelfCtx, ms = 900) => (c.quiet = { x: c.last.x, y: c.last.y, until: performance.now() + (c.REDUCED ? 200 : ms) })
function hushed(c: ShelfCtx, e: PointerEvent) {
  const quiet = c.quiet
  if (!quiet) return false
  if (performance.now() < quiet.until || quiet.x == null || quiet.y == null) {
    quiet.x = e.clientX
    quiet.y = e.clientY
    return true
  }
  if (Math.hypot(e.clientX - quiet.x, e.clientY - quiet.y) < 48) return true
  c.quiet = null
  return false
}

// where the pointer really is (on the root, before anything else hears it)
function track(c: ShelfCtx, e: PointerEvent) {
  c.last.x = e.clientX
  c.last.y = e.clientY
  const quiet = c.quiet
  if (!quiet) return
  if (performance.now() < quiet.until || quiet.x == null || quiet.y == null) {
    quiet.x = e.clientX
    quiet.y = e.clientY
  } else if (e.target !== handHitEl(c) && Math.hypot(e.clientX - quiet.x, e.clientY - quiet.y) > 6) c.quiet = null // it has left the book
}

function wantAjar(c: ShelfCtx, x: number) {
  clearTimeout(c.closeTimer)
  clearTimeout(c.ajarTimer)
  c.ajarTimer = after(
    c,
    () => {
      setAjar(c, true)
      thumb(c, c.last.x ?? x)
    },
    120,
  )
}

function over(c: ShelfCtx, e: PointerEvent) {
  const b = hitOf(e)
  if (!b || e.pointerType === "touch") return
  if (isHand(c, b) && !hushed(c, e)) wantAjar(c, e.clientX)
}

function out(c: ShelfCtx, e: PointerEvent) {
  const b = hitOf(e)
  if (!b || e.pointerType === "touch") return
  if (isHand(c, b)) {
    clearTimeout(c.ajarTimer)
    clearTimeout(c.closeTimer)
    c.closeTimer = after(c, () => setAjar(c, false), 180)
  }
}

// a finger on the book in hand: it thumbs through once it has moved (in the strip a quick sideways flick is the
// next book, so the cover waits a moment before it lifts)
function dragMove(c: ShelfCtx, drag: Drag, e: PointerEvent) {
  drag.lx = e.clientX
  drag.ly = e.clientY
  if (Math.abs(e.clientX - drag.x) > 8 && !drag.scrub && (c.mode !== "strip" || performance.now() - drag.t > 150)) {
    drag.scrub = true
    setAjar(c, true)
  }
  if (drag.scrub) thumb(c, e.clientX)
}

// a mouse: over the book in hand it opens and is thumbed through; elsewhere the books wave
function hover(c: ShelfCtx, e: PointerEvent) {
  const b = hitOf(e)
  if (!isHand(c, b)) return wave(c, e.clientX, e.clientY)
  calm(c)
  if (c.ajar) thumb(c, e.clientX)
  else if (c.quiet && !hushed(c, e)) wantAjar(c, e.clientX)
}

function move(c: ShelfCtx, e: PointerEvent) {
  if (c.drag) return dragMove(c, c.drag, e)
  const { slide, press } = c
  if (slide && e.pointerId === slide.id) {
    slide.lx = e.clientX
    slide.ly = e.clientY
    slideTo(c, e.clientX, e.clientY)
    return
  }
  if (press && e.pointerId === press.id) {
    // a finger run along the books: they tip out under it, one after another
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press.far = true
    wave(c, e.clientX, e.clientY)
    return
  }
  if (e.pointerType === "touch") return
  hover(c, e)
}

function capture(b: HTMLElement, id: number) {
  try {
    b.setPointerCapture(id)
  } catch {
    /* the pointer is gone already */
  }
}

function downOnHand(c: ShelfCtx, b: HTMLElement, e: PointerEvent) {
  const drag: Drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), scrub: false, id: e.pointerId }
  c.drag = drag
  capture(b, e.pointerId)
  // a finger that has moved and then rests is thumbing through, not flicking
  if (c.mode === "strip")
    drag.timer = after(
      c,
      () => {
        const d = c.drag
        if (!d || d.scrub || Math.abs(d.lx - d.x) <= 8) return
        d.scrub = true
        setAjar(c, true)
        thumb(c, d.lx)
      },
      170,
    )
}

function down(c: ShelfCtx, e: PointerEvent) {
  const b = hitOf(e)
  if (!b) return
  const hand = isHand(c, b)
  if (hand && e.pointerType !== "mouse") downOnHand(c, b, e)
  else if (!hand && c.mode === "strip") {
    if (e.pointerType === "mouse" && e.button !== 0) return
    c.slide = { id: e.pointerId, lx: e.clientX, ly: e.clientY }
    hintDone(c)
    capture(b, e.pointerId)
    slideTo(c, e.clientX, e.clientY)
  } else if (!hand && e.pointerType !== "mouse") {
    c.press = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }
    wave(c, e.clientX, e.clientY)
  }
}

function endPress(c: ShelfCtx) {
  if (c.press) {
    if (c.press.far) c.suppressClick = performance.now()
    c.press = null
    after(c, () => calm(c), 140)
  }
  if (c.slide) {
    // the choice was made under the thumb; the tap that follows has nothing left to do
    c.slide = null
    c.suppressClick = performance.now()
    clearTimeout(c.strip.timer)
    if (keepInView(c)) layout(c)
    after(c, () => calm(c), 140)
  }
}

// strip: a quick sideways flick across the book in hand is the next one, or the one before; says whether it was one
function flick(c: ShelfCtx, was: Drag, e: PointerEvent) {
  const dx = e.clientX - was.x,
    dy = e.clientY - was.y,
    ms = performance.now() - was.t
  if (Math.abs(dx) > 10) c.suppressClick = performance.now()
  if (ms >= 340 || Math.abs(dx) < 32 || Math.abs(dx) <= 1.5 * Math.abs(dy)) return false
  clearTimeout(c.closeTimer)
  const to = c.sel + (dx < 0 ? 1 : -1)
  if (to >= 0 && to < c.books.length) select(c, to, { dir: dx < 0 ? 1 : -1 })
  else setAjar(c, false)
  return true
}

function endDrag(c: ShelfCtx, e: PointerEvent) {
  endPress(c)
  if (!c.drag) return
  const was = c.drag
  c.drag = null
  clearTimeout(was.timer)
  if (c.mode === "strip" && e.type === "pointerup" && flick(c, was, e)) return
  if (was.scrub) {
    c.suppressClick = performance.now()
    clearTimeout(c.closeTimer)
    c.closeTimer = after(c, () => setAjar(c, false), 2600)
  }
}

function click(c: ShelfCtx, e: MouseEvent) {
  const b = hitOf(e)
  if (!b) return
  if (performance.now() - c.suppressClick < 250) return
  calm(c)
  if (isHand(c, b)) openBook(c, c.ajar ? (inHand(c)?.thumbView ?? 0) : 0)
  else if (c.mode === "strip") {
    // (a tap has already chosen under the thumb: this is the keyboard)
    const i = +(b.dataset.i ?? 0)
    if (i !== c.sel) select(c, i)
    else if (e.detail === 0) openBook(c, 0)
  } else select(c, +(b.dataset.i ?? 0))
}

/** The pointer heard on the root and on the books' buttons, and the label's `Open`. */
export function hearPointer(c: ShelfCtx) {
  const { app, dom } = c
  const hits = dom.hits
  listen(c, app, "pointermove", (e) => track(c, e), { passive: true, capture: true })
  listen(c, hits, "pointerover", (e) => over(c, e))
  listen(c, hits, "pointerout", (e) => out(c, e))
  listen(c, hits, "pointermove", (e) => move(c, e))
  listen(c, hits, "pointerleave", () => calm(c))
  listen(c, hits, "pointerdown", (e) => down(c, e))
  listen(c, hits, "pointerup", (e) => endDrag(c, e))
  listen(c, hits, "pointercancel", (e) => endDrag(c, e))
  listen(c, hits, "click", (e) => click(c, e))
  listen(c, dom.openBtn, "click", () => openBook(c, c.ajar && inHand(c) ? (inHand(c)?.thumbView ?? 0) : 0))
}
