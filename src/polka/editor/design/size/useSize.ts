import { useSyncExternalStore } from 'react'
import {
  editableSpread,
  getSpreadSizeMm,
  MIN_FRAME_EDGE_MM,
  MIN_TEXT_FRAME_MM,
  type Book,
  type Frame,
  type RectMm,
  type Spread,
} from '../../../../core'
import {
  discardStep,
  dispatchBookOp,
  getBookStoreSnapshot,
  getSpreadPaintSnapshot,
} from '../../../../editor/bookStore'
import { createFlagStore } from '../../../../editor/flagStore'
import { resizeRectByHandle } from '../../../../editor/frameHandleMath'
import { buildGridAnchors } from '../../../../editor/gridSnap'
import { getGridVisible, getSnapOn } from '../../../../editor/gridView'
import { paintedBox } from '../../../../editor/snapIndex'
import { handleSet, type HandleId, type HandleMode } from '../../../kitDesign'
import { DRAG_START_PX, shownGuides } from '../move/useMove'
import { moveSnap, snapSize, type MoveSnap } from '../move/snap'
import { hold, letGo } from '../state/held'

/** The step's word (the kit's `Size frame`). */
export const SIZE_WORD = 'Size frame'

/** The product keeps a sized frame's box to a hundredth of a millimetre. */
function round(mm: number): number {
  return Math.round(mm * 100) / 100
}

/** The set a sizing drag began with (the kit `Layers`' `handles`): held while the handle is dragged. */
const sizing = createFlagStore<HandleMode | null>(null)

/** @public outside React: the held set, null when nothing is sized. */
export const getSizingSet = sizing.get

export function useSizingSet(): HandleMode | null {
  return useSyncExternalStore(sizing.subscribe, sizing.get, sizing.get)
}

/** The smallest box a frame takes (mm): 5 × 5; a text frame 10 wide. The text frame's 4.5 mm height is under the
 *  core's sizing floor (`resizeFrame` keeps every edge at 5 mm), so a sized text frame stops at 10 × 5. */
export function smallestOf(frame: Pick<Frame, 'kind'>): {
  width: number
  height: number
} {
  const text = frame.kind === 'text'
  return {
    width: Math.max(text ? MIN_TEXT_FRAME_MM.width : 0, MIN_FRAME_EDGE_MM),
    height: Math.max(text ? MIN_TEXT_FRAME_MM.height : 0, MIN_FRAME_EDGE_MM),
  }
}

function signOf(handle: HandleId, plus: string, minus: string): number {
  if (handle.includes(plus)) return 1
  return handle.includes(minus) ? -1 : 0
}

/** `rect` grown to at least `min` (mm), its fixed edge (or with `fromCenter` its middle) where it stands, in the
 *  frame's own axes as `resizeRectByHandle` keeps them. */
export function atLeast(
  rect: RectMm,
  from: RectMm,
  rotationDeg: number,
  handle: HandleId,
  min: { width: number; height: number },
  fromCenter: boolean,
): RectMm {
  if (rect.width >= min.width && rect.height >= min.height) return rect
  const width = Math.max(rect.width, min.width)
  const height = Math.max(rect.height, min.height)
  const t = (rotationDeg * Math.PI) / 180
  const sx = fromCenter ? 0 : signOf(handle, 'e', 'w')
  const sy = fromCenter ? 0 : signOf(handle, 's', 'n')
  const ox = (sx * (width - from.width)) / 2
  const oy = (sy * (height - from.height)) / 2
  const cx = from.x + from.width / 2 + ox * Math.cos(t) - oy * Math.sin(t)
  const cy = from.y + from.height / 2 + ox * Math.sin(t) + oy * Math.cos(t)
  return { x: cx - width / 2, y: cy - height / 2, width, height }
}

/** A frame the handles and the turn act on: unlocked, on a spread that is drawn. */
export interface Sizable {
  book: Book
  index: number
  spread: Spread
  frame: Frame
  /** The spread's width the paper shows (mm). */
  widthMm: number
}

/** The frame `id` on the spread, when it is unlocked and the spread is drawn; else null (Spec rd-prod-w3 §7 P23b:
 *  a locked frame is picked, but not sized or turned). */
export function sizable(spreadId: string, id: string): Sizable | null {
  const { book } = getBookStoreSnapshot()
  // a master on its own page too (rd-prod-w4 P32b)
  const { spread, index } = editableSpread(book, spreadId) ?? { index: -1 }
  const frame = spread?.frames.find((f) => f.id === id && f.locked !== true)
  const widthMm = getSpreadPaintSnapshot(spreadId)?.resolved.spreadWidthMm
  if (spread === undefined || frame === undefined || widthMm === undefined)
    return null
  return { book, index, spread, frame, widthMm }
}

export interface SizeStart {
  spreadId: string
  /** The one picked frame. */
  id: string
  /** The handle pressed. */
  handle: HandleId
  /** Where the button went down (client px). */
  x: number
  y: number
  /** The paper's box on the screen. */
  paper: DOMRect
}

/** Shift and Alt as a pointer move has them. */
export interface SizeKeys {
  shiftKey: boolean
  altKey: boolean
}

