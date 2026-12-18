// The row (shelf.ts): the form of a wide box. The book in hand stands in the row and every book is made smaller until
// all fit (spec rd-shelf 4.2); a row too long for the box runs out of it at the size the room's height gives (H6).
import { setCamera } from "./book3d"
import type { Book } from "./engine"
import { arriveAt, clampStart, isLong, placesOf, seenRange, startFor, stopsOf, type RowPlaces } from "./row"
import { bookAt, each, gone, keep, makeAll } from "./shelfBooks"
import { clamp, face, facingWidth, HAND, OPEN, rad, ROW_P, type Cam, type Geo, type Item, type Pin, type ShelfCtx } from "./shelfCtx"
import { placeLabel } from "./shelfLabel"
import { measure, setLong } from "./shelfLayout"
import { wide } from "./shelfMap"

type RowRun = {
  K: number
  fy: number
  gapPx: number
  ground: number
  cam: Cam
  spineRy: (cx: number) => number
  /** Every place's width (px): a spine, the book in hand shut. */
  T: number[]
  long: boolean
  /** A long row: how far the row has moved since the last layout (a book made now starts there). */
  from: number
  immediate: boolean
  stepAside: number
  pushed: number
}

// one scale for every book: as large as the room allows, whichever book is in hand; under 75 % of the size the
// room's height gives, the row is long and every book is drawn at that size, with the map's slot taken
function rowScale(c: ShelfCtx, m0: Geo, maxHcm: number, fy: number, kOf: (b: Book) => number) {
  const { books, spineCm } = c
  let m = m0
  const widest = Math.max(...books.map((b, i) => (b.page.w * Math.cos(rad(fy)) + b.page.w * 0.3 + (spineCm[i] ?? 0)) * kOf(b) - (spineCm[i] ?? 0))) + spineCm.reduce((s, t) => s + t, 0)
  // under a finger a spine needs some width to be hit: on touch screens thin spines are drawn a little thicker
  const minSpine = Math.min(...spineCm)
  const padOf = (cm: number) => (c.coarse ? Math.max(0, Math.round(30 - minSpine * cm)) : 0)
  // the size the room's height gives, read without the map (spec rd-shelf 4.2, Designer decision), and the demo's fit
  const byH = (m.bare - 82) / maxHcm
  let cm = 0,
    pad = 0,
    byW = 0
  for (let k = 0; k < 2; k++) {
    byW = (m.W - 96 - books.length * pad) / widest
    cm = clamp(Math.min(byH, byW), 5, 32)
    pad = padOf(cm)
  }
  const long = isLong(byW, byH)
  if (long) wide(c) // (made before the header is measured with it)
  if (setLong(c, long)) m = c.geo = measure(c)
  if (long) {
    cm = clamp((m.h - 82) / maxHcm, 5, 32)
    pad = padOf(cm)
  } else makeAll(c)
  return { m, long, cm, pad }
}

// where a long row's start stands for what `pin` asks, if it asks
function pinnedStart(pin: Pin, row: RowPlaces, W: number): number | null {
  if (pin === "start") return stopsOf(row, W).hi
  if (pin === "end") return stopsOf(row, W).lo
  if (pin && "x" in pin) return clampStart(pin.x, row, W)
  if (pin) return startFor(row, pin.i, pin.left, W)
  return null
}

// A long row: it starts where the last layout left it, or where `pin` asks; the books in sight, and those the move
// brings past, are made; the others go. Gives the row's start and how far it moved.
function longRow(c: ShelfCtx, m: Geo, r: { T: number[]; selIt: Item | null; fy: number; K: number; immediate: boolean }) {
  const sel = c.sel
  const { selIt } = r
  const row = placesOf(r.T.map((t, i) => (i === sel && selIt ? (facingWidth(selIt, r.fy) + selIt.W * 0.3) * r.K : t)))
  const W = m.W
  const want = pinnedStart(c.pin, row, W)
  const x0 = want ?? clampStart(c.rowX ?? arriveAt(W) - (row.at[Math.max(0, sel)] ?? 0), row, W)
  const from = c.rowX == null ? 0 : c.rowX - x0
  c.rowX = x0
  m.row = { ...row, x: x0 }
  // (a move at once, as the wheel's, brings nothing past: only the books in sight where the row lands are made)
  const [a, b] = seenRange(row, W, r.immediate ? x0 : x0 + from, x0)
  keep(c, a, b)
  const [sa, sb] = seenRange(row, W, x0)
  each(c, (_, i) => (i < sa || i > sb) && i !== sel && gone(c, i))
  c.dom.room.dataset.place = (x0 + (row.at[Math.max(0, sel)] ?? 0)).toFixed(2)
  // the map: the frame holds the books whole in the box (`_shelf-row.js` `whole`)
  const whole = row.at.map((at, i) => x0 + at >= 0 && x0 + at + (row.w[i] ?? 0) <= W)
  const map = wide(c)
  map.frame(whole.indexOf(true), whole.lastIndexOf(true))
  map.hand(sel)
  map.years()
  return { x: x0, from }
}

