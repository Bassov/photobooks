// The map of a long row (spec rd-shelf 4.3, shelf.ts): under the count while the row is long (`.is-long`); on a
// phone, in a band under the strip while the strip runs sideways (`.is-mapped`). Each is made the first time it is
// wanted.
import { makeMap, PHONE_MAP, WIDE_MAP, type ShelfMap } from "./map"
import { GAP, type RowPlaces } from "./row"
import { listen, local, type ShelfCtx } from "./shelfCtx"
import { layout } from "./shelfLayout"
import { openBook, select } from "./shelfSelect"

export function wide(c: ShelfCtx): ShelfMap {
  if (c.wideMap) return c.wideMap
  const map = (c.wideMap = makeMap(c.books, WIDE_MAP))
  c.q(".ps-top-r").append(map.el)
  hearMap(c, map)
  hearWide(c, map)
  return map
}

export function phone(c: ShelfCtx): ShelfMap {
  if (c.phoneMap) return c.phoneMap
  const band = c.dom.band
  const map = (c.phoneMap = makeMap(c.books, PHONE_MAP))
  band.style.width = map.width + 16 + "px"
  band.append(map.el)
  c.dom.rack.append(band)
  hearMap(c, map)
  hearBand(c, map)
  return map
}

// the column under a pointer, in a map's own px
const mapX = (c: ShelfCtx, map: { el: HTMLElement }, e: { clientX: number; clientY: number }) =>
  local(c, e).x - local(c, { clientX: map.el.getBoundingClientRect().left, clientY: 0 }).x

// the books the frame holds now
function framed(c: ShelfCtx) {
  const r = c.geo?.row,
    s = c.geo?.strip,
    W = c.geo?.W ?? c.app.clientWidth
  if (c.mode === "row" && r) return r.at.filter((at, i) => r.x + at >= 0 && r.x + at + (r.w[i] ?? 0) <= W).length
  if (c.mode === "strip" && s) return Math.max(1, Math.floor((W - Math.max(0, s.x0)) / s.slot))
  return 1
}

// a map's key: the book it brings to hand, or `null` when the key is not the map's
function mapKey(c: ShelfCtx, k: string): (() => void) | null {
  if (k === "ArrowRight" || k === "ArrowLeft") return () => select(c, c.sel + (k === "ArrowRight" ? 1 : -1))
  if (k === "Home" || k === "End") return () => select(c, k === "End" ? c.books.length - 1 : 0, { edge: k === "End" ? "end" : "start" })
  if (k === "PageDown" || k === "PageUp") return () => select(c, c.sel + (k === "PageDown" ? 1 : -1) * framed(c))
  if (k === "Enter") return () => openBook(c, 0)
  return null
}

// keys on the map (one stop, before the row): ← → the next book, Home / End the ends, Page Up / Down by the books
// in the frame, Enter opens
function hearMap(c: ShelfCtx, map: ShelfMap) {
  listen(c, map.el, "keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const act = mapKey(c, e.key)
    if (!act) return
    act()
    e.preventDefault()
    e.stopPropagation()
  })
}

// A wide map: the pointer on a column lifts its tick and names the book at once; a press and release within 3 px
// brings it to hand; a press that moves further drags the frame, the row moving with it at once, the book in hand
// kept (spec rd-shelf 4.3, Designer decisions).
// the row's start that puts the place at fractional index `f` (between two places, in proportion) at the box's left
const placeAt = (r: RowPlaces, f: number) => {
  const n = r.at.length
  if (f <= 0) return f * ((r.w[0] ?? 0) + GAP)
  if (f >= n - 1) return (r.at[n - 1] ?? 0) + (f - n + 1) * ((r.w[n - 1] ?? 0) + GAP)
  const i = Math.floor(f)
  const a = r.at[i] ?? 0
  return a + (f - i) * ((r.at[i + 1] ?? 0) - a)
}
const indexOfPlace = (r: RowPlaces, v: number) => {
  const n = r.at.length
  if (v <= 0) return v / ((r.w[0] ?? 0) + GAP)
  let i = 0
  while (i < n - 1 && (r.at[i + 1] ?? Infinity) <= v) i++
  if (i >= n - 1) return n - 1 + (v - (r.at[n - 1] ?? 0)) / ((r.w[n - 1] ?? 0) + GAP)
  const a = r.at[i] ?? 0
  return i + (v - a) / ((r.at[i + 1] ?? 0) - a)
}

