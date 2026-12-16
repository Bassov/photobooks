import {
  shownCropRect,
  type Frame,
  type NormalizedRect,
  type RectMm,
  type ResolvedItem,
} from '../../../core'
import { panCrop, scaleCrop, type PhotoCorner } from '../../../editor/cropMath'
import { ZOOM_MAX, ZOOM_MIN } from '../../kitFrame'

/** The engine's crop of a frame. */
export type EngineCrop = NonNullable<Frame['crop']>

export type { PhotoCorner }

/** A crop's zoom (1 = the frame filled): destructured, as the polka tree's T3 reads a dotted zoom as the
 *  interface's size. */
function zoomOf({ zoom }: EngineCrop): number {
  return zoom
}

/**
 * The photo's whole extent as the kit's `PhotoExtent` draws it (its `Extent`): the middle's offset from the
 * frame's middle and the size the photo shows at (after its quarter turns), as fractions of the frame's width and
 * height, and its straighten turn in degrees.
 */
export interface PhotoExtent {
  cx: number
  cy: number
  w: number
  h: number
  turn: number
}

/**
 * The resolved item's photo, uncut, as the paper lays it out (`PaperPhoto`: `imageCropBox`, or
 * `turnedPhotoStyle` for a turned photo): the image in source orientation, centred on the frame, shifted so the
 * crop window's middle sits there, then turned about the frame's middle.
 */
export function extentOf(
  item: Pick<
    ResolvedItem,
    'rectMm' | 'sourceCropRect' | 'photoQuarterTurns' | 'straightenDeg'
  >,
): PhotoExtent {
  const { width: fw, height: fh } = item.rectMm
  const win: NormalizedRect = item.sourceCropRect ?? {
    x: 0,
    y: 0,
    width: 1,
    height: 1,
  }
  const quarters = item.photoQuarterTurns ?? 0
  const straighten = item.straightenDeg ?? 0
  const odd = quarters % 2 === 1
  const width = (odd ? fh : fw) / win.width
  const height = (odd ? fw : fh) / win.height
  const sx = (0.5 - (win.x + win.width / 2)) * width
  const sy = (0.5 - (win.y + win.height / 2)) * height
  const a = ((quarters * 90 + straighten) * Math.PI) / 180
  const [cos, sin] = [Math.cos(a), Math.sin(a)]
  const [shownW, shownH] = odd ? [height, width] : [width, height]
  return {
    cx: (sx * cos - sy * sin) / fw,
    cy: (sx * sin + sy * cos) / fh,
    w: shownW / fw,
    h: shownH / fh,
    turn: straighten,
  }
}

function pct(f: number): string {
  return `${String(f * 100)}%`
}

/** The extent's box in its frame (left, top, width, height in % of the frame; its turn): its line and corners. */
export function extentPlace(e: PhotoExtent): {
  left: string
  top: string
  width: string
  height: string
  rotate?: string
} {
  return {
    left: pct(0.5 + e.cx - e.w / 2),
    top: pct(0.5 + e.cy - e.h / 2),
    width: pct(e.w),
    height: pct(e.h),
    ...(e.turn === 0 ? {} : { rotate: `${String(e.turn)}deg` }),
  }
}

/** The pointer's move on the screen as a move along a frame turned `angle` degrees (the kit's `alongFrame`). */
export function alongFrame(
  dx: number,
  dy: number,
  angle: number,
): { dx: number; dy: number } {
  const a = (angle * Math.PI) / 180
  const [cos, sin] = [Math.cos(a), Math.sin(a)]
  return { dx: dx * cos + dy * sin, dy: -dx * sin + dy * cos }
}

/** The kit's wheel (`PhotoInFrame` `wheelZoom`): 100 px zoom the photo 10 % of itself, whole per cent, 100–400. */
export function wheelZoom(percent: number, deltaY: number): number {
  return Math.max(
    ZOOM_MIN,
    Math.min(ZOOM_MAX, Math.round(percent * 1.1 ** (-deltaY / 100))),
  )
}

/** What a gesture reads of the frame at its press. */
export interface CropFrame {
  rect: RectMm
  crop: EngineCrop
  /** The photo's file, width over height. */
  aspect: number
  fit: Frame['fit']
}

/** The photo dragged `dx`, `dy` px over its frame drawn `framePx` (the same px), kept inside it (`panCrop`). */
export function dragged(
  from: CropFrame,
  framePx: { width: number; height: number },
  dx: number,
  dy: number,
): EngineCrop {
  return panCrop(from.rect, from.crop, from.aspect, framePx, dx, dy, from.fit)
}

/**
 * The photo sized by a corner of its extent moved `dMm` (frame mm, along the frame), the opposite corner kept
 * (`alt`: the middle) (`scaleCrop`); past the bar's 400 % the corner stops where the zoom reaches it.
 */
export function sized(
  from: CropFrame,
  corner: PhotoCorner,
  dMm: { x: number; y: number },
  alt: boolean,
): EngineCrop {
  const { rect, crop, aspect } = from
  const win = shownCropRect(rect, crop, aspect, 'fill')
  const width = rect.width / win.width
  const height = rect.height / win.height
  const left = -win.x * width
  const top = -win.y * height
  const kx = corner.endsWith('e') ? 1 : 0
  const ky = corner.startsWith('s') ? 1 : 0
  const scale = (pointX: number, pointY: number) =>
    scaleCrop(rect, crop, aspect, 'fill', corner, { x: pointX, y: pointY }, alt)
      .crop
  const next = scale(left + kx * width + dMm.x, top + ky * height + dMm.y)
  const most = ZOOM_MAX / 100
  if (zoomOf(next) <= most) return next
  const [ax, ay] = alt ? [0.5, 0.5] : [1 - kx, 1 - ky]
  const k = most / zoomOf(crop)
  return scale(
    left + (ax + k * (kx - ax)) * width,
    top + (ay + k * (ky - ay)) * height,
  )
}

/** The crop at a whole `percent` of zoom about the same middle (the wheel; the bar's own is `zoomPhoto`). */
export function zoomed(from: CropFrame, percent: number): EngineCrop {
  const zoom = percent / 100
  return panCrop(
    from.rect,
    { ...from.crop, zoom },
    from.aspect,
    { width: 1, height: 1 },
    0,
    0,
    from.fit,
  )
}

/** The same crop (nothing to dispatch): zoom and middle within a millionth. */
export function sameCrop(a: EngineCrop, b: EngineCrop): boolean {
  const near = (p: number, q: number) => Math.abs(p - q) < 1e-6
  return (
    near(zoomOf(a), zoomOf(b)) &&
    near(a.center.x, b.center.x) &&
    near(a.center.y, b.center.y)
  )
}
