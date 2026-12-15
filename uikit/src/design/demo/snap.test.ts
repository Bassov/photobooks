import { describe, expect, it } from "vitest"
import {
  catchAt,
  catchGaps,
  GRID_SNAP_PX,
  movedEdges,
  movedEdgesY,
  SNAP_PX,
  type SnapTarget,
  snapTargets,
  snapTargetsY,
} from "./snap"
import { type DesignFrame, type DesignSpread, GRID_A, gridOf, SPREAD_MM, spreadAt } from "./spreads"
import type { DesignView } from "./state"

// A spread with master A's grid (margins 18 mm, 4 rows of 5 mm gaps) and no guides: only the grid and the frames.
const SPREAD: DesignSpread = { ...spreadAt(0), grid: GRID_A, guides: [] }
const G = gridOf(GRID_A)
const VIEWS: ReadonlySet<DesignView> = new Set<DesignView>(["grid", "guides", "snap"])
/** `SNAP_PX` at Fit (396 px tall, 1056 px wide): the reach `useDrag` passes. */
const REACH_Y = SNAP_PX / 396
const REACH_X = SNAP_PX / 1056
const MM_Y = 1 / SPREAD_MM.h
const MM_X = 1 / SPREAD_MM.w

// Down the spread the grid's lines stand at 18, 57.75, 62.75, 102.5, 107.5, 147.25, 152.25 and 192 mm; the other
// frame's at 130 and 170 mm. The moved frame (30 mm tall, 20 mm wide at 25 mm) stands sideways away from every
// column, margin, frame edge and page middle; the reach is 4.24 mm either way, 8.48 mm for the grid's lines.
const MOVED: DesignFrame = { id: "m", kind: "empty", x: 25 * MM_X, y: 38 * MM_Y, w: 20 * MM_X, h: 30 * MM_Y }
const OTHER: DesignFrame = { id: "o", kind: "empty", x: 0.6, y: 130 * MM_Y, w: 0.2, h: 40 * MM_Y }
const FRAMES = [MOVED, OTHER]

/** Where the moved frame's top lands after a move down to `y` (the snap's shift added, as `useDrag` does). */
function landsY(y: number) {
  const hit = catchAt(movedEdgesY({ ...MOVED, y }), snapTargetsY(SPREAD, FRAMES, ["m"], VIEWS), REACH_Y)
  return { y: y + (hit?.shift ?? 0), label: hit?.target.label }
}

describe("snap down the spread (rd-design 4.5)", () => {
  it("catches the top margin moving up within reach", () => {
    expect(landsY(G.box(0).y + 2 * MM_Y)).toEqual({ y: G.box(0).y, label: "margin" })
  })

  it("catches a row's top moving down within reach", () => {
    const row2 = G.rowY(1)
    const got = landsY(row2 - 2 * MM_Y)
    expect(got.label).toBe("row 2")
    expect(got.y).toBeCloseTo(row2, 12)
  })

  it("catches another frame's top edge with its bottom edge", () => {
    const y = OTHER.y - MOVED.h - 2 * MM_Y
    const got = landsY(y)
    expect(got.label).toBe("frame edge")
    expect(got.y + MOVED.h).toBeCloseTo(OTHER.y, 12)
  })

  it("does not catch beyond reach, nor with Snap off, nor the moved frame itself", () => {
    // with the grid hidden nothing lies within 4.24 mm of the frame's top, bottom or middle (38, 53, 68 mm)
    const noGrid = snapTargetsY(SPREAD, FRAMES, ["m"], new Set<DesignView>(["snap", "guides"]))
    expect(catchAt(movedEdgesY(MOVED), noGrid, REACH_Y)).toBeNull()
    expect(snapTargetsY(SPREAD, FRAMES, ["m"], new Set<DesignView>(["grid"]))).toEqual([])
    expect(snapTargetsY(SPREAD, FRAMES, ["m"], VIEWS).some((t) => t.at === MOVED.y)).toBe(false)
  })

  it("keeps rows and margins down to Grid on, frames' edges without it", () => {
    const kinds = new Set(snapTargetsY(SPREAD, FRAMES, ["m"], new Set<DesignView>(["snap"])).map((t) => t.kind))
    expect([...kinds]).toEqual(["frame edge"])
  })

  it("leaves the sideways catch to its own targets: a move down catches no row across", () => {
    const targets = snapTargets(SPREAD, FRAMES, ["m"], VIEWS)
    // across, the frame's left edge (25 mm) lies 7 mm from the outside margin (18 mm): within the grid's 16 px
    const hit = catchAt(movedEdges({ ...MOVED, y: G.box(0).y }), targets, REACH_X)
    expect(hit?.target.kind).toBe("margin")
    expect((hit?.shift ?? 0) * SPREAD_MM.w).toBeCloseTo(-7, 9)
    expect(targets.some((t) => t.kind === "row")).toBe(false)
  })
})

