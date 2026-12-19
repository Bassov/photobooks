// The pile (shelf.ts): the form of an upright tablet. The book in hand stands on the others lying flat, spines to
// the front.
import { setCamera } from "./book3d"
import { makeAll } from "./shelfBooks"
import { clamp, face, facingWidth, PILE_OPEN, rad, type Geo, type Item, type ShelfCtx } from "./shelfCtx"
import { placeLabel } from "./shelfLabel"

type PileRun = { cm: number; K: number; fy: number; handGround: number; handRoom: number; pileBottom: number; immediate: boolean }

// the book in hand stands just above the pile and takes the room that is left
function pileHand(c: ShelfCtx, m: Geo, it: Item, run: PileRun) {
  const { K, fy, handGround, immediate } = run
  it.shadowK = 1
  if (c.ajar) {
    const half = it.W * Math.cos(rad(PILE_OPEN.ry))
    // both edges lean towards the viewer and grow in perspective; fit the grown width to the box
    const lean = it.W * Math.sin(rad(-PILE_OPEN.ry))
    let k = 1
    for (let r = 0; r < 3; r++) k = clamp(((m.W - 56) * (2000 - lean * k)) / (2 * half * 2000), 0.3, 1.3)
    k = Math.min(k, run.handRoom / (it.H * 1.1))
    it.slot = { x: 10, w: m.W - 20 }
    if (!it.busy) it.to({ x: m.W / 2, y: handGround, sc: k }, { immediate })
    return
  }
  const wf = facingWidth(it, fy) * K
  const left = (m.W - wf) / 2
  it.slot = { x: left, w: wf }
  if (!it.busy) it.to({ x: left + ((it.T * K) / 2) * Math.sin(rad(fy)), y: handGround, sc: K }, { immediate })
}

// a book lying on the pile, its top at `y`; gives the pile's top above it
function pileLying(m: Geo, it: Item, i: number, y: number, run: PileRun) {
  const jitter = (((i * 37) % 11) - 5) * run.cm * 0.09
  it.slot = { x: 0, w: 0, y: y - it.T, h: it.T }
  if (!it.busy) it.to({ x: m.W / 2 + it.H / 2 + jitter, y: y - it.T / 2, sc: 1 }, { immediate: run.immediate })
  it.shadowK = y === run.pileBottom ? 1 : 0
  return y - it.T
}

export function layoutPile(c: ShelfCtx, m: Geo, immediate: boolean) {
  const { books, sel, app } = c
  const items = makeAll(c)
  const selIt = items[sel] || null
  const maxHcm = Math.max(...books.map((b) => b.page.h))
  // pile: the book in hand stands on top; the others lie flat below it, spines to the front
  const fy = face(c)
  // lying books run the width of the box, and each is thick enough to be a target for a finger
  // where the box has the height for it
  const cm = clamp((m.W - 30) / (maxHcm * 1.05), 4, 19)
  const lying = Math.max(1, items.length - (selIt ? 1 : 0))
  // (a finger needs 44 px; only a box too short to also show the book in hand gets less).
  // A short box gives its margins to the books: the eye sits lower, so the pile's top needs less clearance.
  const tight = m.h < 560
  const camUp = tight ? 36 : maxHcm * cm * 0.55 // how far above the pile's top the eye is
  const edge = tight ? 8 : 16,
    gap = tight ? 6 : 14
  const clearOf = (it: Item | undefined) => (it ? (it.W * (camUp + 30)) / (2000 - it.W) : 16)
  const thick = clamp((m.h - 2 * edge - gap - (tight ? 10 : 30) - 150) / lying, 24, 44)
  const pad = Math.max(0, Math.round(thick - Math.min(...items.map((it) => it.spineCm)) * cm))
  for (const it of items) if (Math.abs(it.cm - cm) > 0.01 || it.pad !== pad) it.setSize(cm, pad)
  app.style.setProperty("--b3d-year", "10px")
  app.style.setProperty("--b3d-spine-cap", "35cqw")
  const sumT = items.reduce((s, it, i) => s + (i === sel ? 0 : it.T), 0)
  const pileBottom = m.bottom - edge
  // the book in hand stands just above the pile and takes the room that is left
  const pileTop = pileBottom - sumT
  // (the top book of the pile shows its cover from above; the gap clears it)
  const topIt = items.find((_, i) => i !== sel)
  const handGround = pileTop - gap - clearOf(topIt)
  const handRoom = handGround - (m.top + edge)
  const K = selIt ? clamp(Math.min(handRoom / (selIt.H * 1.03), (m.W - 40) / facingWidth(selIt, fy)), 0.4, 1.3) : 1
  setCamera(c.dom.stage, { P: 2000, ox: m.W / 2, oy: handGround - camUp })
  const run: PileRun = { cm, K, fy, handGround, handRoom, pileBottom, immediate }
  let y = pileBottom
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i]
    if (!it) continue
    if (i === sel) pileHand(c, m, it, run)
    else y = pileLying(m, it, i, y, run)
  }
  m.ground = handGround
  m.cm = cm
  m.label = null
  placeLabel(c)
}
