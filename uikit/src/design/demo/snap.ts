import type { Frame } from "../../book/demo/layouts"
import {
  type Caught,
  type EqualGaps,
  lineOf,
  lyingLineOf,
  mmText,
  type SnapEdge,
  type SnapKind,
  type SnapState,
  type SnapTarget,
} from "../types"
import { type DesignFrame, type DesignGuide, type DesignSpread, gridOf, SPREAD_MM } from "./spreads"
import type { DesignView } from "./state"

export {
  type Caught,
  type EqualGaps,
  LINE_PAST,
  lineOf,
  lyingLineOf,
  type SnapEdge,
  type SnapKind,
  type SnapState,
  type SnapTarget,
} from "../types"

/* Snapping a moved or sized frame (Designer spec rd-design 4.5, hand-off rd-design 4.5, `05`, `37` row 3). Pure.
   One line an axis at most: the upright one catches the margins, the columns, the frames' edges, the pages' middles
   and the upright guides (D4, D5); the lying one catches the top and bottom margins, the rows, the frames' top and
   bottom edges and the lying guides (rd-design 4.5). Equal gaps are looked for across when nothing else caught
   there (D5). */

/** A moved or sized edge, or a moved frame's middle, catches within 8 px on the screen: frames, guides, page
 *  middles, equal gaps (the product's `FRAME_SNAP_PULL_PX`, `src/editor/snapIndex.ts`; rd-prod-w3 KD6). */
export const SNAP_PX = 8

/** The grid's lines (margins, columns, rows) catch within 16 px, and only while the grid shows (the product's
 *  `GRID_SNAP_PULL_PX`, `src/editor/gridSnap.ts`; `snapTargets` gives them only with `Grid` on). */
export const GRID_SNAP_PX = 16

/** A grid line's reach against the `reach` the callers give for `SNAP_PX`. */
const GRID_REACH = GRID_SNAP_PX / SNAP_PX

const onGrid = (kind: SnapKind) => kind === "margin" || kind === "column" || kind === "row"
/* The lying line's label room lives in `design/types.ts` (rd-prod-w3 KD2). */
export { LABEL_ROOM_PX } from "../types"

/** What an edge catches (`SnapKind`, `design/types.ts`), in order at the same distance. */
const RANK: Readonly<Record<SnapKind, number>> = {
  guide: 0,
  margin: 1,
  column: 2,
  row: 2,
  "frame edge": 3,
  "page middle": 4,
}


export const NO_SNAP: SnapState = { lines: [], gaps: null }

const guidesOn = (views: ReadonlySet<DesignView>) => views.has("snap") && views.has("guides")

/** Where the frames not being moved, the page and the upright guides let an edge catch across. Nothing with `Snap`
 *  off; the margins and the columns only with `Grid` on, the guides only with `Guides` on. `column n` counts a
 *  page's columns from its outside edge (`05`: `column 3`). */
export function snapTargets(
  spread: DesignSpread,
  frames: readonly DesignFrame[],
  moving: readonly string[],
  views: ReadonlySet<DesignView>,
  guides: readonly DesignGuide[] = spread.guides,
): SnapTarget[] {
  if (!views.has("snap")) return []
  const out: SnapTarget[] = []
  if (guidesOn(views))
    for (const g of guides) if (g.axis === "v") out.push({ at: g.at, kind: "guide", label: "guide" })
  if (views.has("grid")) {
    const g = gridOf(spread.grid)
    const cols = spread.grid.cols
    for (const side of [0, 1] as const) {
      const box = g.box(side)
      out.push({ at: box.x, kind: "margin", label: "margin" }, { at: box.x + box.w, kind: "margin", label: "margin" })
      for (let k = 0; k < cols; k++) {
        const label = `column ${String(side ? cols - k : k + 1)}`
        const x = g.colX(side, k)
        out.push({ at: x, kind: "column", label }, { at: x + g.colW, kind: "column", label })
      }
    }
  }
  for (const f of frames)
    if (!moving.includes(f.id))
      out.push({ at: f.x, kind: "frame edge", label: "frame edge" }, { at: f.x + f.w, kind: "frame edge", label: "frame edge" })
  out.push({ at: 0.25, kind: "page middle", label: "page middle" }, { at: 0.75, kind: "page middle", label: "page middle" })
  return out
}

/** Where the frames not being moved, the page and the lying guides let an edge catch down the spread. Nothing with
 *  `Snap` off; the top and bottom margins and the rows only with `Grid` on, the guides only with `Guides` on.
 *  `row n` counts the rows from the top (rd-design 4.5). */
export function snapTargetsY(
  spread: DesignSpread,
  frames: readonly DesignFrame[],
  moving: readonly string[],
  views: ReadonlySet<DesignView>,
  guides: readonly DesignGuide[] = spread.guides,
): SnapTarget[] {
  if (!views.has("snap")) return []
  const out: SnapTarget[] = []
  if (guidesOn(views))
    for (const g of guides) if (g.axis === "h") out.push({ at: g.at, kind: "guide", label: "guide" })
  if (views.has("grid")) {
    const g = gridOf(spread.grid)
    // both pages share the top and bottom margins and the rows
    const box = g.box(0)
    out.push({ at: box.y, kind: "margin", label: "margin" }, { at: box.y + box.h, kind: "margin", label: "margin" })
    for (let r = 0; r < spread.grid.rows; r++) {
      const label = `row ${String(r + 1)}`
      const y = g.rowY(r)
      out.push({ at: y, kind: "row", label }, { at: y + g.rowH, kind: "row", label })
    }
  }
  for (const f of frames)
    if (!moving.includes(f.id))
      out.push({ at: f.y, kind: "frame edge", label: "frame edge" }, { at: f.y + f.h, kind: "frame edge", label: "frame edge" })
  return out
}