type MapPress = { id: number; x: number; far: boolean; grab: number }

function wideDown(c: ShelfCtx, map: ShelfMap, e: PointerEvent): MapPress | null {
  const r = c.geo?.row
  if (!r || c.mode !== "row" || (e.pointerType === "mouse" && e.button !== 0)) return null
  e.preventDefault()
  try {
    map.el.setPointerCapture(e.pointerId)
  } catch {
    /* the pointer is gone already */
  }
  // where the frame was caught, in columns from the row's start at the box's left (outside the frame: its middle)
  const x = mapX(c, map, e) / map.step
  const first = r.at.findIndex((at, i) => r.x + at >= 0 && r.x + at + (r.w[i] ?? 0) <= (c.geo?.W ?? 0))
  const n = framed(c)
  const inside = first >= 0 && x >= first && x <= first + n
  return { id: e.pointerId, x: e.clientX, far: false, grab: inside ? x - indexOfPlace(r, -r.x) : n / 2 }
}

function wideMove(c: ShelfCtx, map: ShelfMap, press: MapPress | null, e: PointerEvent) {
  if (!press || e.pointerId !== press.id) {
    if (c.mode === "row" && e.pointerType !== "touch") map.over(map.indexAt(mapX(c, map, e)))
    return
  }
  const r = c.geo?.row
  if (!r || (!press.far && Math.abs(e.clientX - press.x) <= 3)) return
  if (!press.far) {
    press.far = true
    map.el.classList.add("is-drag")
    map.over(-1)
  }
  c.pin = { x: -placeAt(r, mapX(c, map, e) / map.step - press.grab) }
  layout(c, { immediate: true })
}

function hearWide(c: ShelfCtx, map: ShelfMap) {
  let press: MapPress | null = null
  listen(c, map.el, "pointerdown", (e) => {
    const p = wideDown(c, map, e)
    if (p) press = p
  })
  listen(c, map.el, "pointermove", (e) => wideMove(c, map, press, e))
  const end = (e: PointerEvent) => {
    const p = press
    if (!p || e.pointerId !== p.id) return
    press = null
    map.el.classList.remove("is-drag")
    if (p.far || e.type !== "pointerup") return
    const i = map.indexAt(mapX(c, map, e))
    select(c, i)
    if (e.pointerType !== "touch") map.over(i)
  }
  listen(c, map.el, "pointerup", end)
  listen(c, map.el, "pointercancel", end)
  listen(c, map.el, "pointerleave", () => !press && map.over(-1))
}

// A phone's band: a thumb put on it and run along it brings the book under it to hand with the strip's own swap,
// its spine kept in the strip's view (spec rd-shelf 4.3).
function hearBand(c: ShelfCtx, map: ShelfMap) {
  const band = c.dom.band
  let id: number | null = null
  const pick = (e: PointerEvent) => {
    const i = map.indexAt(mapX(c, map, e))
    if (i !== c.sel) select(c, i)
  }
  listen(c, band, "pointerdown", (e) => {
    if (c.mode !== "strip" || (e.pointerType === "mouse" && e.button !== 0)) return
    e.preventDefault()
    id = e.pointerId
    try {
      band.setPointerCapture(e.pointerId)
    } catch {
      /* the pointer is gone already */
    }
    pick(e)
  })
  listen(c, band, "pointermove", (e) => e.pointerId === id && pick(e))
  const end = (e: PointerEvent) => {
    if (e.pointerId === id) id = null
  }
  listen(c, band, "pointerup", end)
  listen(c, band, "pointercancel", end)
}
