import type { ResolvedItem } from '../../../core'

/*
 * The places that take what the pointer carries (Spec rd-prod-w2 §9 P13; the kit's `book/demo/dropPlaces.ts` and
 * `useCarry.ts`, rd-book hand-off 4.3): today's drop rules (`src/editor/dropTargets.ts`: a frame takes a photo, a
 * gap between spreads makes a new one) as the kit draws them: a frame, the white of a page (`PageDrop`), a gap of
 * the whole book (`InsertLine`). A spread holds 6 photos at most; a full one takes no page drop. The whole book has
 * no gap before page 1 or after the last page (rd-prod-w2-1 §9).
 */

/** A spread holds this many photos at most (the kit's `MAX_ON_SPREAD`, hand-off 4.3). */
export const MAX_ON_SPREAD = 6

/** The kit's words (`book/demo/dropPlaces.ts`, `BookDemo.tsx`, `Flatplan/Plan.tsx`); the demo is no door, so they
 *  are copied here and the e2e pins them to the kit's own. */
export const FULL =
  'A spread takes 6 photos at most. Drop it on a photo to swap the two.'
export const NEW_SPREAD = 'New spread'

/** The toast after several photos were dropped on a spread: all of them, or how many of the carried ones. */
export const addedToast = (added: number, carried: number): string =>
  added === carried
    ? `${String(added)} photos added`
    : `${String(added)} of ${String(carried)} photos added. The rest stay in the tray`

/** The toast after photos made a new spread in the whole book. */
export const newSpreadToast = (pages: string, n: number): string =>
  `Pages ${pages} added with ${n === 1 ? '1 photo' : `${String(n)} photos`}.`

/** A page of a spread: the kit's `PageSide`. */
export type PageSide = 'L' | 'R'

/** A frame that takes a photo, in fractions of the paper's box (topmost last), with its page. */
export interface DropFrame {
  frameId: string
  x: number
  y: number
  w: number
  h: number
  filled: boolean
  side: PageSide
}

/**
 * The frames of a spread that take a carried photo: photo frames of its own, unlocked (a text frame, a locked one
 * and a master's item take none, as `takesPhoto`). A pair's frame is on the page its middle is on; a single page's
 * frames are all on `single`.
 */
export function dropFrames(
  items: readonly ResolvedItem[],
  widthMm: number,
  heightMm: number,
  single: PageSide | null,
): DropFrame[] {
  return items
    .filter(
      (item) =>
        item.text === undefined && item.locked !== true && item.parent !== true,
    )
    .map((item) => {
      const x = item.rectMm.x / widthMm
      const w = item.rectMm.width / widthMm
      return {
        frameId: item.frameId,
        x,
        y: item.rectMm.y / heightMm,
        w,
        h: item.rectMm.height / heightMm,
        filled: item.assetId !== undefined,
        side: single ?? (x + w / 2 < 0.5 ? 'L' : 'R'),
      }
    })
}

/** How many photos a spread holds. */
export const placedOn = (frames: readonly DropFrame[]): number =>
  frames.filter((f) => f.filled).length

/** The first empty frame on page `side`, else null. */
export function firstEmptyOn(
  frames: readonly DropFrame[],
  side: PageSide,
): string | null {
  return frames.find((f) => !f.filled && f.side === side)?.frameId ?? null
}

/** The pages that show the kit's `PageDrop` while tray photos are carried: a page with an empty frame of a spread
 *  that is not full. */
export function pageDrops(frames: readonly DropFrame[]): PageSide[] {
  if (placedOn(frames) >= MAX_ON_SPREAD) return []
  return (['L', 'R'] as const).filter(
    (side) => firstEmptyOn(frames, side) !== null,
  )
}

/** Where the carry comes from: the tray, or a frame of the spread on the table. */
export type CarrySource = { kind: 'tray' } | { kind: 'frame'; frameId: string }

/** Where a drop on the spread on the table goes. */
export type SpreadAim =
  | { kind: 'frame'; frameId: string; filled: boolean }
  | { kind: 'page'; side: PageSide; frameId: string }
  | { kind: 'full' }

const inside = (f: DropFrame, x: number, y: number) =>
  x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h

/**
 * What lies under the pointer at (`x`, `y`), fractions of the paper's box: the topmost frame that takes a photo
 * (not the frame the photo came from); for tray photos else the page under it if it shows a `PageDrop`, or `full`
 * on a spread of 6 photos (a filled frame still takes its place). `single`: a single page's side.
 */
export function aimOnSpread(
  frames: readonly DropFrame[],
  x: number,
  y: number,
  from: CarrySource,
  single: PageSide | null,
): SpreadAim | null {
  if (x < 0 || x > 1 || y < 0 || y > 1) return null
  const hit = frames.findLast((f) => inside(f, x, y))
  if (from.kind === 'frame') {
    return hit === undefined || hit.frameId === from.frameId
      ? null
      : { kind: 'frame', frameId: hit.frameId, filled: hit.filled }
  }
  const full = placedOn(frames) >= MAX_ON_SPREAD
  if (hit !== undefined && (hit.filled || !full)) {
    return { kind: 'frame', frameId: hit.frameId, filled: hit.filled }
  }
  if (full) return { kind: 'full' }
  const side = single ?? (x < 0.5 ? 'L' : 'R')
  const frameId = firstEmptyOn(frames, side)
  return frameId === null ? null : { kind: 'page', side, frameId }
}

/** A cell of the whole book's grid, in window px: its box and its paper's height. */
export interface CellBox {
  left: number
  right: number
  top: number
  bottom: number
  paper: number
}

/** The gap a carry would land in: the new spread's index and the kit's `InsertLine` box (px from `origin`). */
export interface PlanGap {
  at: number
  left: number
  top: number
  height: number
}

/** Half the 18 px gap: the pointer this near the middle of a gap is over it (the kit's `gapAt`). */
const REACH = 9
/** The line's left edge stands this far past the cell before it (the middle of the 18 px gap less half its 3 px). */
const AFTER = 7.5
const BEFORE = 10.5
/** Under a row, the pointer still reaches its gaps this far. */
const BELOW = 10

/**
 * The gap of the whole book under the pointer (the kit's `gapAt`, Designer spec rd-book 4.3) over the spread
 * cells in order: between two spreads only, never before page 1 nor after the last page (rd-prod-w2-1 §9). Where
 * a row ends between the two, the line stands after the row's last cell or before the next row's first, whichever
 * is nearer the pointer.
 */
export function gapAt(
  cells: readonly CellBox[],
  origin: { left: number; top: number },
  x: number,
  y: number,
): PlanGap | null {
  let found: PlanGap | null = null
  let best = REACH
  const consider = (left: number, row: CellBox, at: number) => {
    if (y < row.top || y > row.bottom + BELOW) return
    const d = Math.abs(x - (left + 1.5))
    if (d > best || (found !== null && d === best)) return
    found = {
      at,
      left: left - origin.left,
      top: row.top - origin.top,
      height: row.paper,
    }
    best = d
  }
  for (let at = 1; at < cells.length; at++) {
    const a = cells[at - 1]
    const b = cells[at]
    if (a === undefined || b === undefined) continue
    consider(a.right + AFTER, a, at)
    if (Math.abs(a.top - b.top) >= 1) consider(b.left - BEFORE, b, at)
  }
  return found
}
