import { describe, expect, it } from "vitest"
import { type Crop, NO_CROP } from "../../book/SpreadPaper/SpreadPaper"
import { cropReset, flipped, rotated } from "./crop"

const ADJUST = { Brightness: 50, Contrast: 0, Saturation: -20 }

describe("rotated (Designer spec demo-behaviour 3.3)", () => {
  it("turns a quarter right or left, wrapping 0–3", () => {
    expect(rotated(NO_CROP, 1).turn).toBe(1)
    expect(rotated(NO_CROP, 3).turn).toBe(3)
    expect(rotated({ ...NO_CROP, turn: 3 }, 1).turn).toBe(0)
    expect(rotated({ ...NO_CROP, turn: -1 }, 3).turn).toBe(2)
  })

  it("keeps the crop inside the frame (clampCrop) and its other fields", () => {
    const c: Crop = { zoom: 120, x: 0.4, y: -0.4, turn: 0, straighten: 5, flipH: true, adjust: ADJUST }
    const r = rotated(c, 1)
    expect(r).toEqual({ ...c, turn: 1, x: r.x, y: r.y })
    expect(r.x).toBeCloseTo(0.1, 9)
    expect(r.y).toBeCloseTo(-0.1, 9)
  })
})

describe("flipped (Designer spec demo-behaviour 3.3)", () => {
  it("level: horizontal toggles flipH and mirrors x and the straighten", () => {
    const c: Crop = { zoom: 150, x: 0.2, y: 0.1, turn: 0, straighten: 10 }
    expect(flipped(c, "h")).toEqual({ ...c, flipH: true, x: -0.2, straighten: -10 })
    expect(flipped(flipped(c, "h"), "h")).toEqual({ ...c, flipH: false })
  })

  it("level: vertical toggles flipV and mirrors y", () => {
    expect(flipped({ ...NO_CROP, y: 0.1 }, "v")).toEqual({ ...NO_CROP, flipV: true, y: -0.1 })
  })

  it("an odd turn swaps the photo's own axes: horizontal toggles flipV, vertical flipH", () => {
    const c: Crop = { ...NO_CROP, turn: 1, x: 0.1, y: 0.2 }
    expect(flipped(c, "h")).toEqual({ ...c, flipV: true, x: -0.1 })
    expect(flipped(c, "v")).toEqual({ ...c, flipH: true, y: -0.2 })
    expect(flipped({ ...c, turn: 2 }, "h")).toEqual({ ...c, turn: 2, flipH: true, x: -0.1 })
    expect(flipped({ ...c, turn: 3 }, "v")).toEqual({ ...c, turn: 3, flipH: true, y: -0.2 })
  })
})

describe("cropReset (Designer spec demo-behaviour 3.3)", () => {
  it("zoom 100, not moved, level, own focus; turn, flips and Adjust stay", () => {
    const c: Crop = {
      zoom: 250,
      x: 0.3,
      y: -0.2,
      turn: 1,
      focus: { x: 0.1, y: 0.9 },
      straighten: -12,
      flipH: true,
      flipV: true,
      adjust: ADJUST,
    }
    expect(cropReset(c)).toEqual({ zoom: 100, x: 0, y: 0, turn: 1, straighten: 0, flipH: true, flipV: true, adjust: ADJUST })
  })
})
