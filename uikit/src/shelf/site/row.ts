// The long row (spec rd-shelf 4.2; the Studio's editor/full/screens/_shelf-row.js). The demo fits its row to the box
// by making every book smaller. Once that would make them smaller than 75 % of the size the room's height gives, every
// book is drawn at that size instead and the row runs out of the box, cut by its edge, no fade. These are the row's
// sums only (where each place begins, where the row may stand, which books are in sight); shelf.ts draws the books.

/** Under this share of the size the room's height gives, the fit gives way to the long row. */
export const LONG_AT = 0.75
/** Between two places, as the demo's row has it. */
export const GAP = 2
/** A book brought to hand has its place this far clear of the box's sides; the row's last place stops here too. */
export const EDGE = 96
/** Arriving, the place of the book in hand begins at this share of the box's width (150 at 1440). */
export const ARRIVE = 0.104
/** A book is made while its place reaches within this many px of the box (`_shelf-row.js` `seen`). */
export const SEEN = 40
/** A book that has left the box is removed this long after. */
export const GONE_MS = 400
/** The wheel: a line is 40 px, a page 0.8 of the box's width. */
const LINE = 40
const PAGE = 0.8

/** The places of the row: where each begins from the row's start, its width and the whole row's length. */
export interface RowPlaces {
  at: readonly number[]
  w: readonly number[]
  total: number
}

/** `byW`: the demo's width fit; `byH`: the size the room's height gives (both px per cm). */
export const isLong = (byW: number, byH: number) => byW < LONG_AT * byH

/** Where the place of the book in hand begins when the shelf arrives. */
export const arriveAt = (W: number) => Math.round(ARRIVE * W)

/** The places of `widths` (in px) laid one after another, `GAP` apart, the first beginning at 0. */
export function placesOf(widths: readonly number[]): RowPlaces {
  const at: number[] = []
  let x = 0
  widths.forEach((w, i) => {
    if (i) x += GAP
    at.push(x)
    x += w
  })
  return { at, w: widths, total: x }
}

/** Where the row's start may stand: its first place's left edge no further right than where the shelf arrives, its
 *  last place's right edge no further left than `EDGE` from the box's right side. */
export function stopsOf(row: RowPlaces, W: number) {
  const hi = arriveAt(W)
  return { lo: Math.min(hi, W - EDGE - row.total), hi }
}

export function clampStart(x: number, row: RowPlaces, W: number) {
  const { lo, hi } = stopsOf(row, W)
  return Math.max(lo, Math.min(hi, x))
}

/** A book brought to hand keeps its place's left edge at `left`; then, if the place is not inside [EDGE, W − EDGE],
 *  the row moves the shortest way until it is, and never past its stops. Returns the row's start. */
export function startFor(row: RowPlaces, i: number, left: number, W: number) {
  let x = left - (row.at[i] ?? NaN)
  const l = left,
    r = left + (row.w[i] ?? NaN)
  if (l < EDGE) x += EDGE - l
  else if (r > W - EDGE) x -= r - (W - EDGE)
  return clampStart(x, row, W)
}

/** The first and the last place that reach within `SEEN` px of the box at some moment while the row's start goes
 *  from `a` to `b` (a move brings in the books between): the books that must be made. */
export function seenRange(row: RowPlaces, W: number, a: number, b = a): [number, number] {
  const lo = Math.min(a, b),
    hi = Math.max(a, b)
  const n = row.at.length
  let first = 0
  while (first < n - 1 && hi + (row.at[first] ?? NaN) + (row.w[first] ?? NaN) <= -SEEN) first++
  let last = n - 1
  while (last > first && lo + (row.at[last] ?? NaN) >= W + SEEN) last--
  return [first, last]
}

/** How far a wheel event moves the row, in px: the larger of its two deltas. */
export function wheelPx(e: { deltaX: number; deltaY: number; deltaMode: number }, W: number) {
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  return d * (e.deltaMode === 1 ? LINE : e.deltaMode === 2 ? PAGE * W : 1)
}
