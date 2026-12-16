import { pageLabel, pagesOf, type ResolvedItem } from '../../../core'
import { alongFrame } from './cropModel'
import { takesPick } from './quiet'

/** A frame's level box in fractions of the paper's box (the kit's `Frame`) and its turn about its middle. */
export interface PickBox {
  frameId: string
  x: number
  y: number
  w: number
  h: number
  /** Degrees, as the engine turns it. */
  angle: number
}

/**
 * The frames Arrange picks, topmost first: `takesPick`'s (a frame of this
 * spread that holds a photo; text frames, empty frames and a master's items
 * are left alone).
 */
export function pickBoxes(
  items: readonly ResolvedItem[],
  widthMm: number,
  heightMm: number,
): PickBox[] {
  return items
    .filter(takesPick)
    .map((item) => ({
      frameId: item.frameId,
      x: item.rectMm.x / widthMm,
      y: item.rectMm.y / heightMm,
      w: item.rectMm.width / widthMm,
      h: item.rectMm.height / heightMm,
      angle: item.rotation,
    }))
    .reverse()
}

/** Whether a point (fractions) lies in a box turned about its middle; `aspect` is the paper's width over height. */
function inTurned(b: PickBox, x: number, y: number, aspect: number): boolean {
  const { dx, dy } = alongFrame(
    (x - b.x - b.w / 2) * aspect,
    y - b.y - b.h / 2,
    b.angle,
  )
  return Math.abs(dx) <= (b.w * aspect) / 2 && Math.abs(dy) <= b.h / 2
}

/**
 * The topmost picked frame under a point in fractions of the paper's box,
 * else null. A turned frame is hit inside its turned box (the kit's `angle`
 * rule: along the frame's own axes), never by its level bounding box.
 */
export function frameAt(
  boxes: readonly PickBox[],
  x: number,
  y: number,
  aspect: number,
): string | null {
  const hit = boxes.find((b) =>
    b.angle === 0
      ? x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h
      : inTurned(b, x, y, aspect),
  )
  return hit?.frameId ?? null
}

/** The table's camera as the kit's `Table` keeps it: its scale and offset. */
export interface CameraView {
  scale: number
  x: number
  y: number
}

/**
 * The transform that carries what stands at the camera's fit to where the
 * camera is now (origin: the table's top left): the spread keeps the kit's
 * place at fit (`OnTable`) and follows a zoom or a pan of the camera. No fit
 * kept yet: none.
 */
export function followCamera(now: CameraView, fit: CameraView | null): string {
  if (fit === null || !(fit.scale > 0)) {
    return 'none'
  }
  const k = now.scale / fit.scale
  if (k === 1 && now.x === fit.x && now.y === fit.y) {
    return 'none'
  }
  const x = now.x - k * fit.x
  const y = now.y - k * fit.y
  return `translate(${String(x)}px, ${String(y)}px) scale(${String(k)})`
}

/**
 * The words of the bar's pager (the kit's `NumRange`, rd-prod-w2-1 §2): the open spread's pages over the
 * book's, `1 / 20`, `2–3 / 20`, …, `20 / 20`.
 */
export function pagerWords(index: number, spreadCount: number): string {
  return `${pageLabel(index, spreadCount)} / ${String(pagesOf(spreadCount))}`
}
