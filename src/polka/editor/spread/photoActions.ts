import { dispatchBookOp, getBookStoreSnapshot } from '../../../editor/bookStore'

/** A frame of a spread. */
export interface PhotoTarget {
  spreadId: string
  frameId: string
}

/** Each caption kept is its own step: a fresh coalesce key. */
let steps = 0

/** The frame's caption (`""`: none). */
export function photoCaption(target: PhotoTarget): string {
  const frame = getBookStoreSnapshot()
    .book.spreads.find((s) => s.id === target.spreadId)
    ?.frames.find((f) => f.id === target.frameId)
  return frame === undefined || frame.kind === 'text'
    ? ''
    : (frame.caption ?? '')
}

/** A caption kept: the trimmed text, an empty one removes it; one step `Edit caption`. */
export function captionPhoto(target: PhotoTarget, text: string): void {
  steps += 1
  dispatchBookOp(
    { type: 'setFrameCaption', ...target, caption: text.trim() },
    `caption:${String(steps)}`,
  )
}
