import {
  applyBookOp,
  editableSpread,
  findSpreadFrame,
  layerOf,
  spreadFrames,
  type Book,
  type BookOp,
  type Frame,
  type ZMove,
} from '../core'
import type { IconProps } from '../ui/Icon'
import { dispatchBookOp, getBookStoreSnapshot } from './bookStore'
import type { FrameDragSource } from './dropTargets'
import { EDITOR_SHORTCUT, registerKeymap, type KeyChord } from './editorKeymap'
import { getFrameSelection, getFrameSource } from './frameSelection'

/**
 * Z-order and lock for one frame, shared by the inspector Arrange section, the
 * frame context menu and the keyboard: all three dispatch these ops.
 */
export type FrameTarget = FrameDragSource

export type ArrangeAction = { kind: 'z'; move: ZMove } | { kind: 'lock' }

/** `keys` in the kit's wording (`uikit/src/sandbox/inspector.tsx` Arrange). */
export const Z_MOVES: readonly {
  move: ZMove
  label: string
  icon: IconProps['name']
  keys: string
}[] = [
  {
    move: 'front',
    label: 'Bring to front',
    icon: 'bringToFront',
    keys: 'Shift+Ctrl+]',
  },
  { move: 'forward', label: 'Bring forward', icon: 'arrowUp', keys: 'Ctrl+]' },
  {
    move: 'backward',
    label: 'Send backward',
    icon: 'arrowDown',
    keys: 'Ctrl+[',
  },
  {
    move: 'back',
    label: 'Send to back',
    icon: 'sendToBack',
    keys: 'Shift+Ctrl+[',
  },
]

export const LOCK_KEYS = 'Ctrl+Shift+L'

export function zOrderOp(target: FrameTarget, move: ZMove): BookOp {
  return {
    type: 'reorderFrame',
    spreadId: target.spreadId,
    frameId: target.frameId,
    move,
  }
}

export function lockOp(target: FrameTarget, locked: boolean): BookOp {
  return {
    type: 'setFrameLocked',
    spreadId: target.spreadId,
    frameId: target.frameId,
    locked,
  }
}

/**
 * The frame (own or a local copy) on its book or parent spread (both take the
 * same frame ops). A copy has no z-order moves: it keeps the parent slot.
 */
export function findTargetFrame(
  book: Book,
  target: FrameTarget,
): Frame | undefined {
  const found = editableSpread(book, target.spreadId)
  return found === undefined
    ? undefined
    : findSpreadFrame(found.spread, target.frameId)
}

/**
 * Delete for frames on one spread: a lone local copy hides its parent item
 * ("Hide parent item"); otherwise `removeFrames`, which hides a listed copy's
 * parent item too.
 */
export function deleteFramesOp(
  book: Book,
  spreadId: string,
  frameIds: readonly string[],
): BookOp {
  const [only] = frameIds
  const copy =
    frameIds.length === 1
      ? book.spreads
          .find((spread) => spread.id === spreadId)
          ?.parentOverrides?.frames?.find((frame) => frame.id === only)
      : undefined
  return copy === undefined
    ? { type: 'removeFrames', spreadId, frameIds }
    : { type: 'hideParentItem', spreadId, parentItemId: copy.overridesId }
}

export function frameLocked(book: Book, target: FrameTarget): boolean {
  return findTargetFrame(book, target)?.locked === true
}

/** Z moves that change the frame's place in the stack, front first. */
export function zMovesFor(book: Book, target: FrameTarget): ZMove[] {
  const spread = editableSpread(book, target.spreadId)?.spread
  const layer = spread === undefined ? null : layerOf(spread, target.frameId)
  if (layer === null) {
    return []
  }
  return Z_MOVES.map((entry) => entry.move).filter((move) =>
    move === 'front' || move === 'forward'
      ? layer.layer < layer.count
      : layer.layer > 1,
  )
}

/** The op an action dispatches on a frame; null when it cannot change the book. */
export function arrangeOp(
  book: Book,
  target: FrameTarget,
  action: ArrangeAction,
): BookOp | null {
  const frame = findTargetFrame(book, target)
  if (frame === undefined) {
    return null
  }
  if (action.kind === 'lock') {
    return lockOp(target, frame.locked !== true)
  }
  return zMovesFor(book, target).includes(action.move)
    ? zOrderOp(target, action.move)
    : null
}

/** Dispatch an action on a frame; false when it would change nothing. */
export function runArrangeAction(
  target: FrameTarget,
  action: ArrangeAction,
): boolean {
  const op = arrangeOp(getBookStoreSnapshot().book, target, action)
  if (op === null) {
    return false
  }
  dispatchBookOp(op)
  return true
}

