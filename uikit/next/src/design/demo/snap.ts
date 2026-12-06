import type { Frame } from "../../book/demo/layouts"
import { type DesignFrame, type DesignSpread, gridOf } from "./spreads"
import type { DesignView } from "./state"

/* Snapping a moved or sized frame (Designer spec rd-design 4.5, hand-off rd-design 4.5, `05`). Pure. The upright
   axis only: the lying line, guides and equal gaps are D5's. */

/** A moved or sized edge, or a moved frame's middle, catches within 6 px on the screen. */
export const SNAP_PX = 6
/** How far the upright line runs past the page's margin box, above and below, as a share of the spread's height
 *  (kit.js `snap(…, G.my - 0.02, 1 - G.my + 0.02)`): 344 px at Fit with the 174 mm margin box. */
export const LINE_PAST = 0.02

/** What an edge catches, in order at the same distance (the guide comes first with D5). */
export type SnapKind = "margin" | "column" | "frame edge" | "page middle"
const RANK: Readonly<Record<SnapKind, number>> = { margin: 1, column: 2, "frame edge": 3, "page middle": 4 }

/** A place on the spread's width an edge can catch, with the label its line shows. */
export interface SnapTarget {
  x: number
  kind: SnapKind
  label: string
}

/** The part of the moved box that caught: its left or right edge, or its middle. */
export type SnapEdge = "l" | "r" | "m"

/** The snap line as it stands: where (fractions of the spread), its label, and the frame and edge that caught. */
export interface Caught {
  x: number
  y0: number
  y1: number
  label: string
  edge: SnapEdge
  /** The frame whose edge caught (one frame moved or sized), so its line is left open there. */
  frame?: string
}

/** Where the frames not being moved and the page let an edge catch. Nothing with `Snap` off; the margins and the
 *  columns only with `Grid` on. `column n` counts a page's columns from its outside edge (`05`: `column 3`). */
export function snapTargets(
  spread: DesignSpread,
  frames: readonly DesignFrame[],
  moving: readonly string[],
  views: ReadonlySet<DesignView>,
): SnapTarget[] {
  if (!views.has("snap")) return []
  const out: SnapTarget[] = []
  if (views.has("grid")) {
    const g = gridOf(spread.grid)
    const cols = spread.grid.cols
    for (const side of [0, 1] as const) {
      const box = g.box(side)
      out.push({ x: box.x, kind: "margin", label: "margin" }, { x: box.x + box.w, kind: "margin", label: "margin" })
      for (let k = 0; k < cols; k++) {
        const label = `column ${String(side ? cols - k : k + 1)}`
        const x = g.colX(side, k)
        out.push({ x, kind: "column", label }, { x: x + g.colW, kind: "column", label })
      }
    }
  }
  for (const f of frames)
    if (!moving.includes(f.id))
      out.push({ x: f.x, kind: "frame edge", label: "frame edge" }, { x: f.x + f.w, kind: "frame edge", label: "frame edge" })
  out.push({ x: 0.25, kind: "page middle", label: "page middle" }, { x: 0.75, kind: "page middle", label: "page middle" })
  return out
}

/** Floating-point slack for "the same distance". */
const SAME = 1e-9

/** The nearest catch for the given edges within `reach` (fractions of the spread's width): the shift that puts the
 *  edge on its target, or null. Nearest wins; at the same distance the target's kind decides, then the edges' order. */
export function catchX(
  edges: readonly { edge: SnapEdge; x: number }[],
  targets: readonly SnapTarget[],
  reach: number,
): { shift: number; edge: SnapEdge; target: SnapTarget } | null {
  let best: { shift: number; edge: SnapEdge; target: SnapTarget } | null = null
  for (const e of edges)
    for (const t of targets) {
      const shift = t.x - e.x
      const d = Math.abs(shift)
      if (d > reach) continue
      const bd = best ? Math.abs(best.shift) : Infinity
      if (d < bd - SAME || (d <= bd + SAME && best && RANK[t.kind] < RANK[best.target.kind]))
        best = { shift, edge: e.edge, target: t }
    }
  return best
}

/** The edges of a box an edge can catch with: a moved box offers both sides and its middle. */
export const movedEdges = (b: Frame) => [
  { edge: "l" as const, x: b.x },
  { edge: "r" as const, x: b.x + b.w },
  { edge: "m" as const, x: b.x + b.w / 2 },
]

/** The snap line for a target: the height of its page's margin box and `LINE_PAST` beyond. */
export function lineOf(spread: DesignSpread, target: SnapTarget, edge: SnapEdge, frame?: string): Caught {
  const box = gridOf(spread.grid).box(target.x < 0.5 ? 0 : 1)
  return { x: target.x, y0: box.y - LINE_PAST, y1: box.y + box.h + LINE_PAST, label: target.label, edge, frame }
}

/** A scenario's still: the line a frame's edge stands on now (FH03, FH04, GR03), or null when it stands on none. */
export function caughtAt(
  spread: DesignSpread,
  frames: readonly DesignFrame[],
  id: string,
  edge: SnapEdge,
  views: ReadonlySet<DesignView>,
): Caught | null {
  const f = frames.find((fr) => fr.id === id)
  if (!f) return null
  const at = movedEdges(f).filter((e) => e.edge === edge)
  const hit = catchX(at, snapTargets(spread, frames, [id], views), SAME)
  return hit ? lineOf(spread, hit.target, edge, id) : null
}
