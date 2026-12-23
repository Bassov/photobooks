import {
  editableSpread,
  frameStylePresets,
  type AlignEdge,
  type Book,
  type DistributeAxis,
  type Frame,
  type Spread,
} from '../../../../core'
import { setZMovesFor } from '../../../../editor/frameArrange'
import type { FrameSelection } from '../../../../editor/frameSelection'
import { alignState } from '../../../../editor/inspectorModel'
import {
  frameMm,
  layersWord,
  layerWord,
  lockedWord,
  rangeOf,
  withMm,
  type AlignMove,
  type DesignFrame,
  type FrameKey,
  type FrameSectionProps,
  type SpreadMm,
} from '../../../kitDesign'

/* The product's side of Design's Frame, Caption and Several panels (Spec rd-prod-w3 §9 P25b): the book's frames,
   whose rects are millimetres of the whole spread, as the kit's `design/Inspector/values.ts` reads them (fractions
   of the spread), and the kit's words and commands back into the book's ops. Pure. */

const KEYS: readonly FrameKey[] = ['x', 'y', 'w', 'h']

/** The same own keys (but `skip`), each the same value. */
function sameFields(
  a: Readonly<Record<string, unknown>>,
  b: Readonly<Record<string, unknown>>,
  skip?: string,
): boolean {
  const keys = Object.keys(a).filter((k) => k !== skip)
  return (
    keys.length === Object.keys(b).filter((k) => k !== skip).length &&
    keys.every((k) => Object.is(a[k], b[k]))
  )
}

function isRecord(v: unknown): v is Readonly<Record<string, unknown>> {
  return typeof v === 'object' && v !== null
}

/**
 * Two Frame sections' props that draw the same: the frame alike but for its content (a key typed in a text frame;
 * the section reads no words), a size or look alike field by field, all else the same value. The section drawn from
 * the first ones stays.
 */
export function sameFrameSection(
  a: Readonly<Record<string, unknown>>,
  b: Readonly<Record<string, unknown>>,
): boolean {
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => {
      const x = a[key]
      const y = b[key]
      if (Object.is(x, y)) return true
      if (!isRecord(x) || !isRecord(y)) return false
      return sameFields(x, y, key === 'frame' ? 'content' : undefined)
    })
  )
}

/** The spread's size in mm: two pages side by side. */
export function spreadMmOf(book: Book): SpreadMm {
  const { widthMm, heightMm } = book.settings.trim
  return { w: widthMm * 2, h: heightMm }
}

/** The book's frame as the kit's values take it: its rect in fractions of the spread. */
export function kitFrameOf(frame: Frame, size: SpreadMm): DesignFrame {
  const { x, y, width, height } = frame.rect
  return {
    id: frame.id,
    kind:
      frame.kind === 'text'
        ? 'text'
        : frame.assetId === undefined
          ? 'empty'
          : 'photo',
    x: x / size.w,
    y: y / size.h,
    w: width / size.w,
    h: height / size.h,
  }
}

/** Millimetres to a millionth: the fraction's round trip leaves no float dust in the book. */
const fine = (v: number) => Math.round(v * 1e6) / 1e6

/** The kit's numbers of a frame: its mm (X on its own page) and each field's range. */
export function frameFields(
  frame: Frame,
  size: SpreadMm,
): Pick<FrameSectionProps, 'mm' | 'ranges'> {
  const f = kitFrameOf(frame, size)
  const ranges = Object.fromEntries(
    KEYS.map((key) => [key, rangeOf(f, key, size)]),
  ) as FrameSectionProps['ranges']
  return { mm: frameMm(f, size), ranges }
}

/** The frame's rect after a typed number (the kit's `withMm`): only the typed side changes. */
export function rectWithMm(
  frame: Frame,
  key: FrameKey,
  mm: number,
  size: SpreadMm,
): Frame['rect'] {
  const next = withMm(kitFrameOf(frame, size), key, mm, size)
  const rect = frame.rect
  switch (key) {
    case 'x':
      return { ...rect, x: fine(next.x * size.w) }
    case 'y':
      return { ...rect, y: fine(next.y * size.h) }
    case 'w':
      return { ...rect, width: fine(next.w * size.w) }
    case 'h':
      return { ...rect, height: fine(next.h * size.h) }
  }
}

