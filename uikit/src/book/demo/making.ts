/* rd-book B17, B18: the making of the book from its folder (hand-off 4.1, Studio `02e`, `02f`; spec rd-book 4.1).
   One timeline with the hand-off's numbers, ported from the Studio's demo (`editor/making.js`, `fx.js`): the photos
   land on the table as a contact sheet while the folder is read, change places into date order, then fly into the
   whole book under the sheet; then the book. */

/** Where the making stands: the folder read photo by photo, the sort, the flight into the book, the finished book. */
export type MakingPhase = "read" | "sort" | "fly" | "book"

const AFTER: Record<MakingPhase, MakingPhase> = { read: "sort", sort: "fly", fly: "book", book: "book" }

/** The phase after this one. */
export function nextPhase(phase: MakingPhase): MakingPhase {
  return AFTER[phase]
}

/** The kit's reading pace (hand-off C6): the whole folder in about 3 s, one photo every 25 … 200 ms. */
export const READ = { total: 3000, min: 25, max: 200 } as const
/** In the kit one photo of a folder of `photos` is read every `clamp(25, 3000 / photos, 200)` ms, rounded (91 → 33,
 *  38 → 79, 10 → 200; the tray counts them). The product reads at disk speed. */
export const readMs = (photos: number) =>
  Math.round(Math.min(READ.max, Math.max(READ.min, READ.total / photos)))
/** A scenario opens on its still and holds it this long before it plays on (spec 4.1). */
export const STILL_MS = 1200

/** The landing (hand-off 4.1): 420 ms on the spring, from 46 px above, turned up to 6° either way, 1.22 of its
 *  size, fading in over the first 35 %. */
export const LAND = { ms: 420, rise: 46, scale: 1.22, fade: 0.35, turn: 6 } as const
/** The sort: 460 ms each, at most 9 ms apart (280 ms for the whole sheet); then 160 ms before the next phase. */
export const SORT = { ms: 460, maxGap: 9, spread: 280, after: 160 } as const

/** The status line while the photos are sorted (hand-off 4.1). */
export const SORTED_BY_DATE = "Sorted by date taken"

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
/** How long the sort takes from its start to the next phase. */
export const sortTotal = (n: number) => SORT.ms + n * sortGap(n) + SORT.after

/** The turn a photo lands with, −6° … 6° (the Studio's spread of turns). */
export const landTurn = (i: number) => ((i * 37) % 13) - LAND.turn

/** The contact sheet's grid: the largest cells that fit the table less 64 px of width and 56 of height, 1.42 to 1,
 *  at most 230 wide; the sheet centred. 38 photos on a table of 1440 × 746: 8 columns of 172 × 121.13. */
export interface Sheet {
  cols: number
  rows: number
  cw: number
  ch: number
  x0: number
  y0: number
}

export const SHEET = { padW: 64, padH: 56, ratio: 1.42, maxW: 230 } as const

export function contactSheet(n: number, width: number, height: number): Sheet {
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
export function photoBox(sheet: Sheet, i: number, ratio: number): Box {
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

/** The cell each photo goes to when sorted by when it was taken (the earliest first). */
export function dateOrder(taken: readonly number[]): number[] {
  const ranked = taken.map((t, i) => ({ t, i })).sort((a, b) => a.t - b.t || a.i - b.i)
  const cell = new Array<number>(taken.length).fill(0)
  ranked.forEach(({ i }, k) => {
    cell[i] = k
  })
  return cell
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

/** The status line while the photos fly (hand-off 4.1). */
export const layingOut = (pages: number) => `Laying out ${String(pages)} pages`

/** One cell every clamp(50, 1500 / cells, 120) ms (17 cells: 88). */
export const flyStep = (cells: number) => Math.max(50, Math.min(120, 1500 / Math.max(1, cells)))

/** When the whole book's cell `i` (in reading order, the cover first) comes in, in steps: the front endpaper first,
 *  the spreads, the back endpaper and the back cover, the cover last. */
export const cellOrder = (i: number, cells: number) => (i === 0 ? cells - 1 : i - 1)

/** The whole book's cell of spread `s`: after the cover and the front endpaper. */
export const spreadCell = (s: number) => s + 2

/** The cover, the two endpapers and the back cover around the spreads. */
export const cellsOf = (spreads: number) => spreads + 4

/** How long the flight takes from its start to the finished book (17 cells: 2116 ms). */
export const flyTotal = (cells: number) => cells * flyStep(cells) + FLY.tail

/** One photo's way from the sheet to a frame: when it leaves and when it lands, from the flight's start. */
export interface Flight {
  photo: string
  spread: number
  frame: number
  delay: number
  lands: number
}

/** The flights into the book. `spreads`: each spread's frames, the id of the sheet's photo in each (`null`: an empty
 *  frame). A photo of the sheet flies once: a frame whose photo has flown already takes the first of `spare` (photos
 *  the book counts as placed that are in no frame) not flown yet. */
export function flightPlan(spreads: readonly (readonly (string | null)[])[], spare: readonly string[]): Flight[] {
  const cells = cellsOf(spreads.length)
  const step = flyStep(cells)
  const flown = new Set<string>()
  const rest = spare.filter((id) => !spreads.some((frames) => frames.includes(id)))
  return spreads.flatMap((frames, spread) => {
    const start = cellOrder(spreadCell(spread), cells) * step + FLY.leave
    const out: Flight[] = []
    frames.forEach((id, frame) => {
      const photo = id === null ? undefined : flown.has(id) ? rest.find((x) => !flown.has(x)) : id
      if (photo === undefined) return
      flown.add(photo)
      const delay = start + out.length * FLY.apart
      out.push({ photo, spread, frame, delay, lands: delay + FLY.ms })
    })
    return out
  })
}

/** The photos landed `t` ms into the flight. */
export const landedBy = (plan: readonly Flight[], t: number) => plan.filter((f) => f.lands <= t).map((f) => f.photo)

/** `hold=1` in the address's query keeps a scenario's still (checks and parity measure there). */
export function isHeld(hash: string = location.hash): boolean {
  const q = hash.indexOf("?")
  return q >= 0 && new URLSearchParams(hash.slice(q + 1)).get("hold") === "1"
}