// The product's pulls (rd-prod-w3 KD6): 8 px for frames, guides and page middles (`FRAME_SNAP_PULL_PX`), 16 px for
// the grid's columns, rows and margins (`GRID_SNAP_PULL_PX`), the grid's only while it shows. A 1024 px wide paper:
// every distance a whole fraction.
describe("snap distances, the product's", () => {
  const W = 1024
  const reach = SNAP_PX / W
  const px = (n: number) => n / W
  const edge = [{ edge: "l" as const, at: 0.5 }]
  const at = (kind: SnapTarget["kind"], d: number): SnapTarget[] => [{ at: 0.5 + px(d), kind, label: kind }]

  it("are 8 px and 16 px", () => {
    expect(SNAP_PX).toBe(8)
    expect(GRID_SNAP_PX).toBe(16)
  })

  it.each(["frame edge", "guide", "page middle"] as const)("a %s catches at 8 px and not at 9", (kind) => {
    expect(catchAt(edge, at(kind, 8), reach)?.shift).toBe(px(8))
    expect(catchAt(edge, at(kind, -8), reach)?.shift).toBe(px(-8))
    expect(catchAt(edge, at(kind, 9), reach)).toBeNull()
  })

  it.each(["column", "row", "margin"] as const)("a %s catches at 16 px and not at 17", (kind) => {
    expect(catchAt(edge, at(kind, 16), reach)?.shift).toBe(px(16))
    expect(catchAt(edge, at(kind, -16), reach)?.shift).toBe(px(-16))
    expect(catchAt(edge, at(kind, 17), reach)).toBeNull()
  })

  it("the nearer wins over the grid's longer pull", () => {
    const targets = [...at("column", 12), ...at("frame edge", -7)]
    expect(catchAt(edge, targets, reach)?.target.kind).toBe("frame edge")
  })

  it("a column 12 px off catches with the grid shown, not with it hidden", () => {
    const col = G.colX(0, 1)
    const x = col + 12 / 1056
    const box = { ...MOVED, x }
    const shown = catchAt([{ edge: "l", at: x }], snapTargets(SPREAD, [], ["m"], VIEWS), REACH_X)
    expect(shown?.target.label).toBe("column 2")
    expect(box.x + (shown?.shift ?? 0)).toBeCloseTo(col, 12)
    const hidden = snapTargets(SPREAD, [], ["m"], new Set<DesignView>(["snap", "guides"]))
    expect(hidden.some((t) => t.kind === "column" || t.kind === "margin")).toBe(false)
    expect(catchAt([{ edge: "l", at: x }], hidden, REACH_X)).toBeNull()
  })
})

describe("catchGaps over a frame under the row (Designer Spec rd-demo-book 4: page 7's row over 05)", () => {
  const f = (x: number, w: number) => ({ x: x / SPREAD_MM.w, y: 107.5 / SPREAD_MM.h, w: w / SPREAD_MM.w, h: 84.5 / SPREAD_MM.h })
  const hero = { x: 0, y: 0, w: 0.5, h: 1 }

  it("takes the frame the box lies inside as its ground: the two beside it still hold it at equal gaps", () => {
    const got = catchGaps(f(102, 77), [hero, f(18, 77), f(182, 77)], 6 / 1056 * 2)
    expect(got?.gaps.label).toBe("equal gaps, 5 mm")
    expect((got?.shift ?? 0) * SPREAD_MM.w).toBeCloseTo(-2, 9)
  })

  it("keeps a frame the box only overlaps in the row: the place beside it is not clear", () => {
    expect(catchGaps(f(102, 77), [{ ...hero, w: 0.2 }, f(18, 77), f(182, 77)], 6 / 1056 * 2)).toBeNull()
  })
})