// open in the hand: the cover lifts to the left. The books on that side step aside, and when the row has no more
// room there the open book and everything right of it move over instead
function openInHand(c: ShelfCtx, m: Geo, r: { x: number; T: number[]; gapPx: number; selIt: Item; K: number; fy: number; cam: Cam; ground: number }) {
  const { x, T, gapPx, selIt, K, fy, cam, ground } = r
  let left = x
  for (let i = 0; i < c.sel; i++) left += (T[i] ?? 0) + gapPx
  const leftBooks = left - x
  const EDGE = 28,
    gapL = leftBooks ? 30 : 0
  const free = Math.max(0, x - EDGE)
  const hinge0 = left + selIt.W * K * 0.15 + ((selIt.T * K) / 2) * Math.sin(rad(fy))
  // the lifted cover comes towards the eye and reads larger: where its free edge is seen
  const seen = (hinge: number, Wk: number, deg: number) => {
    const zx = Wk * Math.sin(rad(deg)) + 34
    return cam.ox + (hinge - Wk * Math.cos(rad(deg)) - cam.ox) * (cam.P / (cam.P - zx))
  }
  const least = EDGE + leftBooks + gapL // the cover's edge may come no further left than this
  let k = K,
    lean = OPEN.leanMin,
    shift = 0
  // a tall cover lifted towards the eye must not rise into the header
  const topSeen = () => cam.oy + (ground - selIt.H * k - cam.oy) * (cam.P / (cam.P - selIt.W * k * Math.sin(rad(OPEN.leanMin)) - 34))
  while (k > K * 0.8 && topSeen() < m.top + 14) k *= 0.985
  // as wide open as the room allows; if even the steepest lean does not fit, the book is held a little smaller
  const solve = () => {
    for (let deg = OPEN.leanMin; deg <= OPEN.leanMax; deg++) {
      let sh = 0
      for (let r = 0; r < 3; r++) sh = Math.max(0, sh + (least - seen(hinge0 + sh, selIt.W * k, deg)) / 1.08)
      lean = deg
      shift = sh
      if (sh <= free + 0.5) return true
    }
    return false
  }
  for (let n = 0; n < 9 && !solve(); n++) k *= 0.96
  shift = Math.min(shift, free)
  const hinge = hinge0 + shift,
    Wk = selIt.W * k
  const edge = seen(hinge, Wk, lean)
  const stepAside = Math.max(0, left - (edge - gapL))
  // the right-hand page must not run into the books standing after it
  const shutEnd = left + (facingWidth(selIt, fy) + selIt.W * 0.3) * K + gapPx
  const pushed = Math.max(0, Math.min(free, hinge + Wk * Math.cos(rad(OPEN.ry)) + 26 - shutEnd))
  selIt.open = { hinge, extent: hinge - edge, lean, cover: 180 + OPEN.ry - lean, k, Wk }
  return { stepAside, pushed }
}

// made now: it stands where the row stood before this layout, and comes along with it
function placeFresh(c: ShelfCtx, it: Item, i: number, x: number, run: RowRun) {
  const fx = x + (i < c.sel ? -run.stepAside : i > c.sel ? run.pushed : 0) + run.from + it.T / 2
  it.setPose("spine", { immediate: true })
  it.to({ x: fx, y: run.ground, sc: 1, z: 0, ry: run.spineRy(fx) }, { immediate: true })
}

// the book in hand, shut or open; gives the width its place takes in the row (shut)
function placeHand(c: ShelfCtx, it: Item, x: number, run: RowRun) {
  const { K, fy, ground, immediate } = run
  const padL = it.W * K * 0.15,
    wf = facingWidth(it, fy) * K
  const shut = { x, w: wf + it.W * K * 0.3 }
  if (c.ajar && it.open) {
    const o = it.open
    it.slot = { x: o.hinge - o.extent, w: o.extent + o.Wk * Math.cos(rad(OPEN.ry)) }
    if (!it.busy) it.to({ x: o.hinge, y: ground, sc: o.k, ry: OPEN.ry, cover: o.cover, fan: OPEN.fan }, { immediate })
  } else {
    it.slot = shut
    if (!it.busy) it.to({ x: x + padL + ((it.T * K) / 2) * Math.sin(rad(fy)), y: ground, sc: K }, { immediate })
  }
  return shut.w
}

