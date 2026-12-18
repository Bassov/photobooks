// The strip (shelf.ts): the form of an upright phone. The row is a strip of spines under the thumb and the chosen
// book faces you above it.
import { setCamera } from "./book3d"
import { SEEN } from "./row"
import { each, gone, inHand, keep } from "./shelfBooks"
import { clamp, face, facingWidth, PILE_OPEN, rad, RACK_TOP, ROW_P, type Cam, type Geo, type Item, type ShelfCtx } from "./shelfCtx"
import { placeLabel } from "./shelfLabel"
import { phone } from "./shelfMap"

// strip: a slot a thumb can find for every book, and whether the strip is wider than the box (it runs sideways)
const stripSlot = (c: ShelfCtx, W: number) => clamp(Math.floor((W - 2 * c.strip.side) / c.books.length), 44, 58)
export const stripRuns = (c: ShelfCtx) => stripSlot(c, c.app.clientWidth) * c.books.length + 2 * c.strip.side > c.app.clientWidth

// the row: every book a spine in a slot a thumb can find, as tall as its format, all of one thickness
function stripRow(c: ShelfCtx, m: Geo, immediate: boolean) {
  const { books, strip, app } = c
  const maxHcm = Math.max(...books.map((b) => b.page.h))
  const n = books.length,
    k = m.rack
  const ground = k.bottom - strip.hintH
  const spineH = k.h - strip.hintH - RACK_TOP
  const cm = spineH / maxHcm
  const gapPx = 3
  const slot = (strip.slot = stripSlot(c, m.W))
  const total = slot * n
  strip.max = Math.max(0, total + 2 * strip.side - m.W)
  strip.scroll = clamp(strip.scroll, 0, strip.max)
  const x0 = strip.max ? strip.side - strip.scroll : (m.W - total) / 2
  m.strip = { x0, slot, top: k.top, h: ground - k.top + 8, ground }
  // only the spines whose slots reach within `SEEN` of the box are made (spec rd-shelf 2); the others go
  const a = clamp(Math.floor((-SEEN - x0) / slot), 0, n - 1),
    b = clamp(Math.floor((m.W + SEEN - x0) / slot), 0, n - 1)
  keep(c, a, b)
  each(c, (_, i) => (i < a || i > b) && gone(c, i))
  const made = new Set(c.fresh) // (made since the last layout, here or by a pick)
  c.fresh.clear()
  each(c, (it) => {
    const pad = slot - gapPx - Math.round(it.spineCm * cm)
    if (Math.abs(it.cm - cm) > 0.01 || it.pad !== pad) it.setSize(cm, pad)
  })
  app.style.setProperty("--b3d-year", spineH < 170 ? "9px" : "10px")
  app.style.setProperty("--b3d-spine-cap", "38cqw") // spines this thick would carry very large titles
  const rackCam = { P: ROW_P, ox: m.W / 2, oy: ground - spineH * 0.56 }
  setCamera(c.dom.stage, rackCam)
  const spineRy = (cx: number) => 90 - 0.88 * ((Math.atan((cx - rackCam.ox) / rackCam.P) * 180) / Math.PI)
  each(c, (it, i) => {
    const sx = x0 + i * slot + gapPx / 2
    it.cam = rackCam
    it.slot = { x: sx, w: it.T }
    it.spineRy = spineRy(sx + it.T / 2)
    it.shadowK = 1
    if (made.has(i) && c.sel >= 0) {
      // made now: it stands in its slot at once, a spine like the others
      it.setPose("spine", { immediate: true })
      it.to({ x: sx + it.T / 2, y: ground, sc: 1, z: 0, ry: it.spineRy }, { immediate: true })
    } else if (!it.busy) it.to({ x: sx + it.T / 2, y: ground, sc: 1, z: 0, ...(it.pose === "spine" ? { ry: it.spineRy } : null) }, { immediate })
  })
  // the map in the band: the frame holds the spines whole in the strip
  if (strip.max) {
    const map = phone(c)
    map.frame(clamp(Math.ceil(-x0 / slot), 0, n - 1), clamp(Math.floor((m.W - x0) / slot) - 1, 0, n - 1))
    map.hand(c.sel)
  }
}

// open in the hand: as wide as the box lets both pages be seen
function stripOpen(m: Geo, h: Item, hy: number, padT: number, immediate: boolean) {
  const half = h.W * Math.cos(rad(PILE_OPEN.ry))
  const lean = h.W * Math.sin(rad(-PILE_OPEN.ry))
  let kk = 1
  for (let r = 0; r < 3; r++) kk = clamp(((m.W - 56) * (2000 - lean * kk)) / (2 * half * 2000), 0.3, 1.3)
  kk = Math.min(kk, (m.h - padT) / (h.H * 1.1))
  h.slot = { x: 10, w: m.W - 20 }
  if (!h.busy) h.to({ x: m.W / 2, y: hy, sc: kk }, { immediate })
}

// the book in hand: about three quarters of the box's width, or as tall as its room
function stripHand(c: ShelfCtx, m: Geo, h: Item, heroCam: Cam, immediate: boolean) {
  const fy = face(c)
  const b = h.book,
    padT = 16,
    padB = 20
  const fwCm = b.page.w * Math.cos(rad(fy)) + h.spineCm * Math.sin(rad(fy))
  const hcm = clamp(Math.min((m.W * 0.74) / fwCm, (m.h - padT - padB) / b.page.h), 3, 26)
  if (Math.abs(h.cm - hcm) > 0.01 || h.pad) h.setSize(hcm)
  h.cam = heroCam
  // (a box turned to this form finds the book not yet on the page)
  if (!h.el.isConnected && !h.busy) {
    c.dom.handStage.append(h.el)
    h.setPose("facing", { immediate: true })
    immediate = true
  }
  h.setShadow(1)
  const free = Math.max(0, m.h - padT - padB - h.H)
  const hy = m.bottom - padB - free * 0.3
  const wf = facingWidth(h, fy)
  m.hand = { x: (m.W - wf) / 2 + (h.T / 2) * Math.sin(rad(fy)), y: hy, ry: fy }
  if (c.ajar) stripOpen(m, h, hy, padT, immediate)
  else {
    h.slot = { x: (m.W - wf) / 2, w: wf }
    if (!h.busy) h.to({ x: m.hand.x, y: hy, sc: 1 }, { immediate })
  }
  m.ground = hy
  m.cm = hcm
}

export function layoutStrip(c: ShelfCtx, m: Geo, immediate: boolean) {
  stripRow(c, m, immediate)
  const heroCam = { P: 2000, ox: m.W / 2, oy: m.top + m.h * 0.5 }
  setCamera(c.dom.handStage, heroCam)
  setCamera(c.dom.outStage, heroCam)
  if (c.outgoing) c.outgoing.cam = heroCam
  const h = inHand(c)
  if (h) stripHand(c, m, h, heroCam, immediate)
  m.label = null
  placeLabel(c)
}
