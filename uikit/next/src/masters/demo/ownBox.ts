import type { Frame } from "../../book/demo/layouts"
import type { FrameKey } from "../../design/demo/inspector"
import { SPREAD_MM } from "../../design/demo/spreads"

/* A master's text the spread made its own, moved and sized on the page or from its panel's X, Y, W, H (rd-masters
   M247, hand-off 4.5 "Override": the spread's own item is moved, sized and typed in). Fractions of the spread, as
   the text's box is kept. Kit only: the product keeps its own. */

/** The smallest side a sizing drag leaves, in mm (rd-design's fields: W and H run from 5 mm). */
export const MIN_MM = 5

const MIN = { w: MIN_MM / SPREAD_MM.w, h: MIN_MM / SPREAD_MM.h }

/** The box moved by `dx`, `dy` (fractions of the spread). */
export const movedBy = (f: Frame, dx: number, dy: number): Frame => ({ ...f, x: f.x + dx, y: f.y + dy })

/** The box sized by a handle (`nw`, `n`, `ne`, `w`, `e`, `sw`, `s`, `se`) dragged by `dx`, `dy`: the edges it names
 *  follow, the others stay; no side goes under 5 mm (the moving edge stops there). */
export function sizedBy(f: Frame, handle: string, dx: number, dy: number): Frame {
  let { x, y, w, h } = f
  if (handle.includes("w")) {
    const d = Math.min(dx, f.w - MIN.w)
    x = f.x + d
    w = f.w - d
  } else if (handle.includes("e")) w = Math.max(MIN.w, f.w + dx)
  if (handle.includes("n")) {
    const d = Math.min(dy, f.h - MIN.h)
    y = f.y + d
    h = f.h - d
  } else if (handle.includes("s")) h = Math.max(MIN.h, f.h + dy)
  return { ...f, x, y, w, h }
}

/** The box with one of its panel's fields typed (`frameMm`'s millimetres, X from its own page's left edge). */
export function withMm(f: Frame, key: FrameKey, mm: number): Frame {
  const left = f.x >= 0.5 ? SPREAD_MM.w / 2 : 0
  if (key === "x") return { ...f, x: (mm + left) / SPREAD_MM.w }
  if (key === "y") return { ...f, y: mm / SPREAD_MM.h }
  if (key === "w") return { ...f, w: Math.max(MIN_MM, mm) / SPREAD_MM.w }
  return { ...f, h: Math.max(MIN_MM, mm) / SPREAD_MM.h }
}
