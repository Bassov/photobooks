import {
  layerOf,
  MIN_FRAME_EDGE_MM,
  type AlignEdge,
  type Book,
  type DistributeAxis,
  type Frame,
  type Spread,
  type ZMove,
} from '../../../../core'
import { setZMovesFor } from '../../../../editor/frameArrange'
import type { FrameSelection } from '../../../../editor/frameSelection'
import { alignState } from '../../../../editor/inspectorModel'
import type { IconName } from '../../../kit'

/* What Design's Frame, Caption and Several panels read of the book (Spec rd-prod-w3 §9 P25b): the kit's `frameMm`,
   `rangeOf`, `withMm`, `layerWord`, `layersWord`, `lockedWord` (kit `design/Inspector/values.ts`, closed to this
   tree) over the book's frames, whose rects are millimetres of the whole spread. Pure. */

/** The four numbers of the Frame section. */
export type FrameKey = 'x' | 'y' | 'w' | 'h'

/** A frame keeps this much of itself on the spread when X or Y is typed (kit `KEEP_MM`). */
const KEEP_MM = 5

/** Angle's range in degrees. */
export const ANGLE = { min: -180, max: 180 } as const

export interface Range {
  min: number
  max: number
}

/** The spread's size in mm: two pages side by side. */
export interface SpreadMm {
  w: number
  h: number
}

export function spreadMmOf(book: Book): SpreadMm {
  const { widthMm, heightMm } = book.settings.trim
  return { w: widthMm * 2, h: heightMm }
}

/** Millimetres with one decimal, as the fields hold them. */
const tenth = (v: number) => Math.round(v * 10) / 10

export const clamp = (v: number, range: Range) =>
  Math.min(range.max, Math.max(range.min, v))

/** Where X is measured from: the fold when the frame's left edge is at or past it, else the spread's left edge. */
function pageLeft(frame: Frame, size: SpreadMm): number {
  const fold = size.w / 2
  return frame.rect.x >= fold ? fold : 0
}

/** The frame in millimetres, X on its own page. */
export function frameMm(
  frame: Frame,
  size: SpreadMm,
): Record<FrameKey, number> {
  const { x, y, width, height } = frame.rect
  return {
    x: tenth(x - pageLeft(frame, size)),
    y: tenth(y),
    w: tenth(width),
    h: tenth(height),
  }
}

/** A field's range as the field reads it: X and Y keep 5 mm of the frame on the spread; W and H run from the
 *  smallest frame to the spread's size. */
export function rangeOf(frame: Frame, key: FrameKey, size: SpreadMm): Range {
  const { width, height } = frame.rect
  const left = pageLeft(frame, size)
  switch (key) {
    case 'x':
      return {
        min: tenth(KEEP_MM - width - left),
        max: tenth(size.w - KEEP_MM - left),
      }
    case 'y':
      return { min: tenth(KEEP_MM - height), max: size.h - KEEP_MM }
    case 'w':
      return { min: MIN_FRAME_EDGE_MM, max: size.w }
    case 'h':
      return { min: MIN_FRAME_EDGE_MM, max: size.h }
  }
}

export function rangesOf(
  frame: Frame,
  size: SpreadMm,
): Record<FrameKey, Range> {
  return {
    x: rangeOf(frame, 'x', size),
    y: rangeOf(frame, 'y', size),
    w: rangeOf(frame, 'w', size),
    h: rangeOf(frame, 'h', size),
  }
}

/** The frame's rect after a typed number, clamped to its range: X and Y move it, W and H size it from its top
 *  left. */
export function withMm(
  frame: Frame,
  key: FrameKey,
  mm: number,
  size: SpreadMm,
): Frame['rect'] {
  const v = clamp(mm, rangeOf(frame, key, size))
  const rect = frame.rect
  switch (key) {
    case 'x':
      return { ...rect, x: v + pageLeft(frame, size) }
    case 'y':
      return { ...rect, y: v }
    case 'w':
      return { ...rect, width: v }
    case 'h':
      return { ...rect, height: v }
  }
}

/** Degrees as the Angle field shows them. */
export function angleOf(frame: Frame): number {
  return tenth(frame.rotationDeg ?? 0)
}

/** `layer 2 of 6`, counted from the back. */
export function layerWord(spread: Spread, frameId: string): string {
  const at = layerOf(spread, frameId)
  return at === null ? '' : `layer ${String(at.layer)} of ${String(at.count)}`
}

/** `layers 3–5 of 6` for frames side by side in the stack, `layers 2, 4 of 6` otherwise. */
export function layersWord(spread: Spread, ids: readonly string[]): string {
  const at = ids
    .map((id) => layerOf(spread, id)?.layer ?? 0)
    .filter((n) => n > 0)
    .sort((a, b) => a - b)
  const first = at[0] ?? 0
  const last = at.at(-1) ?? 0
  const run = last - first + 1 === at.length && at.length > 1
  const which = run
    ? `${String(first)}–${String(last)}`
    : at.map(String).join(', ')
  return `layers ${which} of ${String(spread.frames.length)}`
}

