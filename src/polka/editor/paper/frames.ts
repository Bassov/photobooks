import type { ResolvedItem, ResolvedSpread } from '../../../core'

/** The kit's `Frame` (`uikit/src/book/types`): fractions of the paper's box. */
export interface PaperBoxFraction {
  x: number
  y: number
  w: number
  h: number
}

/**
 * What a frame shows on the paper: its photo (the engine paints it), nothing
 * placed, a file gone from the folder, a picture on its way, or text.
 */
export type PaperFrameKind = 'photo' | 'empty' | 'missing' | 'waiting' | 'text'

export interface PaperFrame {
  frameId: string
  frame: PaperBoxFraction
  /** Degrees about its middle, as the engine turns it. */
  angle: number
  kind: PaperFrameKind
}

/** What the paper knows of a placed photo. */
export interface PaperLook {
  isMissing: (assetId: string) => boolean
  hasPicture: (assetId: string) => boolean
}

function kindOf(item: ResolvedItem, look: PaperLook): PaperFrameKind {
  if (item.text !== undefined) {
    return 'text'
  }
  const assetId = item.assetId
  if (assetId === undefined) {
    return 'empty'
  }
  if (look.isMissing(assetId)) {
    return 'missing'
  }
  return look.hasPicture(assetId) ? 'photo' : 'waiting'
}

/**
 * The engine's resolved frames as the kit's frames: fractions of the resolved
 * spread (one page wide for a single page), in paint order.
 */
export function paperFrames(
  resolved: ResolvedSpread,
  look: PaperLook,
): PaperFrame[] {
  const width = resolved.spreadWidthMm
  const height = resolved.spreadHeightMm
  return resolved.items.map((item) => ({
    frameId: item.frameId,
    frame: {
      x: item.rectMm.x / width,
      y: item.rectMm.y / height,
      w: item.rectMm.width / width,
      h: item.rectMm.height / height,
    },
    angle: item.rotation,
    kind: kindOf(item, look),
  }))
}

/** The frames a kit `Slot` lies over: empty, missing or waiting. */
export function slotFrames(frames: readonly PaperFrame[]): PaperFrame[] {
  return frames.filter(
    (frame) =>
      frame.kind === 'empty' ||
      frame.kind === 'missing' ||
      frame.kind === 'waiting',
  )
}
