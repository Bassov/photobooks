// The shelf's layout (shelf.ts): the box is measured, its form decided (the row, the strip, the pile), and each form
// places its books (shelfRow.ts, shelfStrip.ts, shelfPile.ts).
import { each } from "./shelfBooks"
import { clamp, RACK_TOP, type Geo, type Mode, type ShelfCtx } from "./shelfCtx"
import { syncHits } from "./shelfHits"
import { phone } from "./shelfMap"
import { layoutPile } from "./shelfPile"
import { layoutRow } from "./shelfRow"
import { dropHand } from "./shelfSelect"
import { layoutStrip, stripRuns } from "./shelfStrip"

// the root's box, not the window's (and not the screen's: a kit page draws the site scaled down)
// (in fractions of a pixel, as the demo's getBoundingClientRect reads them: a room 247.73 tall is not 248, and a
// book's width is rounded from its size in cm, so the half pixel can be a whole one)
export function measure(c: ShelfCtx): Geo {
  const { app, dom } = c
  const a = app.getBoundingClientRect()
  const s = a.width / (app.clientWidth || 1) || 1
  const within = (el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    return { top: (r.top - a.top) / s, bottom: (r.bottom - a.top) / s, h: r.height / s }
  }
  const r = within(dom.room)
  // the room as it would be without the map's slot in the header (the 75 % rule reads that one, spec rd-shelf 4.2)
  const head = within(dom.top),
    bare = r.h + head.bottom - Math.max(within(dom.who).bottom, within(dom.countEl).bottom)
  return { W: app.clientWidth, H: app.clientHeight, top: r.top, bottom: r.bottom, h: r.h, bare, rack: within(dom.rack) }
}

// (an upright tablet: the pile holds up to eight books; from nine it is the phone's strip, spec rd-shelf 4.2)
// (one book on a phone: no row of spines to run a thumb along, so the pile's form with nothing under the book,
// the Studio's `?phone=pile`; the book and its label stand together, 100 px above the footer, spec rd-shelf 4.1)
function formOf(W: number, H: number, n: number): Mode {
  if (W < 720) return n === 1 ? "pile" : "strip"
  if (W < 1000 && H > W * 1.15) return n <= 8 ? "pile" : "strip"
  return "row"
}

// the strip is left: the books in hand go, and the spines stand back in the row
function leaveStrip(c: ShelfCtx) {
  clearTimeout(c.outTimer)
  clearTimeout(c.strip.timer)
  c.outgoing = null
  for (const h of c.hands.values()) dropHand(h)
  each(c, (it) => {
    it.cam = null
    it.to({ lift: 0, out: 0, tip: 0 }, { immediate: true })
  })
}

// A row needs a wide room. An upright phone has the book in hand above a strip of spines for the thumb; a
// tablet held upright has the book in hand on a pile of the others. (The demo's `?phone=pile` is not a state a
// scenario gives.) The box decides, not the window.
export function decideMode(c: ShelfCtx) {
  const { app, dom } = c
  const W = app.clientWidth,
    H = app.clientHeight
  const was = c.mode
  const one = c.books.length === 1
  c.mode = formOf(W, H, c.books.length)
  app.classList.toggle("is-one", one && W < 720)
  if (c.mode === was) return
  app.classList.toggle("is-strip", c.mode === "strip")
  // (the demo hides it; here it is on the page only in the strip, so the row's and the pile's buttons are the books')
  if (c.mode === "strip") dom.hits.prepend(dom.handHit)
  else dom.handHit.remove()
  if (was === "strip") leaveStrip(c)
  if (c.sel >= 0) syncHits(c)
}

// strip: the row takes a share of what the header, the label and the footer leave; the book in hand has the rest
function sizeRack(c: ShelfCtx) {
  const { app, dom } = c
  const used = dom.top.offsetHeight + dom.labelEl.offsetHeight + dom.foot.offsetHeight
  const rest = app.clientHeight - used
  const spineH = clamp(Math.round((rest - c.strip.hintH - RACK_TOP) * 0.36), 90, 236)
  app.style.setProperty("--rack-h", spineH + RACK_TOP + c.strip.hintH + "px")
}

/** Whether the row is long now; says whether that changed (the header takes the map's slot, so the room changes). */
export function setLong(c: ShelfCtx, on: boolean) {
  if (c.app.classList.contains("is-long") === on) return false
  c.app.classList.toggle("is-long", on)
  if (!on) {
    c.rowX = null
    for (const t of c.goneTimers.values()) clearTimeout(t)
    c.goneTimers.clear()
  }
  return true
}

export function layout(c: ShelfCtx, { immediate = false } = {}) {
  decideMode(c)
  if (c.mode !== "row") setLong(c, false)
  if (c.mode === "pile") c.fresh.clear() // (the pile places every book itself; the strip reads `fresh`)
  // a strip that runs sideways has the map in a band under it (the band takes its height from the room)
  const mapped = c.mode === "strip" && stripRuns(c)
  if (mapped) phone(c)
  c.app.classList.toggle("is-mapped", mapped)
  if (c.mode === "strip") sizeRack(c)
  const m = (c.geo = measure(c))
  if (c.mode === "strip") return layoutStrip(c, m, immediate)
  if (c.mode === "pile") return layoutPile(c, m, immediate)
  layoutRow(c, m, immediate)
}