/** Degrees as the Angle field shows them. */
export function angleOf(frame: Frame): number {
  return Math.round((frame.rotationDeg ?? 0) * 10) / 10
}

/** The spread's frames from the back to the front, as the kit's words count them (by `z`, ties by order). */
export function layersOf(spread: Spread): string[] {
  return spread.frames
    .map((frame, index) => ({ frame, index }))
    .sort((a, b) => a.frame.z - b.frame.z || a.index - b.index)
    .map(({ frame }) => frame.id)
}

/** `layer 2 of 6` (the kit's `layerWord`). */
export const layerWordOf = (spread: Spread, frameId: string) =>
  layerWord(layersOf(spread), frameId)

/** `layers 3–5 of 6` (the kit's `layersWord`). */
export const layersWordOf = (spread: Spread, ids: readonly string[]) =>
  layersWord(layersOf(spread), ids)

/** `1 of 3 locked` beside Lock when some are (the kit's `lockedWord`). */
export function lockedWordOf(frames: readonly Frame[]): string | null {
  const locked = new Set(
    frames.filter((f) => f.locked === true).map((f) => f.id),
  )
  return lockedWord(
    frames.map((f) => f.id),
    locked,
  )
}

/** The frame's style as the kit's Style list keys it (`none` without one) and its three numbers. */
export function styleOf(
  book: Book,
  frame: Frame,
): Pick<FrameSectionProps, 'style' | 'look'> {
  const id = frame.frameStyleId
  if (id === undefined) return { style: 'none', look: NO_LOOK }
  const s =
    book.frameStyles[id] ?? frameStylePresets().find((p) => p.id === id)?.style
  return {
    style: id,
    look: {
      mat: s?.matMm ?? 0,
      line: s?.strokeMm ?? 0,
      corners: s?.cornerRadiusMm ?? 0,
    },
  }
}

const NO_LOOK = { mat: 0, line: 0, corners: 0 } as const

/** The kit's Align words as the book's edges. */
export const ALIGN_EDGE: Readonly<Record<AlignMove, AlignEdge>> = {
  left: 'left',
  centre: 'centerX',
  right: 'right',
  top: 'top',
  middle: 'centerY',
  bottom: 'bottom',
}

/** The kit's Distribute (`across`) as the book's axis. */
export const axisOf = (across: boolean): DistributeAxis =>
  across ? 'horizontal' : 'vertical'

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

/** One picked frame on the spread: the view's pick, else a selection of one there (as `panelOf`). */
export function pickedFrame(
  book: Book,
  spreadId: string,
  picked: string | null,
  selection: FrameSelection | null,
): { spread: Spread; frame: Frame } | null {
  const spread = editableSpread(book, spreadId)?.spread
  const id = pickedId(spreadId, picked, selection)
  const frame = spread?.frames.find((f) => f.id === id)
  return spread === undefined || frame === undefined ? null : { spread, frame }
}

/** The one pick on the spread: the view's, else a selection of one there. */
function pickedId(
  spreadId: string | null,
  picked: string | null,
  selection: FrameSelection | null,
): string | undefined {
  const own = selection?.spreadId === spreadId ? selection.frameIds : []
  return picked ?? (own.length === 1 ? own[0] : undefined)
}

/** One picked copy of a master's item on the spread (the spread's own, changed from the master), picked as
 *  `pickedFrame` picks; null when the pick is no copy or no spread is open. */
export function pickedCopy(
  book: Book,
  spreadId: string | null,
  picked: string | null,
  selection: FrameSelection | null,
): { spread: Spread; frame: Frame } | null {
  const spread = book.spreads.find((s) => s.id === spreadId)
  if (spread === undefined) return null
  const id = pickedId(spreadId, picked, selection)
  const frame = spread.parentOverrides?.frames?.find((f) => f.id === id)
  return frame === undefined ? null : { spread, frame }
}

/** The several frames picked on the spread, in the spread's order; null under two. */
export function pickedFrames(
  book: Book,
  spreadId: string,
  selection: FrameSelection | null,
): { spread: Spread; frames: Frame[] } | null {
  const spread = editableSpread(book, spreadId)?.spread
  if (spread === undefined || selection?.spreadId !== spreadId) return null
  const frames = spread.frames.filter((f) => selection.frameIds.includes(f.id))
  return frames.length < 2 ? null : { spread, frames }
}
