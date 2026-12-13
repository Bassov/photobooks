import { describe, expect, it } from "vitest"
import { frameMm } from "../../design/demo/inspector"
import { SPREAD_MM } from "../../design/demo/spreads"
import { fitted, ITEM_PAD, MIN_MM, movedBy, sizedBy, withMm } from "./ownBox"

// A master's text made the spread's own is moved and sized (rd-masters M247).

// dyadic fractions: sums are exact
const F = { x: 0.125, y: 0.25, w: 0.25, h: 0.125 }
const MW = MIN_MM / SPREAD_MM.w
const MH = MIN_MM / SPREAD_MM.h

describe("movedBy", () => {
  it("moves the box and keeps its size", () => {
    expect(movedBy(F, 0.125, -0.0625)).toEqual({ x: 0.25, y: 0.1875, w: 0.25, h: 0.125 })
  })
})

describe("sizedBy", () => {
  it("a corner moves its two edges, the others stay", () => {
    expect(sizedBy(F, "se", 0.125, 0.0625)).toEqual({ x: 0.125, y: 0.25, w: 0.375, h: 0.1875 })
    expect(sizedBy(F, "nw", 0.125, 0.0625)).toEqual({ x: 0.25, y: 0.3125, w: 0.125, h: 0.0625 })
  })

  it("a side moves one edge only", () => {
    expect(sizedBy(F, "e", 0.125, 0.5)).toEqual({ ...F, w: 0.375 })
    expect(sizedBy(F, "w", -0.0625, 0.5)).toEqual({ ...F, x: 0.0625, w: 0.3125 })
    expect(sizedBy(F, "n", 0.5, -0.0625)).toEqual({ ...F, y: 0.1875, h: 0.1875 })
    expect(sizedBy(F, "s", 0.5, -0.0625)).toEqual({ ...F, h: 0.0625 })
  })

  it("no side goes under 5 mm: the moving edge stops there", () => {
    expect(sizedBy(F, "e", -1, 0)).toEqual({ ...F, w: MW })
    expect(sizedBy(F, "s", 0, -1)).toEqual({ ...F, h: MH })
    const nw = sizedBy(F, "nw", 1, 1)
    expect(nw.x + nw.w).toBeCloseTo(F.x + F.w, 12)
    expect(nw.y + nw.h).toBeCloseTo(F.y + F.h, 12)
    expect(nw.w).toBeCloseTo(MW, 12)
    expect(nw.h).toBeCloseTo(MH, 12)
  })
})

describe("withMm", () => {
  const text = { id: "t", kind: "text" as const }

  it("is frameMm's inverse on each page", () => {
    for (const f of [F, { x: 0.625, y: 0.5, w: 0.25, h: 0.125 }]) {
      const mm = frameMm({ ...text, ...f })
      for (const key of ["x", "y", "w", "h"] as const) {
        const back = withMm(f, key, mm[key])
        expect(back[key]).toBeCloseTo(f[key], 3)
      }
    }
  })

  it("X on the right page counts from its own left edge", () => {
    expect(withMm({ ...F, x: 0.6 }, "x", 28).x).toBeCloseTo((28 + 280) / 560, 12)
    expect(withMm(F, "x", 28).x).toBeCloseTo(28 / 560, 12)
  })

  it("W and H keep 5 mm", () => {
    expect(withMm(F, "w", 1).w).toBeCloseTo(MW, 12)
    expect(withMm(F, "h", 0).h).toBeCloseTo(MH, 12)
    expect(withMm(F, "y", 21).y).toBeCloseTo(0.1, 12)
  })
})

// A master's item made the spread's own grows to hold the words typed into it (rd-masters M249).
describe("fitted", () => {
  it("widens a box set from its left edge to the right", () => {
    expect(fitted(F, 0.375, false)).toEqual({ x: 0.125, y: 0.25, w: 0.375, h: 0.125 })
  })

  it("widens a box set from its right edge to the left, the right edge kept", () => {
    expect(fitted(F, 0.375, true)).toEqual({ x: 0, y: 0.25, w: 0.375, h: 0.125 })
  })

  it("keeps a box that holds its words, narrower words leave its width", () => {
    expect(fitted(F, 0.125, true)).toBe(F)
    expect(fitted(F, 0.25, false)).toBe(F)
  })

  it("does not grow by less than half a millimetre (the type's rounding)", () => {
    const under = F.w + 0.49 / SPREAD_MM.w
    const over = F.w + 0.51 / SPREAD_MM.w
    expect(fitted(F, under, false)).toBe(F)
    expect(fitted(F, over, false).w).toBe(over)
  })

  it("the padding is 0.3 % of the spread's width each side", () => {
    expect(ITEM_PAD).toBe(0.006)
  })
})
