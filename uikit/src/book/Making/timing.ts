/* The making's timing and geometry (rd-prod-w2 §3 K6): the hand-off's numbers `Making` reads (hand-off 4.1, Studio
   `editor/making.js`, `fx.js`), with no sample data behind them. `demo/making.ts` re-exports them beside the
   demo's own timeline. */

/** The landing (hand-off 4.1): 420 ms on the spring, from 46 px above, turned up to 6° either way, 1.22 of its
 *  size, fading in over the first 35 %. */
export const LAND = { ms: 420, rise: 46, scale: 1.22, fade: 0.35, turn: 6 } as const
/** The sort: 460 ms each, at most 9 ms apart (280 ms for the whole sheet); then 160 ms before the next phase. */
export const SORT = { ms: 460, maxGap: 9, spread: 280, after: 160 } as const

/** The kit's `--ease-spring` (Studio `fx.js` SPRING), for the Web Animations API. */
export const SPRING = "linear(0, 0.19 5%, 0.56 12%, 0.86 20%, 1.02 28%, 1.07 35%, 1.06 43%, 1.02 55%, 1 70%, 1)"
/** The kit's `--ease-out` (Studio `fx.js` OUT): a cell coming into the whole book. */
export const EASE_OUT = "cubic-bezier(0.2, 0.8, 0.2, 1)"
/** The Studio's soft settle (`fx.js` SOFT): the sort's curve. */
const SOFT_POINTS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.06, 0.12],
  [0.14, 0.42],
  [0.23, 0.72],
  [0.33, 0.92],
  [0.43, 1.01],
  [0.53, 1.03],
  [0.68, 1.01],
  [1, 1],
]
export const SOFT = `linear(${SOFT_POINTS.map(([t, y], i) =>
  i === 0 || i === SOFT_POINTS.length - 1 ? String(y) : `${String(y)} ${String(Math.round(t * 100))}%`,
).join(", ")})`

/** The share of the sort's time at which the soft curve first reaches `y` of the way (0.5: half-way there). */
export function softTimeAt(y: number): number {
  for (let i = 1; i < SOFT_POINTS.length; i++) {
    const [t0, y0] = SOFT_POINTS[i - 1] ?? [0, 0]
    const [t1, y1] = SOFT_POINTS[i] ?? [1, 1]
    if (y1 >= y) return t0 + ((t1 - t0) * (y - y0)) / (y1 - y0)
  }
  return 1
}

/** The share of the sort's time at which a photo is half-way to its new cell in distance (BM02's still). */
export const SORT_HALF = softTimeAt(0.5)

/** The gap between two photos' sorts. */
export const sortGap = (n: number) => Math.min(SORT.maxGap, SORT.spread / Math.max(1, n))

/** The turn a photo lands with, −6° … 6° (the Studio's spread of turns). */
export const landTurn = (i: number) => ((i * 37) % 13) - LAND.turn

/** The contact sheet's grid: the largest cells that fit the table less 64 px of width and 56 of height, 1.42 to 1,
 *  at most 230 wide; the sheet centred. 38 photos on a table of 1440 × 746: 8 columns of 172 × 121.13. */
export interface MakingSheet {
  cols: number
  rows: number
  cw: number
  ch: number
  x0: number
  y0: number
}

export const SHEET = { padW: 64, padH: 56, ratio: 1.42, maxW: 230 } as const

export function contactSheet(n: number, width: number, height: number): MakingSheet {
  const w = width - SHEET.padW
  const h = height - SHEET.padH
  let best = { cw: 0, cols: 1, rows: Math.max(1, n) }
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols)
    const cw = Math.min(w / cols, (h / rows) * SHEET.ratio, SHEET.maxW)
    if (cw > best.cw) best = { cw, cols, rows }
  }
  const ch = best.cw / SHEET.ratio
  return { ...best, ch, x0: (width - best.cols * best.cw) / 2, y0: (height - best.rows * ch) / 2 }
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** A photo in cell `i`: 7 % of the cell free on each side (5 px at least), its own proportions, centred. */
export function photoBox(sheet: MakingSheet, i: number, ratio: number): Box {
  const cx = sheet.x0 + (i % sheet.cols) * sheet.cw
  const cy = sheet.y0 + Math.floor(i / sheet.cols) * sheet.ch
  const pad = Math.max(5, sheet.cw * 0.07)
  let w = sheet.cw - 2 * pad
  let h = w / ratio
  if (h > sheet.ch - 2 * pad) {
    h = sheet.ch - 2 * pad
    w = h * ratio
  }
  return { x: cx + (sheet.cw - w) / 2, y: cy + (sheet.ch - h) / 2, w, h }
}

/** Into the book (hand-off 4.1, Studio `02f`): a cell fades in over 380 ms from 0.94 of its size; a photo leaves
 *  90 ms after its cell starts, 45 ms after the photo before it on the spread, and flies 520 ms to its frame, which
 *  waits as ink at 7 %; the photos the plan did not use fly to the tray after the last cell, 480 ms; the whole takes
 *  cells × step + 620 ms. BM03's still is 900 ms in. Under reduced motion the sheet cross-fades in 240 ms. */
export const FLY = {
  cellMs: 380,
  cellFrom: 0.94,
  leave: 90,
  apart: 45,
  ms: 520,
  toTray: 480,
  tail: 620,
  still: 900,
  fade: 240,
  wait: "rgba(18, 19, 17, 0.07)",
} as const

/** One cell every clamp(50, 1500 / cells, 120) ms (17 cells: 88). */
export const flyStep = (cells: number) => Math.max(50, Math.min(120, 1500 / Math.max(1, cells)))

/** When the whole book's cell `i` (in reading order, the cover first) comes in, in steps: the front endpaper first,
 *  the spreads, the back endpaper and the back cover, the cover last. */
export const cellOrder = (i: number, cells: number) => (i === 0 ? cells - 1 : i - 1)

/** The whole book's cell of spread `s`: after the cover and the front endpaper. */
export const spreadCell = (s: number) => s + 2

/** One photo's way from the sheet to a frame: when it leaves and when it lands, from the flight's start. */
export interface Flight {
  photo: string
  spread: number
  frame: number
  delay: number
  lands: number
}
