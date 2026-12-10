import { describe, expect, it } from "vitest"
import { catchAt, movedEdges, movedEdgesY, snapTargets, snapTargetsY } from "./snap"
import { type DesignFrame, type DesignSpread, GRID_A, gridOf, SPREAD_MM, spreadAt } from "./spreads"
import type { DesignView } from "./state"

// A spread with master A's grid (margins 18 mm, 4 rows of 5 mm gaps) and no guides: only the grid and the frames.
const SPREAD: DesignSpread = { ...spreadAt(0), grid: GRID_A, guides: [] }
const G = gridOf(GRID_A)
const VIEWS: ReadonlySet<DesignView> = new Set<DesignView>(["grid", "guides", "snap"])
/** 6 px at Fit (396 px tall, 1056 px wide): the reach `useDrag` passes. */
const REACH_Y = 6 / 396
const REACH_X = 6 / 1056
const MM_Y = 1 / SPREAD_MM.h
const MM_X = 1 / SPREAD_MM.w

// Down the spread the grid's lines stand at 18, 57.75, 62.75, 102.5, 107.5, 147.25, 152.25 and 192 mm; the other
// frame's at 130 and 170 mm. The moved frame (30 mm tall, 20 mm wide at 25 mm) stands sideways away from every
// column, margin, frame edge and page middle; the reach is 3.18 mm either way.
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
    expect(landsY(MOVED.y).label).toBeUndefined()
    expect(snapTargetsY(SPREAD, FRAMES, ["m"], new Set<DesignView>(["grid"]))).toEqual([])
    expect(snapTargetsY(SPREAD, FRAMES, ["m"], VIEWS).some((t) => t.at === MOVED.y)).toBe(false)
  })

  it("keeps rows and margins down to Grid on, frames' edges without it", () => {
    const kinds = new Set(snapTargetsY(SPREAD, FRAMES, ["m"], new Set<DesignView>(["snap"])).map((t) => t.kind))
    expect([...kinds]).toEqual(["frame edge"])
  })

  it("leaves the sideways catch as it was: a move down catches nothing across", () => {
    const targets = snapTargets(SPREAD, FRAMES, ["m"], VIEWS)
    expect(catchAt(movedEdges({ ...MOVED, y: G.box(0).y }), targets, REACH_X)).toBeNull()
    expect(targets.some((t) => t.kind === "row")).toBe(false)
  })
})