export interface SizeSession {
  /** The pointer at (x, y) client px: Shift keeps the proportions, Alt sizes from the middle. */
  move: (x: number, y: number, keys: SizeKeys) => void
  /** Let go: true when the press became a drag. */
  end: () => boolean
  /** Esc while held: the frame returns and no step is left. */
  cancel: () => void
}

let gestures = 0

interface Held {
  spreadId: string
  id: string
  from: RectMm
  rotationDeg: number
  min: { width: number; height: number }
  pxPerMm: number
  /** The set the frame's handles show at the press. */
  mode: HandleMode
  snap: MoveSnap | null
  key: string
}

function heldOf(start: SizeStart): Held | null {
  const at = sizable(start.spreadId, start.id)
  if (at === null) return null
  const { book, index, frame } = at
  const pxPerMm = start.paper.width / at.widthMm
  const others = at.spread.frames.filter((f) => f.id !== start.id)
  gestures += 1
  return {
    spreadId: start.spreadId,
    id: start.id,
    from: frame.rect,
    rotationDeg: frame.rotationDeg ?? 0,
    min: smallestOf(frame),
    pxPerMm,
    mode: handleSet(frame.rect.width * pxPerMm, frame.rect.height * pxPerMm)
      .mode,
    snap: moveSnap(
      {
        others: others.map(paintedBox),
        guides: shownGuides(book, index, at.spread),
        page: getSpreadSizeMm(book, index),
        grid: getGridVisible() ? buildGridAnchors(book, index) : null,
      },
      getSnapOn(),
    ),
    key: `design-size:${String(gestures)}`,
  }
}

function roundRect(r: RectMm): RectMm {
  return {
    x: round(r.x),
    y: round(r.y),
    width: round(r.width),
    height: round(r.height),
  }
}

/** The box for the pointer's travel (mm) and the keys, and the lines it caught. */
function sizedBox(
  held: Held,
  handle: HandleId,
  dx: number,
  dy: number,
  keys: SizeKeys,
) {
  const options = { keepRatio: keys.shiftKey, fromCenter: keys.altKey }
  const free = resizeRectByHandle(
    held.from,
    held.rotationDeg,
    handle,
    dx,
    dy,
    options,
  )
  const rect = atLeast(
    free,
    held.from,
    held.rotationDeg,
    handle,
    held.min,
    keys.altKey,
  )
  // an upright frame sized freely catches with its moving edges; turned or in proportion it follows the pointer
  if (held.rotationDeg !== 0 || keys.shiftKey) return { rect, state: null }
  const moving = {
    left: handle.includes('w'),
    right: handle.includes('e'),
    top: handle.includes('n'),
    bottom: handle.includes('s'),
  }
  return snapSize(held.snap, rect, moving, held.pxPerMm, held.min, held.id)
}

/** Whether the pointer at (x, y) has gone far enough from the press to be a drag. */
function pastStart(start: SizeStart, x: number, y: number): boolean {
  return Math.hypot(x - start.x, y - start.y) >= DRAG_START_PX
}

/** A press on the handle of a frame that is not sized (locked, gone): a drag still counts, so no click follows. */
function idleSession(start: SizeStart): SizeSession {
  let dragged = false
  return {
    move: (x, y) => {
      dragged ||= pastStart(start, x, y)
    },
    end: () => dragged,
    cancel: () => undefined,
  }
}

/**
 * A press on a handle of the one picked frame (Spec rd-prod-w3 §7 P23b, R5): past 3 px every pointer move
 * dispatches `resizeFrameKeepPhoto` (the photo stays on the page) for `resizeRectByHandle` from the box at the press,
 * with one coalesce key, so the sizing is one undo step `Size frame`. Shift keeps the proportions, Alt sizes from
 * the middle; the frame keeps its smallest size and may reach the bleed. The set the drag began with stays shown.
 */
export function startSize(start: SizeStart): SizeSession {
  const held = heldOf(start)
  if (held === null) return idleSession(start)
  let dragged = false
  let applied = JSON.stringify(roundRect(held.from))
  const stop = () => {
    sizing.reset()
    letGo()
  }
  const move = (x: number, y: number, keys: SizeKeys) => {
    dragged ||= pastStart(start, x, y)
    if (!dragged) return
    sizing.set(held.mode)
    const sized = sizedBox(
      held,
      start.handle,
      (x - start.x) / held.pxPerMm,
      (y - start.y) / held.pxPerMm,
      keys,
    )
    const rect = roundRect(sized.rect)
    const now = JSON.stringify(rect)
    if (now !== applied) {
      dispatchBookOp(
        {
          type: 'resizeFrameKeepPhoto',
          spreadId: held.spreadId,
          frameId: held.id,
          rect,
        },
        held.key,
        SIZE_WORD,
      )
      applied = now
    }
    hold({ kind: 'size', snap: sized.state, carried: [] })
  }
  return {
    move,
    end: () => {
      stop()
      return dragged
    },
    cancel: () => {
      // only this gesture's own step goes: an earlier one under another key stays
      discardStep(held.key)
      stop()
    },
  }
}
