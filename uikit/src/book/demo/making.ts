/* rd-book B17, B18: the making of the book from its folder (hand-off 4.1, Studio `02e`, `02f`; spec rd-book 4.1).
   One timeline with the hand-off's numbers, ported from the Studio's demo (`editor/making.js`, `fx.js`): the photos
   land on the table as a contact sheet while the folder is read, change places into date order, then fly into the
   whole book under the sheet; then the book. The numbers `Making` reads live in `Making/timing.ts` (rd-prod-w2 K6). */

import { cellOrder, FLY, type Flight, flyStep, SORT, sortGap, spreadCell } from "../Making/timing"

export {
  type Box,
  cellOrder,
  contactSheet,
  EASE_OUT,
  FLY,
  type Flight,
  flyStep,
  LAND,
  landTurn,
  type MakingSheet as Sheet,
  photoBox,
  SHEET,
  SOFT,
  softTimeAt,
  SORT,
  SORT_HALF,
  sortGap,
  SPRING,
  spreadCell,
} from "../Making/timing"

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

/** The status line while the photos are sorted (hand-off 4.1). */
export const SORTED_BY_DATE = "Sorted by date taken"

/** How long the sort takes from its start to the next phase. */
export const sortTotal = (n: number) => SORT.ms + n * sortGap(n) + SORT.after

/** The cell each photo goes to when sorted by when it was taken (the earliest first). */
export function dateOrder(taken: readonly number[]): number[] {
  const ranked = taken.map((t, i) => ({ t, i })).sort((a, b) => a.t - b.t || a.i - b.i)
  const cell = new Array<number>(taken.length).fill(0)
  ranked.forEach(({ i }, k) => {
    cell[i] = k
  })
  return cell
}

/** The status line while the photos fly (hand-off 4.1). */
export const layingOut = (pages: number) => `Laying out ${String(pages)} pages`

/** The cover, the two endpapers and the back cover around the spreads. */
export const cellsOf = (spreads: number) => spreads + 4

/** How long the flight takes from its start to the finished book (17 cells: 2116 ms). */
export const flyTotal = (cells: number) => cells * flyStep(cells) + FLY.tail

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
