import {
  editableSpread,
  getSpreadSizeMm,
  viewGuides,
  type Book,
  type RectMm,
  type Spread,
} from '../../../../core'
import {
  discardStep,
  dispatchBookOp,
  getBookStoreSnapshot,
  getSpreadPaintSnapshot,
} from '../../../../editor/bookStore'
import { flashEditorStatus } from '../../../../editor/editorStatus'
import { buildGridAnchors } from '../../../../editor/gridSnap'
import { getGridVisible, getSnapOn } from '../../../../editor/gridView'
import { getGuidesVisible } from '../../../../editor/guidesView'
import { paintedBox, type SnapGuide } from '../../../../editor/snapIndex'
import { hold, letGo, type Held as HeldState } from '../state/held'
import { moveSnap, snapMove, type MoveSnap } from './snap'

/** A drag starts after 3 px on the screen (the kit's `DRAG_START_PX`). */
export const DRAG_START_PX = 3
/** An arrow moves the picked frames 1 mm; with Shift 10 mm (the kit's nudge). */
export const NUDGE_MM = 1
export const NUDGE_SHIFT_MM = 10
/** How long the lock's sentence stands on the status line (the kit's `useLock` `NOTE_MS`). */
export const LOCK_NOTE_MS = 2500

/** The product keeps a moved frame's place to a hundredth of a millimetre. */
export function round(mm: number): number {
  return Math.round(mm * 100) / 100
}

const framesWord = (verb: string, count: number) =>
  `${verb} ${count === 1 ? 'frame' : 'frames'}`

/** The spread's own frames that the picked ids name and that are not locked: what a move or a nudge moves. */
export function movable(
  book: Book,
  spreadId: string,
  ids: readonly string[],
): string[] {
  const spread = editableSpread(book, spreadId)?.spread
  return (spread?.frames ?? [])
    .filter((f) => ids.includes(f.id) && f.locked !== true)
    .map((f) => f.id)
}

/** The kit's sentence for a gesture or a key a locked frame refuses (kit `design/demo/useLock.ts` `lockedWords`,
 *  closed to the door: its words, `Ctrl L` in plain letters). */
export function lockedWords(count: number, someMove: boolean): string {
  if (someMove) return 'The locked frame stays where it is'
  return count > 1
    ? 'These frames are locked. Ctrl L unlocks them'
    : 'This frame is locked. Ctrl L unlocks it'
}

/** A gesture or a key met a locked frame among `ids`: the status line says the kit's sentence for 2.5 s. False when
 *  none of them is locked. */
export function sayLocked(spreadId: string, ids: readonly string[]): boolean {
  const { book } = getBookStoreSnapshot()
  const free = movable(book, spreadId, ids)
  const spread = editableSpread(book, spreadId)?.spread
  const locked = (spread?.frames ?? []).some(
    (f) => ids.includes(f.id) && f.locked === true,
  )
  if (!locked) return false
  flashEditorStatus(lockedWords(ids.length, free.length > 0), LOCK_NOTE_MS)
  return true
}

/** Arrows (Spec rd-prod-w3 §7 P23a): the picked frames' unlocked ones by (dx, dy) mm, one step each; a locked one
 *  among them says the kit's sentence. */
