import { describe, expect, it } from "vitest"
import { fitSpineType, SPINE_MIN, spineType } from "./layout"

describe("spineType (switch-accept C1)", () => {
  it("is capped by the front's 3.5 % on the place Cover's spine 69.3 × 485, front 646.7", () => {
    expect(spineType(69.3, 646.7, 485)).toBe(22.6)
  })

  it("is capped by 3.3 % of the cover's height when that is the larger cap", () => {
    // 0.55 × 60 = 33; caps 0.035 × 300 = 10.5 and 0.033 × 800 = 26.4
    expect(spineType(60, 300, 800)).toBe(26.4)
  })

  it("is 55 % of the spine's width when that is under the caps", () => {
    // 0.55 × 30 = 16.5; caps 0.035 × 646.7 = 22.6
    expect(spineType(30, 646.7, 485)).toBe(16.5)
  })

  it("is never under 11 px on a thin spine", () => {
    expect(spineType(10, 646.7, 485)).toBe(SPINE_MIN)
  })
})

describe("fitSpineType", () => {
  // a run that grows with the size, as a line of type does: `perPx` px of run per px of type
  const linear = (perPx: number) => (size: number) => perPx * size

  it("keeps the start size when the run fits the room", () => {
    expect(fitSpineType(22.6, 436.5, linear(15.3))).toBe(22.6)
  })

  it("steps down by 0.1 px to the largest size whose run fits", () => {
    const size = fitSpineType(22.6, 436.5, linear(29.2))
    expect(size).toBe(14.9)
    expect(29.2 * size).toBeLessThanOrEqual(436.5)
    expect(29.2 * (size + 0.1)).toBeGreaterThan(436.5)
  })

  it("finds the same size when the first estimate is short of it", () => {
    // a run that is not proportional: a fixed part makes the room's share land low
    const run = (size: number) => 40 + 26 * size
    const size = fitSpineType(22.6, 436.5, run)
    expect(size).toBe(15.2)
    expect(run(size)).toBeLessThanOrEqual(436.5)
    expect(run(size + 0.1)).toBeGreaterThan(436.5)
  })

  it("stops at 11 px when even that is too long: the text is cut", () => {
    expect(fitSpineType(22.6, 436.5, linear(60))).toBe(SPINE_MIN)
  })

  it("keeps a start already at the floor", () => {
    expect(fitSpineType(SPINE_MIN, 100, linear(60))).toBe(SPINE_MIN)
  })
})