/** 2 or more frames selected together on one spread (see `FrameSelection`). */
export interface FrameSetTarget {
  spreadId: string
  frameIds: readonly string[]
}

/** The set's frames on its book or parent spread, in spread order. */
export function findSetFrames(book: Book, set: FrameSetTarget): Frame[] {
  const found = editableSpread(book, set.spreadId)
  return found === undefined
    ? []
    : spreadFrames(found.spread).filter((frame) =>
        set.frameIds.includes(frame.id),
      )
}

function setZOrderOp(set: FrameSetTarget, move: ZMove): BookOp {
  return {
    type: 'reorderFrames',
    spreadId: set.spreadId,
    frameIds: set.frameIds,
    move,
  }
}

/** Z moves that change the set's place in the stack, front first. */
export function setZMovesFor(book: Book, set: FrameSetTarget): ZMove[] {
  return Z_MOVES.map((entry) => entry.move).filter(
    (move) => applyBookOp(book, setZOrderOp(set, move)) !== book,
  )
}

/**
 * The op an action dispatches on a set; null when it cannot change the book.
 * Lock locks every frame when any is unlocked, else unlocks them all.
 */
export function setArrangeOp(
  book: Book,
  set: FrameSetTarget,
  action: ArrangeAction,
): BookOp | null {
  const frames = findSetFrames(book, set)
  if (frames.length === 0) {
    return null
  }
  if (action.kind === 'lock') {
    return {
      type: 'setFramesLocked',
      spreadId: set.spreadId,
      frameIds: frames.map((frame) => frame.id),
      locked: frames.some((frame) => frame.locked !== true),
    }
  }
  return setZMovesFor(book, set).includes(action.move)
    ? setZOrderOp(set, action.move)
    : null
}

/** Dispatch an action on a set; false when it would change nothing. */
export function runSetArrangeAction(
  set: FrameSetTarget,
  action: ArrangeAction,
): boolean {
  const op = setArrangeOp(getBookStoreSnapshot().book, set, action)
  if (op === null) {
    return false
  }
  dispatchBookOp(op)
  return true
}

/** Lowest and highest layer of the set (1 = bottom) and the layer count. */
export function setLayerRange(
  book: Book,
  set: FrameSetTarget,
): { first: number; last: number; count: number } | null {
  const spread = editableSpread(book, set.spreadId)?.spread
  const layers = set.frameIds.flatMap((frameId) => {
    const layer = spread === undefined ? null : layerOf(spread, frameId)
    return layer === null ? [] : [layer]
  })
  const first = layers[0]
  if (first === undefined) {
    return null
  }
  const at = layers.map((layer) => layer.layer)
  return { first: Math.min(...at), last: Math.max(...at), count: first.count }
}

/** The selection as a set when 2 or more frames are selected, else null. */
export function selectedSet(): FrameSetTarget | null {
  const selection = getFrameSelection()
  return selection !== null && selection.frameIds.length > 1 ? selection : null
}

/** Runs `action` on the selected frame(s); false (the key stays the browser's) without one. */
function arrangeSelection(action: ArrangeAction): boolean {
  const book = getBookStoreSnapshot().book
  const set = selectedSet()
  if (set !== null) {
    if (findSetFrames(book, set).length === 0) return false
    runSetArrangeAction(set, action)
    return true
  }
  const target = getFrameSource()
  if (target === null || findTargetFrame(book, target) === undefined) {
    return false
  }
  runArrangeAction(target, action)
  return true
}

/**
 * Ctrl/Cmd+] forward, Ctrl/Cmd+[ backward, with Shift to the front / back;
 * Ctrl/Cmd+Shift+L toggles the lock. Physical keys, so Shift and the layout
 * do not change the bracket.
 */
const ARRANGE_KEYS: readonly [string, KeyChord, ArrangeAction][] = [
  ['forward', { code: 'BracketRight' }, { kind: 'z', move: 'forward' }],
  [
    'front',
    { code: 'BracketRight', shift: true },
    { kind: 'z', move: 'front' },
  ],
  ['backward', { code: 'BracketLeft' }, { kind: 'z', move: 'backward' }],
  ['back', { code: 'BracketLeft', shift: true }, { kind: 'z', move: 'back' }],
  ['lock', { code: 'KeyL', shift: true }, { kind: 'lock' }],
]

/** Arrange shortcuts on the selected frame(s); without one the key stays the browser's. */
export function installArrangeKeys(): () => void {
  return registerKeymap(
    ARRANGE_KEYS.map(([name, chord, action]) => ({
      id: `arrange-${name}`,
      chords: [{ ...chord, mod: true, repeat: true }],
      off: EDITOR_SHORTCUT,
      run: () => arrangeSelection(action),
    })),
  )
}
