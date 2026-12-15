import { createContext } from "react"
import type { Photo, Spread } from "./book"
import type { Gap, PageSide } from "../types"
import { type Frame, type Layout, LAYOUTS, SPREAD_MM } from "./layouts"

/* The places that take what the pointer carries, besides a frame (rd-book hand-off 4.3, Designer spec rd-book 4.3,
   §7 B6): the white of a page, the gap between two spreads of the whole book, the cover. A spread holds 6 photos at
   most (the engine's number); a full one is no target. A spread that takes photos lays itself out again (`relaid`).
   Kit only: the layout a spread takes is the demo's rule, not the engine's. */

/** A spread holds this many photos at most (hand-off 4.3). */
export const MAX_ON_SPREAD = 6
/** The toasts of the hand-off 4.3. */
export const FULL = "A spread takes 6 photos at most. Drop it on a photo to swap the two."
export const RELAID = "Added. The spread laid itself out again."

/** The toast after photos joined a spread: all of them, or how many of the carried ones. */
export const relaidToast = (added: number, carried: number) =>
  added === carried ? RELAID : `${String(added)} of ${String(carried)} photos added. The spread laid itself out again.`

/** The toast after photos joined a single first or last page (rd-prod-w2-1 4.7): "page" where it says "spread". */
export const pageWords = (text: string) => text.replace("The spread laid itself", "The page laid itself")

/** The toast after photos made a new spread in the whole book. */
export const newSpreadToast = (pages: string, n: number) =>
  `Pages ${pages} added with ${n === 1 ? "1 photo" : `${String(n)} photos`}.`

export type { Gap, PageSide } from "../types"

/** Tray photos are in the hand: every white page of a spread that is not full shows its dashed outline. */
export const DropsContext = createContext(false)

const EPS = 1e-6

/** The pages of a layout that no frame touches (the white of a page). */
export function whitePages(layout: Layout): readonly PageSide[] {
  const left = layout.frames.some((f) => f.x < 0.5 - EPS)
  const right = layout.frames.some((f) => f.x + f.w > 0.5 + EPS)
  return [...(left ? [] : (["L"] as const)), ...(right ? [] : (["R"] as const))]
}

/** How many photos a spread holds. */
export const photosOn = (spread: Pick<Spread, "photos">) => spread.photos.filter((p) => p !== null).length

/** A spread with 6 photos takes no more. */
export const isFull = (spread: Pick<Spread, "photos">) => photosOn(spread) >= MAX_ON_SPREAD

/** The page grid of the layouts: 18 mm margins, 5 mm gaps (Designer spec rd-book 4.6, `Contact sheet`). */
const MARGIN = 18
const GAP = 5
const PAGE_W = SPREAD_MM.w / 2

/** A frame in millimetres on page `side` as a fraction of the spread. */
const mm = (side: 0 | 1, x: number, y: number, w: number, h: number): Frame => ({
  x: (side * PAGE_W + x) / SPREAD_MM.w,
  y: y / SPREAD_MM.h,
  w: w / SPREAD_MM.w,
  h: h / SPREAD_MM.h,
})

/** `k` frames on one page inside its margins: one, two side by side, or a large one beside two stacked. */
function pageFrames(side: 0 | 1, k: number): Frame[] {
  const w = PAGE_W - 2 * MARGIN
  const h = SPREAD_MM.h - 2 * MARGIN
  if (k <= 0) return []
  if (k === 1) return [mm(side, MARGIN, MARGIN, w, h)]
  const half = (w - GAP) / 2
  if (k === 2) return [mm(side, MARGIN, MARGIN, half, h), mm(side, MARGIN + half + GAP, MARGIN, half, h)]
  const big = (w - GAP) * 0.6
  const small = w - GAP - big
  const low = (h - GAP) / 2
  return [
    mm(side, MARGIN, MARGIN, big, h),
    mm(side, MARGIN + big + GAP, MARGIN, small, low),
    mm(side, MARGIN + big + GAP, MARGIN + low + GAP, small, low),
  ]
}

