import { pageLabel, pagesOf, type ResolvedItem } from '../../../core'

/** A frame's box in fractions of the paper's box (the kit's `Frame`). */
export interface PickBox {
  frameId: string
  x: number
  y: number
  w: number
  h: number
}

/**
 * The frames Arrange picks, topmost first: a frame of this spread that holds
 * a photo (shown, missing or on its way). Text frames, empty frames and a
 * master's items take no pick (P21's quiet).
 */
export function pickBoxes(
  items: readonly ResolvedItem[],
  widthMm: number,
  heightMm: number,
): PickBox[] {
  return items
    .filter(
      (item) =>
        item.text === undefined &&
        item.assetId !== undefined &&
        item.parent !== true,
    )
    .map((item) => ({
      frameId: item.frameId,
      x: item.rectMm.x / widthMm,
      y: item.rectMm.y / heightMm,
      w: item.rectMm.width / widthMm,
      h: item.rectMm.height / heightMm,
    }))
    .reverse()
}

/** The topmost picked frame under a point in fractions of the paper's box, else null. */
export function frameAt(
  boxes: readonly PickBox[],
  x: number,
  y: number,
): string | null {
  const hit = boxes.find(
    (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h,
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