/** `1 of 3 locked` when some but not all of the frames are locked; null otherwise. */
export function lockedWord(frames: readonly Frame[]): string | null {
  const n = frames.filter((f) => f.locked === true).length
  return n > 0 && n < frames.length
    ? `${String(n)} of ${String(frames.length)} locked`
    : null
}

/** Align is off under 2 unlocked frames, Distribute under 3 (the Spec's rule, today's `alignState`). */
export function severalOff(frames: readonly Frame[]): {
  align: boolean
  distribute: boolean
} {
  const state = alignState(frames)
  return {
    align: state.alignReason !== undefined,
    distribute: state.distributeReason !== undefined,
  }
}

/** One command of an icon group: its icon, its word (`aria-label` and tooltip), off at the end of its way. */
export interface IconCommand {
  id: string
  icon: IconName
  label: string
  isDisabled: boolean
}

/** The four order commands as the kit words them; each pair off at its end of the stack. */
export function orderCommands(ends: {
  atBack: boolean
  atFront: boolean
}): IconCommand[] {
  const cmd = (
    id: ZMove,
    icon: IconName,
    label: string,
    isDisabled: boolean,
  ) => ({ id, icon, label, isDisabled })
  return [
    cmd('front', 'toFront', 'Bring to front', ends.atFront),
    cmd('forward', 'forward', 'Bring forward', ends.atFront),
    cmd('backward', 'backward', 'Send backward', ends.atBack),
    cmd('back', 'toBack', 'Send to back', ends.atBack),
  ]
}

/** Whether the frames stand at the back or the front of the stack already (their order moves there change
 *  nothing). */
export function stackEnds(
  book: Book,
  spreadId: string,
  frameIds: readonly string[],
): { atBack: boolean; atFront: boolean } {
  const moves = setZMovesFor(book, { spreadId, frameIds })
  return { atBack: !moves.includes('back'), atFront: !moves.includes('front') }
}

const Z_MOVES: readonly ZMove[] = ['front', 'forward', 'backward', 'back']

/** An order command's id as the book's move; null for any other id. */
export const zMoveOf = (id: string): ZMove | null =>
  Z_MOVES.find((m) => m === id) ?? null

/** The kit's six Align commands. */
type AlignMove = 'left' | 'centre' | 'right' | 'top' | 'middle' | 'bottom'

const EDGES: Readonly<Record<AlignMove, AlignEdge>> = {
  left: 'left',
  centre: 'centerX',
  right: 'right',
  top: 'top',
  middle: 'centerY',
  bottom: 'bottom',
}

/** The book's edge for a kit Align command's id; null for any other id. */
export function edgeOf(id: string): AlignEdge | null {
  const hit = Object.entries(EDGES).find(([move]) => move === id)
  return hit === undefined ? null : hit[1]
}

/** The six Align commands as the kit words them, all off when fewer than two frames can move. */
export function alignCommands(off: boolean): IconCommand[] {
  const cmd = (id: AlignMove, icon: IconName, label: string) => ({
    id,
    icon,
    label,
    isDisabled: off,
  })
  return [
    cmd('left', 'alL', 'Align left'),
    cmd('centre', 'alC', 'Align centre'),
    cmd('right', 'alR', 'Align right'),
    cmd('top', 'alT', 'Align top'),
    cmd('middle', 'alM', 'Align middle'),
    cmd('bottom', 'alB', 'Align bottom'),
  ]
}

/** Distribute's two commands, off under three frames that can move. */
export function distributeCommands(off: boolean): IconCommand[] {
  return [
    {
      id: 'horizontal',
      icon: 'diH',
      label: 'Distribute horizontally',
      isDisabled: off,
    },
    {
      id: 'vertical',
      icon: 'diV',
      label: 'Distribute vertically',
      isDisabled: off,
    },
  ]
}

/** A Distribute command's id as the book's axis; null for any other id. */
export const axisOf = (id: string): DistributeAxis | null =>
  id === 'horizontal' || id === 'vertical' ? id : null

/** One picked frame on the spread: the view's pick, else a selection of one there (as `panelOf`). */
export function pickedFrame(
  book: Book,
  spreadId: string,
  picked: string | null,
  selection: FrameSelection | null,
): { spread: Spread; frame: Frame } | null {
  const spread = book.spreads.find((s) => s.id === spreadId)
  const own = selection?.spreadId === spreadId ? selection.frameIds : []
  const id = picked ?? (own.length === 1 ? own[0] : undefined)
  const frame = spread?.frames.find((f) => f.id === id)
  return spread === undefined || frame === undefined ? null : { spread, frame }
}

/** The several frames picked on the spread, in the spread's order; null under two. */
export function pickedFrames(
  book: Book,
  spreadId: string,
  selection: FrameSelection | null,
): { spread: Spread; frames: Frame[] } | null {
  const spread = book.spreads.find((s) => s.id === spreadId)
  if (spread === undefined || selection?.spreadId !== spreadId) return null
  const frames = spread.frames.filter((f) => selection.frameIds.includes(f.id))
  return frames.length < 2 ? null : { spread, frames }
}