/** Floating-point slack for "the same distance". */
const SAME = 1e-9

/** The nearest catch for the given edges within `reach` (fractions along the axis, `SNAP_PX` on the screen; the
 *  grid's lines reach `GRID_SNAP_PX`): the shift that puts the edge on its target, or null. Nearest wins; at the
 *  same distance the target's kind decides, then the edges' order. */
export function catchAt(
  edges: readonly { edge: SnapEdge; at: number }[],
  targets: readonly SnapTarget[],
  reach: number,
): { shift: number; edge: SnapEdge; target: SnapTarget } | null {
  let best: { shift: number; edge: SnapEdge; target: SnapTarget } | null = null
  for (const e of edges)
    for (const t of targets) {
      const shift = t.at - e.at
      const d = Math.abs(shift)
      if (d > (onGrid(t.kind) ? reach * GRID_REACH : reach)) continue
      const bd = best ? Math.abs(best.shift) : Infinity
      if (d < bd - SAME || (d <= bd + SAME && best && RANK[t.kind] < RANK[best.target.kind]))
        best = { shift, edge: e.edge, target: t }
    }
  return best
}

/** The edges of a box an edge can catch with across: both sides and its middle. */
export const movedEdges = (b: Frame) => [
  { edge: "l" as const, at: b.x },
  { edge: "r" as const, at: b.x + b.w },
  { edge: "m" as const, at: b.x + b.w / 2 },
]

/** The edges of a box an edge can catch with down: its top, its bottom and its middle. */
export const movedEdgesY = (b: Frame) => [
  { edge: "t" as const, at: b.y },
  { edge: "b" as const, at: b.y + b.h },
  { edge: "c" as const, at: b.y + b.h / 2 },
]

/** Whether an edge lies across (it catches a lying guide). */
export const isAcross = (edge: SnapEdge) => edge === "t" || edge === "b" || edge === "c"

/** Equal gaps for a box moved across among `others` (the frames not moved): the frames beside it on its height,
 *  in order (not a frame the box lies inside, its ground); for two neighbours with a gap between them, the box at that gap left of them, right of them, or
 *  centred between them. The nearest within `reach` (fractions of the width) wins: its shift and its measures. */
export function catchGaps(box: Frame, others: readonly Frame[], reach: number): { shift: number; gaps: EqualGaps } | null {
  // a frame the box lies inside on its height is the ground the row stands on (05 under page 7's row), not beside it
  const ground = (f: Frame) => f.x <= box.x && f.x + f.w >= box.x + box.w && f.y <= box.y && f.y + f.h >= box.y + box.h
  const row = others
    .filter((f) => f.y < box.y + box.h && f.y + f.h > box.y && !ground(f))
    .sort((a, b) => a.x - b.x)
  const clear = (l: number) =>
    row.every((f) => f.x >= l + box.w - SAME || f.x + f.w <= l + SAME)
  let best: { shift: number; gaps: EqualGaps } | null = null
  for (let i = 0; i + 1 < row.length; i++) {
    const a = row[i]
    const b = row[i + 1]
    if (!a || !b) continue
    const ar = a.x + a.w
    const ref = b.x - ar
    const between = (b.x - ar - box.w) / 2
    const places: [number, number][] = [
      [a.x - ref - box.w, ref],
      [b.x + b.w + ref, ref],
      [ar + between, between],
    ]
    for (const [l, gap] of places) {
      const shift = l - box.x
      if (!(gap > SAME) || Math.abs(shift) > reach || !clear(l)) continue
      if (best && Math.abs(shift) >= Math.abs(best.shift) - SAME) continue
      const moved = { ...box, x: l }
      const three = [moved, a, b].sort((p, q) => p.x - q.x)
      const [p, q, r] = three as [Frame, Frame, Frame]
      const top = Math.max(p.y, q.y, r.y)
      const bottom = Math.min(p.y + p.h, q.y + q.h, r.y + r.h)
      best = {
        shift,
        gaps: {
          gaps: [
            [p.x + p.w, q.x],
            [q.x + q.w, r.x],
          ],
          y: (top + bottom) / 2,
          under: Math.max(p.y + p.h, q.y + q.h, r.y + r.h),
          label: `equal gaps, ${mmText(gap * SPREAD_MM.w)} mm`,
        },
      }
    }
  }
  return best
}

/** A scenario's still: the line a frame's edge stands on now (FH03, FH04, GR03, GR04), or null when it stands on
 *  none. */
export function caughtAt(
  spread: DesignSpread,
  frames: readonly DesignFrame[],
  id: string,
  edge: SnapEdge,
  views: ReadonlySet<DesignView>,
  guides: readonly DesignGuide[] = spread.guides,
): Caught | null {
  const f = frames.find((fr) => fr.id === id)
  if (!f) return null
  if (isAcross(edge)) {
    const hit = catchAt(movedEdgesY(f).filter((e) => e.edge === edge), snapTargetsY(spread, frames, [id], views, guides), SAME)
    return hit ? lyingLineOf(hit.target, f, edge, id) : null
  }
  const hit = catchAt(movedEdges(f).filter((e) => e.edge === edge), snapTargets(spread, frames, [id], views, guides), SAME)
  return hit ? lineOf(spread, hit.target, edge, id) : null
}

/** A scenario's still: the equal gaps a frame stands at now (GR05), or null. */
export function gapsAt(frames: readonly DesignFrame[], id: string, views: ReadonlySet<DesignView>): EqualGaps | null {
  const f = frames.find((fr) => fr.id === id)
  if (!f || !views.has("snap")) return null
  return catchGaps(f, frames.filter((o) => o.id !== id), SAME)?.gaps ?? null
}
