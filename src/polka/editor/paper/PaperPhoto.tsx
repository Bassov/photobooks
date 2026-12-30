import type { CSSProperties } from 'react'
import { adjustFilter } from '../../../render/frameLookCss'
import { frameBox, imageCropBox } from '../../../render/frameBox'
import { turnedPhotoStyle } from '../../../render/photoLayout'
import { SwapImg } from '../../../render/SwapImg'
import type { PaperState } from './usePaper'

const FULL_CROP = { x: 0, y: 0, width: 1, height: 1 } as const

/**
 * One frame's photo as the paper paints it (the engine's crop, turn, flip and
 * adjust; the same picture address), uncut by its frame, at any `opacity`:
 * P14's pale photo. `paper` is the spread's `usePaper` state. Nothing for a
 * frame with no picture, a missing file or text.
 */
export function PaperPhoto({
  paper,
  frameId,
  opacity,
}: {
  paper: PaperState
  frameId: string
  opacity: number
}) {
  const item = paper.resolved.items.find((entry) => entry.frameId === frameId)
  if (
    item?.assetId === undefined ||
    item.text !== undefined ||
    paper.isMissingAsset(item.assetId)
  ) {
    return null
  }
  const src = paper.previewUrlFor(item.assetId)
  if (src === undefined) {
    return null
  }
  const box = frameBox(item.rectMm, paper.pxPerMm)
  const window = item.sourceCropRect ?? FULL_CROP
  const quarterTurns = item.photoQuarterTurns ?? 0
  const straightenDeg = item.straightenDeg ?? 0
  const flipH = item.photoFlipH === true
  const flipV = item.photoFlipV === true
  const turned = quarterTurns > 0 || straightenDeg !== 0 || flipH || flipV
  const filter = adjustFilter(item.adjust)
  const photoBox: CSSProperties = turned
    ? turnedPhotoStyle(
        { width: box.width, height: box.height },
        window,
        quarterTurns,
        straightenDeg,
        { h: flipH, v: flipV },
      )
    : imageCropBox(window)
  return (
    <div
      className="po-paper-photo"
      data-frame-id={frameId}
      style={{
        ...box,
        opacity,
        ...(item.rotation === 0
          ? {}
          : { transform: `rotate(${String(item.rotation)}deg)` }),
      }}
    >
      {/* a tier swap keeps the drawn picture until the next one is decoded in its own element */}
      <SwapImg
        className="po-paper-photo-image"
        alt=""
        decoding="async"
        source={{ src }}
        style={{ ...photoBox, filter }}
      />
    </div>
  )
}
