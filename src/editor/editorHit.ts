import { editableSpread, findSpreadFrame, isTextFrame } from '../core'
import { SPREAD_SELECTOR } from '../render/spreadViewSelector'
import { getBookStoreSnapshot } from './bookStore'
import { getCropTarget, type CropTarget } from './cropMode'
import { isSpaceHeld } from './interactionMode'

/**
 * A frame node under the pointer. Ids come from the target (event
 * delegation); `filled` and `text` come from the book store, never from the
 * `data-filled` / `data-kind` attributes (those stay for CSS and tests).
 */
export interface FrameTarget {
  spreadId: string
  frameId: string
  /** The `.spread-frame` node. */
  element: HTMLElement
  /** Its spread view node. */
  spread: HTMLElement
  /** An own frame or local copy (a button); parent items are plain nodes. */
  own: boolean
  /** A photo is placed (text frames never count as filled). */
  filled: boolean
  /** A text frame. */
  text: boolean
}

/**
 * What a press lands on, in the order gesture starters decide:
 * - `crop`: crop mode is open; `frame` is the cropped frame when the press is
 *   on it (crop owns the press even with Space held, as before);
 * - `pan`: Space is held (the temporary hand), from the interaction-mode store;
 * - `handle`: a selection handle (`data-handle`), with the frame it sits in;
 * - `frame`: a frame node in a spread;
 * - `paper`: a spread outside any frame;
 * - `pasteboard`: the gray around the spreads;
 * - `chrome`: anything else (top bar, panels, dialogs).
 */
export type EditorHit =
  | { kind: 'crop'; crop: CropTarget; frame: FrameTarget | null }
  | { kind: 'pan' }
  | {
      kind: 'handle'
      handle: string
      spread: HTMLElement
      frame: FrameTarget | null
    }
  | { kind: 'frame'; frame: FrameTarget }
  | { kind: 'paper'; spread: HTMLElement }
  | { kind: 'pasteboard' }
  | { kind: 'chrome' }

const PASTEBOARD_SELECTOR = '[data-testid="pasteboard"]'

/** The frame node at `target` with its store facts, else null. */
export function frameAt(target: EventTarget | null): FrameTarget | null {
  if (!(target instanceof Element)) {
    return null
  }
  const element = target.closest<HTMLElement>('.spread-frame')
  if (element === null) {
    return null
  }
  const spread = element.closest<HTMLElement>(SPREAD_SELECTOR)
  if (spread === null) {
    return null
  }
  const spreadId = spread.getAttribute('data-spread-id') ?? ''
  const frameId = element.getAttribute('data-frame-id') ?? ''
  const found = editableSpread(getBookStoreSnapshot().book, spreadId)
  const frame =
    found === undefined ? undefined : findSpreadFrame(found.spread, frameId)
  const text = frame !== undefined && isTextFrame(frame)
  return {
    spreadId,
    frameId,
    element,
    spread,
    own: element instanceof HTMLButtonElement,
    filled: !text && frame?.assetId !== undefined,
    text,
  }
}

function isCropFrame(frame: FrameTarget | null, crop: CropTarget): boolean {
  return (
    frame !== null &&
    frame.own &&
    frame.spreadId === crop.spreadId &&
    frame.frameId === crop.frameId
  )
}

/** Tags the press at `target` from stores and the target's ids. */
export function editorHit(target: EventTarget | null): EditorHit {
  const crop = getCropTarget()
  if (crop !== null) {
    const frame = frameAt(target)
    return {
      kind: 'crop',
      crop,
      frame: isCropFrame(frame, crop) ? frame : null,
    }
  }
  if (isSpaceHeld()) {
    return { kind: 'pan' }
  }
  if (!(target instanceof Element)) {
    return { kind: 'chrome' }
  }
  const spread = target.closest<HTMLElement>(SPREAD_SELECTOR)
  if (spread !== null) {
    const handleEl = target.closest('[data-handle]')
    const frame = frameAt(target)
    if (handleEl !== null) {
      const handle = handleEl.getAttribute('data-handle') ?? ''
      return { kind: 'handle', handle, spread, frame }
    }
    return frame === null ? { kind: 'paper', spread } : { kind: 'frame', frame }
  }
  return target.closest(PASTEBOARD_SELECTOR) === null
    ? { kind: 'chrome' }
    : { kind: 'pasteboard' }
}

/** The frame a hit lands in (a handle's own frame too), else null. */
export function hitFrame(hit: EditorHit): FrameTarget | null {
  return hit.kind === 'frame' || hit.kind === 'handle' ? hit.frame : null
}

/** The spread view a hit lands in, else null. */
export function hitSpread(hit: EditorHit): HTMLElement | null {
  switch (hit.kind) {
    case 'frame':
      return hit.frame.spread
    case 'handle':
    case 'paper':
      return hit.spread
    default:
      return null
  }
}
