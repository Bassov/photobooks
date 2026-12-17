import type { RectMm } from '../../../../core'
import {
  HANDLE_SETS,
  SMALL,
  type HandleAt,
  type HandleId,
  type HandleMode,
  type Point,
  type ScreenFrame,
} from '../../../kitDesign'

/** Half a whole hit square (the kit's 15 px). */
const HALF = SMALL.hit / 2
/** A side shorter than this (screen px) gives its hit squares only a quarter of it inside the frame. */
export const SHORT_SIDE_PX = 30

/** A frame (mm, its angle) on the screen: its middle and its own width and height in px (the kit's `ScreenFrame`).
 *  `paper` is the paper's box on the screen, `spreadWidthMm` the spread's width it shows. */
export function screenOf(
  rect: RectMm,
  paper: Pick<DOMRect, 'left' | 'top' | 'width'>,
  spreadWidthMm: number,
): ScreenFrame {
  const px = paper.width / spreadWidthMm
  return {
    cx: paper.left + (rect.x + rect.width / 2) * px,
    cy: paper.top + (rect.y + rect.height / 2) * px,
    w: rect.width * px,
    h: rect.height * px,
  }
}

/** A point in the frame's own axes, from its middle (the frame turned back by `angle`). */
function local(frame: ScreenFrame, angle: number, point: Point): Point {
  const t = (angle * Math.PI) / 180
  const dx = point.x - frame.cx
  const dy = point.y - frame.cy
  return {
    x: dx * Math.cos(t) + dy * Math.sin(t),
    y: -dx * Math.sin(t) + dy * Math.cos(t),
  }
}

/** Whether `v` lies in a hit square's span on one axis: `c` its centre, `f` its place on the side (0, 0.5, 1),
 *  `side` the frame's side on that axis. Under 30 px a square reaches at most a quarter of the side inside the
 *  frame, so the squares of one side never meet over its middle (Designer rd-design-3 3.1). */
function inSpan(v: number, c: number, f: number, side: number): boolean {
  let lo = c - HALF
  let hi = c + HALF
  if (side < SHORT_SIDE_PX) {
    const quarter = side / 4
    if (f === 0) hi = Math.min(hi, -side / 2 + quarter)
    else if (f === 1) lo = Math.max(lo, side / 2 - quarter)
    else {
      lo = Math.max(lo, -quarter)
      hi = Math.min(hi, quarter)
    }
  }
  return v >= lo && v <= hi
}

const centreOf = (h: HandleAt, frame: ScreenFrame): Point => ({
  x: (h.fx - 0.5) * frame.w + h.dx,
  y: (h.fy - 0.5) * frame.h + h.dy,
})

/**
 * The handle a press at `point` (client px) takes on a frame shown with the set `mode` (Spec rd-prod-w3 §7 P23b,
 * the product's hit test over the kit's whole squares): the squares of short sides as `inSpan`; where squares
 * overlap (a frame under 2 px on the screen) the nearer handle's centre wins. Null when the press is in no square.
 */
export function handleAt(
  frame: ScreenFrame,
  angle: number,
  mode: HandleMode,
  point: Point,
): HandleId | null {
  const p = local(frame, angle, point)
  let best: { id: HandleId; d: number } | null = null
  for (const h of HANDLE_SETS[mode]) {
    const c = centreOf(h, frame)
    if (!inSpan(p.x, c.x, h.fx, frame.w) || !inSpan(p.y, c.y, h.fy, frame.h))
      continue
    const d = Math.hypot(p.x - c.x, p.y - c.y)
    if (best === null || d < best.d) best = { id: h.id, d }
  }
  return best?.id ?? null
}