// a standing book; gives the width its place takes
function placeSpine(c: ShelfCtx, it: Item, i: number, x: number, run: RowRun) {
  const sx = i < c.sel ? x - run.stepAside : x + run.pushed
  it.slot = { x: sx, w: it.T }
  it.spineRy = run.spineRy(sx + it.T / 2)
  if (!it.busy) it.to({ x: sx + it.T / 2, y: run.ground, sc: 1, ...(it.pose === "spine" ? { ry: it.spineRy } : null) }, { immediate: run.immediate })
  return it.T
}

function placeRow(c: ShelfCtx, run: RowRun, startX: number) {
  let x = startX
  c.books.forEach((_, i) => {
    const it = c.items[i]
    if (!it) {
      x += (run.T[i] ?? 0) + run.gapPx // (a long row: a place out of sight, with no book made)
      return
    }
    if (c.fresh.delete(i) && run.long) placeFresh(c, it, i, x, run)
    x += (i === c.sel ? placeHand(c, it, x, run) : placeSpine(c, it, i, x, run)) + run.gapPx
    it.cam = run.cam
    it.shadowK = 1
  })
}

// where the book stands when it is shut; the label does not move when it opens in the hand
function rowLabel(c: ShelfCtx, m: Geo, r: { startX: number; T: number[]; gapPx: number; selIt: Item; K: number; fy: number }) {
  const { selIt, K } = r
  let bx = r.startX + selIt.W * K * 0.15
  for (let i = 0; i < c.sel; i++) bx += (r.T[i] ?? 0) + r.gapPx
  const lpad = parseFloat(getComputedStyle(c.dom.labelEl).paddingLeft) || 28
  const width = Math.min(m.W - 2 * lpad, Math.max(facingWidth(selIt, r.fy) * K, 620))
  m.label = { left: clamp(bx, lpad, m.W - lpad - width) - lpad, width }
}

// the row that fits the box: centred, no place to keep
function rowFits(c: ShelfCtx, m: Geo, total: number) {
  delete c.dom.room.dataset.place
  return { x: (m.W - total) / 2, from: 0 }
}

export function layoutRow(c: ShelfCtx, m0: Geo, immediate: boolean) {
  const { books, spineCm, app } = c
  const sel = c.sel
  const nBooks = books.length
  const maxHcm = Math.max(...books.map((b) => b.page.h))
  const fy = face(c)
  // the book in hand is nearer, so it is drawn a little larger, but never taller than the tallest spine
  const kOf = (b: Book) => Math.min(HAND, maxHcm / b.page.h)
  const selBook = sel >= 0 ? books[sel] : null
  const K = selBook ? kOf(selBook) : HAND
  const fcm = selBook ? (selBook.page.w * Math.cos(rad(fy)) + (spineCm[sel] ?? 0) * Math.sin(rad(fy)) + selBook.page.w * 0.3) * K : 0
  const othersCm = spineCm.reduce((s, t, i) => s + (i === sel ? 0 : t), 0)
  const { m, long, cm, pad } = rowScale(c, m0, maxHcm, fy, kOf)
  c.size.cm = cm
  c.size.pad = pad
  const selIt = sel >= 0 ? bookAt(c, sel) : null
  each(c, (it) => (Math.abs(it.cm - cm) > 0.01 || it.pad !== pad) && it.setSize(cm, pad))
  app.style.setProperty("--b3d-year", clamp(cm * 0.56, 7.5, 11).toFixed(1) + "px")
  app.style.removeProperty("--b3d-spine-cap")
  const gapPx = 2
  const total = othersCm * cm + pad * (nBooks - (selIt ? 1 : 0)) + fcm * cm + gapPx * (nBooks - 1)
  const ground = m.bottom - 52
  // a long lens, centred on the row: standing books show a sliver of their side, not a slab
  const cam = { P: ROW_P, ox: m.W / 2, oy: ground - maxHcm * cm * 0.56 }
  setCamera(c.dom.stage, cam)
  const spineRy = (cx: number) => 90 - 0.88 * ((Math.atan((cx - cam.ox) / cam.P) * 180) / Math.PI)
  // every place's width: a spine (Book3D's own sum, so a book not made yet has its width too), the book in hand shut
  const T = spineCm.map((t) => Math.max(8, Math.round(t * cm) + pad))
  const start = long ? longRow(c, m, { T, selIt, fy, K, immediate }) : rowFits(c, m, total)
  c.pin = null
  const open = selIt && c.ajar ? openInHand(c, m, { x: start.x, T, gapPx, selIt, K, fy, cam, ground }) : { stepAside: 0, pushed: 0 }
  placeRow(c, { K, fy, gapPx, ground, cam, spineRy, T, long, from: start.from, immediate, ...open }, start.x)
  m.ground = ground
  m.cm = cm
  if (selIt) rowLabel(c, m, { startX: start.x, T, gapPx, selIt, K, fy })
  if (immediate) placeLabel(c)
}
