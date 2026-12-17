import {
  getSpreadSizeMm,
  viewGuides,
  type Book,
  type RectMm,
} from '../../../../core'
import {
  discardStep,
  dispatchBookOp,
  getBookStoreSnapshot,
  getSpreadPaintSnapshot,
} from '../../../../editor/bookStore'
import { buildGridAnchors } from '../../../../editor/gridSnap'
import { getGridVisible, getSnapOn } from '../../../../editor/gridView'
import { getGuidesVisible } from '../../../../editor/guidesView'
import { paintedBox, type SnapGuide } from '../../../../editor/snapIndex'
import { hold, letGo } from '../state/held'
import { moveSnap, snapMove, type MoveSnap } from './snap'

/** A drag starts after 3 px on the screen (the kit's `DRAG_START_PX`). */
export const DRAG_START_PX = 3
/** An arrow moves the picked frames 1 mm; with Shift 10 mm (the kit's nudge). */
export const NUDGE_MM = 1
export const NUDGE_SHIFT_MM = 10

/** The product keeps a moved frame's place to a hundredth of a millimetre. */
const round = (mm: number) => Math.round(mm * 100) / 100

const framesWord = (verb: string, count: number) =>
  `${verb} ${count === 1 ? 'frame' : 'frames'}`

/** The spread's own frames that the picked ids name and that are not locked: what a move or a nudge moves. */
export function movable(
  book: Book,
  spreadId: string,
  ids: readonly string[],
): string[] {
  const spread = book.spreads.find((s) => s.id === spreadId)
  return (spread?.frames ?? [])
    .filter((f) => ids.includes(f.id) && f.locked !== true)
    .map((f) => f.id)
}

/** Arrows (Spec rd-prod-w3 §7 P23a): the picked frames' unlocked ones by (dx, dy) mm, one step each. */
export function nudge(
  spreadId: string,
  ids: readonly string[],
  dx: number,
  dy: number,
): boolean {
  const frameIds = movable(getBookStoreSnapshot().book, spreadId, ids)
  if (frameIds.length === 0) return false
  dispatchBookOp(
    { type: 'moveFrames', spreadId, frameIds, dx, dy },
    undefined,
    framesWord('Nudge', frameIds.length),
  )
  return true
}

function boundsOf(rects: readonly RectMm[]): RectMm {
  const x = Math.min(...rects.map((r) => r.x))
  const y = Math.min(...rects.map((r) => r.y))
  const right = Math.max(...rects.map((r) => r.x + r.width))
  const bottom = Math.max(...rects.map((r) => r.y + r.height))
  return { x, y, width: right - x, height: bottom - y }
}

/** The guides a held frame catches: the book's and the spread's shown ones; none with Guides off. */
export function shownGuides(book: Book, index: number): SnapGuide[] {
  if (!getGuidesVisible()) return []
  const spread = book.spreads[index]
  return [
    ...book.guides,
    ...viewGuides(book, index, spread).map(({ guide }) => guide),
  ]
}

export interface MoveStart {
  spreadId: string
  /** The picked frames (their ids); the locked ones stay. */
  ids: readonly string[]
  /** Where the button went down (client px). */
  x: number
  y: number
  /** The paper's box on the screen. */
  paper: DOMRect
}

export interface MoveSession {
  /** The pointer at (x, y) client px. */
  move: (x: number, y: number) => void
  /** Let go: true when the press became a drag. */
  end: () => boolean
  /** Esc while held: the frames return and no step is left. */
  cancel: () => void
}

let gestures = 0

interface Held {
  spreadId: string
  frameIds: readonly string[]
  /** The moved frames' painted box at the press (mm). */
  from: RectMm
  pxPerMm: number
  snap: MoveSnap | null
  key: string
  label: string
}

function heldOf(start: MoveStart): Held | null {
  const { book } = getBookStoreSnapshot()
  const index = book.spreads.findIndex((s) => s.id === start.spreadId)
  const spread = book.spreads[index]
  const resolved = getSpreadPaintSnapshot(start.spreadId)?.resolved
  const frameIds = movable(book, start.spreadId, start.ids)
  if (spread === undefined || resolved === undefined || frameIds.length === 0) {
    return null
  }
  const moved = spread.frames.filter((f) => frameIds.includes(f.id))
  const others = spread.frames.filter((f) => !frameIds.includes(f.id))
  const size = getSpreadSizeMm(book, index)
  gestures += 1
  return {
    spreadId: start.spreadId,
    frameIds,
    from: boundsOf(moved.map(paintedBox)),
    pxPerMm: start.paper.width / resolved.spreadWidthMm,
    snap: moveSnap(
      {
        others: others.map(paintedBox),
        guides: shownGuides(book, index),
        page: size,
        grid: getGridVisible() ? buildGridAnchors(book, index) : null,
      },
      getSnapOn(),
    ),
    key: `design-move:${String(gestures)}`,
    label: framesWord('Move', frameIds.length),
  }
}

/**
 * A press on a picked frame that may become a move (Spec rd-prod-w3 §7 P23a, R5): past 3 px every pointer move
 * dispatches `moveFrames` for the step's increment with one coalesce key, so the engine draws the frames and the
 * move is one undo step; the product's snap catches the moved box (Alt is no bypass) and the kit draws its lines.
 * Nothing stops a frame at the page's edge: it reaches the bleed and stays where it is let go.
 */
export function startMove(start: MoveStart): MoveSession {
  const held = heldOf(start)
  let dragged = false
  let applied = { x: 0, y: 0 }
  let stepped = false
  const move = (x: number, y: number) => {
    const sx = x - start.x
    const sy = y - start.y
    if (!dragged && Math.hypot(sx, sy) < DRAG_START_PX) return
    dragged = true
    if (held === null) return
    const by = { x: sx / held.pxPerMm, y: sy / held.pxPerMm }
    const box = { ...held.from, x: held.from.x + by.x, y: held.from.y + by.y }
    const one = held.frameIds.length === 1 ? held.frameIds[0] : undefined
    const caught = snapMove(held.snap, box, held.pxPerMm, one)
    const want = { x: round(by.x + caught.dx), y: round(by.y + caught.dy) }
    const dx = round(want.x - applied.x)
    const dy = round(want.y - applied.y)
    if (dx !== 0 || dy !== 0) {
      dispatchBookOp(
        {
          type: 'moveFrames',
          spreadId: held.spreadId,
          frameIds: held.frameIds,
          dx,
          dy,
        },
        held.key,
        held.label,
      )
      applied = want
      stepped = true
    }
    hold({ kind: 'move', snap: caught.state, carried: [] })
  }
  return {
    move,
    end: () => {
      letGo()
      return dragged
    },
    cancel: () => {
      // the step was written by this move: dropped whole, the book is as it was at the press
      if (held !== null && stepped) discardStep(held.key)
      letGo()
    },
  }
}