/** The layout a spread of `n` photos lays itself out on (1 to 6): the first of the ten with as many frames, else
 *  the photos shared by the pages, the left one taking the larger half. */
export function relaid(n: number): Layout {
  const same = LAYOUTS.find((l) => l.frames.length === n)
  if (same) return same
  const left = Math.ceil(n / 2)
  return {
    id: `relaid-${String(n)}`,
    name: "As laid out",
    frames: [...pageFrames(0, left), ...pageFrames(1, n - left)],
  }
}

/** `spread` with `photos` joined on page `side` (first on the left page, last on the right one), as many as it
 *  still holds and that are not on it yet, laid out again. Null when none could join. */
export function joined(spread: Spread, photos: readonly Photo[], side: PageSide): { spread: Spread; added: number } | null {
  const on = spread.photos.filter((p): p is Photo => p !== null)
  const fresh = photos.filter((p) => !on.some((o) => o.id === p.id)).slice(0, MAX_ON_SPREAD - on.length)
  if (fresh.length === 0) return null
  const all = side === "L" ? [...fresh, ...on] : [...on, ...fresh]
  return { spread: { ...spread, layout: relaid(all.length), photos: all }, added: fresh.length }
}

/** A new spread of `photos` (6 at most), laid out. */
export function spreadOf(photos: readonly Photo[]): Spread {
  const some = photos.slice(0, MAX_ON_SPREAD)
  return { pages: "", layout: relaid(some.length), photos: some }
}

/** Half the 18 px gap: the pointer this near the middle of a gap is over it. */
const REACH = 9
/** The line's left edge stands this far past the cell before it (the middle of the 18 px gap less half its 3 px). */
const AFTER = 7.5
const BEFORE = 10.5

/** The gap of the whole book's grid under the pointer (Designer spec rd-book 4.3): between two spreads, before the
 *  first and after the last, never beside the cover nor past the back endpaper. A single first or last page (its cell
 *  `data-side`, rd-prod-w2-1 §3.6) keeps its place: no gap before page 1 nor after the last page. Where a row ends
 *  between the two the line stands after the row's last cell or before the next row's first, whichever is nearer
 *  the pointer. The cells' own boxes are read (the cells beside the line step aside by their children's
 *  `translate`). */
export function gapAt(grid: HTMLElement, x: number, y: number): Gap | null {
  const wrap = grid.parentElement
  if (!wrap) return null
  const o = wrap.getBoundingClientRect()
  const kids = Array.from(grid.children)
  const spreads = kids.length - 4
  const single = (i: number) => kids[i]?.hasAttribute("data-side") === true
  const from = single(2) ? 1 : 0
  const to = single(spreads + 1) ? spreads - 1 : spreads
  const box = (i: number) => {
    const el = kids[i]
    if (!el) return null
    const r = el.getBoundingClientRect()
    const paper = el.firstElementChild?.getBoundingClientRect().height ?? r.height
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, paper }
  }
  const found: { gap: Gap | null; d: number } = { gap: null, d: REACH }
  const consider = (left: number, row: NonNullable<ReturnType<typeof box>>, gap: Omit<Gap, "left" | "top" | "height">) => {
    if (y < row.top || y > row.bottom + 10) return
    const d = Math.abs(x - (left + 1.5))
    if (d > found.d || (found.gap && d === found.d)) return
    found.gap = { ...gap, left: left - o.left, top: row.top - o.top, height: row.paper }
    found.d = d
  }
  for (let at = from; at <= to; at++) {
    const a = box(at + 1)
    const b = box(at + 2)
    if (!a || !b) continue
    if (Math.abs(a.top - b.top) < 1) {
      consider(a.right + AFTER, a, { at, l: at + 1, r: at + 2 })
    } else {
      consider(a.right + AFTER, a, { at, l: at + 1, r: null })
      consider(b.left - BEFORE, b, { at, l: null, r: at + 2 })
    }
  }
  return found.gap
}
