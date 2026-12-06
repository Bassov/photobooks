import { createElement, Fragment } from "react"
import type { Frame } from "../../book/demo/layouts"
import { MIN_SIZE } from "./drag"
import { mmText } from "./guides"
import { catchAt, type Caught, lineOf, lyingLineOf, type SnapEdge, type SnapTarget } from "./snap"
import { type DesignSpread, SPREAD_MM } from "./spreads"

/* Drawing a frame with the Frame tool (Designer spec rd-design 4.2; hand-off rd-design 4.2, `05f`). Pure: fractions
   of the spread as `demo/spreads.ts` keeps them; `useDraw` turns the pointer into these. */

/** A point on the spread, fractions of its width and height. */
export interface SpreadPoint {
  x: number
  y: number
}

/** Floating-point slack: does an edge stand on its line, is a frame big enough. */
const ON = 1e-9

/** The box drawn from `a` (where the button went down) to `p` (the pointer), cut to the spread. `square` (Shift):
 *  as many millimetres down as across, the larger of the two, as far as the spread lets it. `middle` (Alt): `a` is
 *  the box's middle. */
export function drawnBox(a: SpreadPoint, p: SpreadPoint, square: boolean, middle: boolean): Frame {
  const right = p.x >= a.x
  const down = p.y >= a.y
  const roomX = middle ? Math.min(a.x, 1 - a.x) : right ? 1 - a.x : a.x
  const roomY = middle ? Math.min(a.y, 1 - a.y) : down ? 1 - a.y : a.y
  let w = Math.min(Math.abs(p.x - a.x), roomX)
  let h = Math.min(Math.abs(p.y - a.y), roomY)
  if (square) {
    const mm = Math.min(Math.max(w * SPREAD_MM.w, h * SPREAD_MM.h), roomX * SPREAD_MM.w, roomY * SPREAD_MM.h)
    w = mm / SPREAD_MM.w
    h = mm / SPREAD_MM.h
  }
  if (middle) return { x: a.x - w, y: a.y - h, w: 2 * w, h: 2 * h }
  return { x: right ? a.x : a.x - w, y: down ? a.y : a.y - h, w, h }
}

/** A drawn box makes a frame when it is at least 5 × 5 mm; a smaller one makes nothing. */
export const bigEnough = (f: Frame) => f.w >= MIN_SIZE.w - ON && f.h >= MIN_SIZE.h - ON

/** `New frame 77 × 68.6 mm` (hand-off 4.2): the words, the size in `<b>` (one decimal when it is not whole). */
export const newFrameLine = (f: Frame) =>
  createElement(
    Fragment,
    null,
    "New frame ",
    createElement("b", null, `${mmText(f.w * SPREAD_MM.w)} × ${mmText(f.h * SPREAD_MM.h)} mm`),
  )

/** Where an edge of a box stands along its axis. */
const edgeAt = (b: Frame, e: SnapEdge) =>
  e === "l" ? b.x : e === "r" ? b.x + b.w : e === "t" ? b.y : e === "b" ? b.y + b.h : NaN

/** The edges a drawing moves on one axis: the pointer's side; with Alt both sides. */
function movingEdges(b: Frame, lo: SnapEdge, hi: SnapEdge, pointerHi: boolean, middle: boolean) {
  const all = [
    { edge: lo, at: edgeAt(b, lo) },
    { edge: hi, at: edgeAt(b, hi) },
  ]
  return middle ? all : all.filter((e) => (e.edge === hi) === pointerHi)
}

/** The drawn box with its edges caught (as a moved frame's: within `reach`, fractions, on each axis), and the snap
 *  lines its edges stand on, which leave the new frame's line open there (`id`). Upright lines catch across;
 *  `targetsY` (the lying guides) down. */
export function drawSnapped(
  spread: DesignSpread,
  a: SpreadPoint,
  p: SpreadPoint,
  opts: { square: boolean; middle: boolean },
  targets: readonly SnapTarget[],
  targetsY: readonly SnapTarget[],
  reach: { x: number; y: number },
  id: string,
): { box: Frame; lines: Caught[] } {
  const raw = drawnBox(a, p, false, opts.middle)
  const right = p.x >= a.x
  const down = p.y >= a.y
  const hit = catchAt(movingEdges(raw, "l", "r", right, opts.middle), targets, reach.x)
  const hitY = catchAt(movingEdges(raw, "t", "b", down, opts.middle), targetsY, reach.y)
  // an edge on the pointer's side follows the shift; with Alt the other side moves the other way
  const towards = (edge: SnapEdge, pointerSide: SnapEdge) => (edge === pointerSide ? 1 : -1)
  const q = {
    x: p.x + (hit ? hit.shift * towards(hit.edge, right ? "r" : "l") : 0),
    y: p.y + (hitY ? hitY.shift * towards(hitY.edge, down ? "b" : "t") : 0),
  }
  const box = drawnBox(a, q, opts.square, opts.middle)
  const lines: Caught[] = []
  if (hit && Math.abs(edgeAt(box, hit.edge) - hit.target.at) < ON) lines.push(lineOf(spread, hit.target, hit.edge, id))
  if (hitY && Math.abs(edgeAt(box, hitY.edge) - hitY.target.at) < ON)
    lines.push(lyingLineOf(hitY.target, box, hitY.edge, id))
  return { box, lines }
}
