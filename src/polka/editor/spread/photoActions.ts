import { COVER_CROP, clampCrop, type Frame } from '../../../core'
import {
  dispatchBookOp,
  getAssetAspectSnapshot,
  getBookStoreSnapshot,
} from '../../../editor/bookStore'
import { turnedCrop } from '../../../editor/photoRotate'

/** A frame of a spread. */
export interface PhotoTarget {
  spreadId: string
  frameId: string
}

/** Each caption kept and each turn is its own step: a fresh coalesce key. */
const nextKey = (kind: string): string => `${kind}:${crypto.randomUUID()}`

function frameOf(target: PhotoTarget): Frame | undefined {
  return getBookStoreSnapshot()
    .book.spreads.find((s) => s.id === target.spreadId)
    ?.frames.find((f) => f.id === target.frameId)
}

/** The frame's caption (`""`: none). */
export function photoCaption(target: PhotoTarget): string {
  const frame = frameOf(target)
  return frame === undefined || frame.kind === 'text'
    ? ''
    : (frame.caption ?? '')
}

/** A caption kept: the trimmed text, an empty one removes it; one step `Edit caption` (per `key`: one typing). */
export function captionPhoto(
  target: PhotoTarget,
  text: string,
  key = nextKey('caption'),
): void {
  dispatchBookOp(
    { type: 'setFrameCaption', ...target, caption: text.trim() },
    key,
  )
}

/** The photo's zoom as the kit's bar shows it: 100 (the frame filled) and up, whole percent. */
export function photoZoom(target: PhotoTarget): number {
  // destructured: the polka tree's T3 reads a dotted zoom as the interface's size
  const { zoom } = frameOf(target)?.crop ?? COVER_CROP
  return Math.round(zoom * 100)
}

/** The bar's Zoom (100–400 %) as the photo's crop zoom, about the same centre; the moves under one history `key`
 *  (the bar's press, `useStepPerPress`) are one step `Crop`. */
export function zoomPhoto(
  target: PhotoTarget,
  percent: number,
  key: string,
): void {
  const frame = frameOf(target)
  if (frame?.assetId === undefined) return
  const crop = frame.crop ?? COVER_CROP
  const zoom = percent / 100
  dispatchBookOp(
    {
      type: 'setCrop',
      ...target,
      crop: clampCrop(
        frame.rect,
        { ...crop, zoom },
        getAssetAspectSnapshot(frame.assetId),
        frame.fit,
      ),
    },
    key,
  )
}

/** The bar's Rotate: the photo a quarter turn clockwise in its frame (`photoRotate.ts`); one step `Rotate photo`. */
export function rotatePhoto(target: PhotoTarget): void {
  const frame = frameOf(target)
  if (frame?.assetId === undefined) return
  dispatchBookOp(
    {
      type: 'setCrop',
      ...target,
      crop: turnedCrop(
        frame.rect,
        frame.crop ?? COVER_CROP,
        getAssetAspectSnapshot(frame.assetId),
        frame.fit,
        1,
      ),
    },
    nextKey('rotate'),
    'Rotate photo',
  )
}

/** The bar's Remove: the photo back to the tray, the frame kept empty; one step `Remove photo`. */
export function removePhoto(target: PhotoTarget): void {
  dispatchBookOp({ type: 'unplace', ...target })
}