export function nudge(
  spreadId: string,
  ids: readonly string[],
  dx: number,
  dy: number,
): boolean {
  const said = sayLocked(spreadId, ids)
  const frameIds = movable(getBookStoreSnapshot().book, spreadId, ids)
  if (frameIds.length === 0) return said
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
export function shownGuides(
  book: Book,
  index: number,
  // a master on its own page has no index in the book (rd-prod-w4 P32b)
  spread: Spread | undefined = book.spreads[index],
): SnapGuide[] {
  if (!getGuidesVisible()) return []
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

/** Frames carried by a drag (moved, or copied with Alt): their box at the press and what it snaps to. */
export interface Drag {
  spreadId: string
  frameIds: readonly string[]
  /** The carried frames' painted box at the press (mm). */
  from: RectMm
  pxPerMm: number
  snap: MoveSnap | null
}

/** The drag of `frameIds` from `start`; `copy`: the frames stay, so they are lines the carried box catches too.
 *  Null when the spread is not drawn or none of the frames is on it. */
export function dragOf(
  start: MoveStart,
  frameIds: readonly string[],
  copy: boolean,
): Drag | null {
  const { book } = getBookStoreSnapshot()
  // a master on its own page too (rd-prod-w4 P32b)
  const at = editableSpread(book, start.spreadId)
  const resolved = getSpreadPaintSnapshot(start.spreadId)?.resolved
  if (at === undefined || resolved === undefined) return null
  const { spread, index } = at
  const carried = spread.frames.filter((f) => frameIds.includes(f.id))
  if (carried.length === 0) return null
  const others = copy
    ? spread.frames
    : spread.frames.filter((f) => !frameIds.includes(f.id))
  return {
    spreadId: start.spreadId,
    frameIds: carried.map((f) => f.id),
    from: boundsOf(carried.map(paintedBox)),
    pxPerMm: start.paper.width / resolved.spreadWidthMm,
    snap: moveSnap(
      {
        others: others.map(paintedBox),
        guides: shownGuides(book, index, spread),
        page: getSpreadSizeMm(book, index),
        grid: getGridVisible() ? buildGridAnchors(book, index) : null,
      },
      getSnapOn(),
    ),
  }
}

/** Where a drag carries its frames for the pointer `sx`, `sy` px from the press: mm, snapped, to 0.01 mm. */
export function offsetOf(
  drag: Drag,
  sx: number,
  sy: number,
): { x: number; y: number; state: HeldState['snap'] } {
  const by = { x: sx / drag.pxPerMm, y: sy / drag.pxPerMm }
  const box = { ...drag.from, x: drag.from.x + by.x, y: drag.from.y + by.y }
  const one = drag.frameIds.length === 1 ? drag.frameIds[0] : undefined
  const caught = snapMove(drag.snap, box, drag.pxPerMm, one)
  return {
    x: round(by.x + caught.dx),
    y: round(by.y + caught.dy),
    state: caught.state,
  }
}

/** Where the frames `ids` stand on the spread now (mm, their rects' corners): its own frames and its copies of
 *  the master's items, both of which `moveFrames` moves. */
export function placesOf(
  spreadId: string,
  ids: readonly string[],
): Map<string, { x: number; y: number }> {
  const spread = editableSpread(getBookStoreSnapshot().book, spreadId)?.spread
  if (spread === undefined) return new Map()
  return new Map(
    [...spread.frames, ...(spread.parentOverrides?.frames ?? [])]
      .filter((f) => ids.includes(f.id))
      .map((f) => [f.id, { x: f.rect.x, y: f.rect.y }]),
  )
}

/** How far the book has the carried frames from where they stood at the press (mm), read from one of them, as
 *  `moveFrames` moves them all by the same step; null when none is on the spread any more. An Undo (or any edit)
 *  while held puts them elsewhere, so the drag carries them from where they are, not where it last left them. */
export function carriedBy(
  spreadId: string,
  from: ReadonlyMap<string, { x: number; y: number }>,
): { x: number; y: number } | null {
  const now = placesOf(spreadId, [...from.keys()])
  for (const [id, at] of now) {
    const was = from.get(id)
    if (was !== undefined) return { x: at.x - was.x, y: at.y - was.y }
  }
  return null
}

let gestures = 0

/**
 * A press on a picked frame that may become a move (Spec rd-prod-w3 §7 P23a, R5): past 3 px every pointer move
 * dispatches `moveFrames` for the step's increment with one coalesce key, so the engine draws the frames and the
 * move is one undo step; the product's snap catches the moved box (Alt is no bypass) and the kit draws its lines.
 * Nothing stops a frame at the page's edge: it reaches the bleed and stays where it is let go. A locked frame among
 * the picked ones stays, and past 3 px the status line says so once (P23c).
 */
export function startMove(start: MoveStart): MoveSession {
  const book = getBookStoreSnapshot().book
  const ids = movable(book, start.spreadId, start.ids)
  const drag = ids.length === 0 ? null : dragOf(start, ids, false)
  gestures += 1
  const key = `design-move:${String(gestures)}`
  const label = framesWord('Move', ids.length)
  const pressed = placesOf(start.spreadId, drag?.frameIds ?? [])
  let dragged = false
  let stepped = false
  const move = (x: number, y: number) => {
    const sx = x - start.x
    const sy = y - start.y
    if (!dragged && Math.hypot(sx, sy) < DRAG_START_PX) return
    if (!dragged) sayLocked(start.spreadId, start.ids)
    dragged = true
    if (drag === null) return
    const want = offsetOf(drag, sx, sy)
    // the book's place, not a remembered one: an Undo while held has put the frames back (read-261227-1)
    const applied = carriedBy(drag.spreadId, pressed)
    if (applied === null) return
    const dx = round(want.x - applied.x)
    const dy = round(want.y - applied.y)
    if (dx !== 0 || dy !== 0) {
      dispatchBookOp(
        {
          type: 'moveFrames',
          spreadId: drag.spreadId,
          frameIds: drag.frameIds,
          dx,
          dy,
        },
        key,
        label,
      )
      stepped = true
    }
    hold({ kind: 'move', snap: want.state, carried: [] })
  }
  return {
    move,
    end: () => {
      letGo()
      return dragged
    },
    cancel: () => {
      // the step was written by this move: dropped whole, the book is as it was at the press
      if (stepped) discardStep(key)
      letGo()
    },
  }
}
