import { describe, expect, it } from "vitest"
import { ABOVE_ZERO, RULES, wrongOf } from "./shopRules"
import type { ShopNumbers } from "./shops"

const KEPT: ShopNumbers = {
  smallest: 100,
  largest: 320,
  bleed: 5,
  safe: 8,
  fewest: 24,
  most: 200,
  step: 2,
  spineBase: 6,
  spinePerPage: 0.12,
  wrap: 15,
  hinge: 8,
  warnUnder: 150,
  minimum: 100,
}

describe("wrongOf: Spine per page", () => {
  it("refuses 0, as the product's schema does", () => {
    expect(ABOVE_ZERO).toContain("spinePerPage")
    expect(wrongOf("spinePerPage", 0, KEPT)).toBe(RULES.aboveZero)
  })

  it("refuses an empty field and a number under 0", () => {
    expect(wrongOf("spinePerPage", Number.NaN, KEPT)).toBe(RULES.aboveZero)
    expect(wrongOf("spinePerPage", -0.1, KEPT)).toBe(RULES.aboveZero)
  })

  it("keeps a number above 0", () => {
    expect(wrongOf("spinePerPage", 0.05, KEPT)).toBeNull()
  })
})

describe("wrongOf: the cover's other numbers", () => {
  it.each(["spineBase", "wrap", "hinge", "bleed", "safe"] as const)("%s may be 0 or empty", (key) => {
    expect(wrongOf(key, 0, KEPT)).toBeNull()
    expect(wrongOf(key, Number.NaN, KEPT)).toBeNull()
    expect(wrongOf(key, -1, KEPT)).toBe(RULES.aboveZero)
  })
})

describe("wrongOf: the numbers checked together", () => {
  it("keeps the largest side over the smallest", () => {
    expect(wrongOf("largest", 90, KEPT)).toBe(RULES.sides)
  })

  it("wants an even step and whole steps", () => {
    expect(wrongOf("step", 3, KEPT)).toBe(RULES.even)
    expect(wrongOf("most", 201, KEPT)).toBe(RULES.steps(24, 201, 2, 200, 202))
    expect(wrongOf("most", 20, KEPT)).toBe(RULES.order)
  })

  it("keeps Minimum under Warn under", () => {
    expect(wrongOf("minimum", 151, KEPT)).toBe(RULES.quality)
    expect(wrongOf("warnUnder", 150, KEPT)).toBeNull()
  })
})
