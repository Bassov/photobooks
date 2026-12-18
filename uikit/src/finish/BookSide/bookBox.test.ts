import { describe, expect, it } from "vitest"
import { BOOK_H, BOOK_MAX_W, bookBox, trimOfSize } from "./bookBox"

describe("bookBox (M292)", () => {
  it("keeps the kit's 28 × 21 sample 300 × 225", () => {
    expect(bookBox({ w: 28, h: 21 })).toEqual({ width: 300, height: 225 })
  })

  it("draws an A5 portrait 14.8 × 21 at height 225: 158.57 × 225", () => {
    const box = bookBox({ w: 14.8, h: 21 })
    expect(box.height).toBe(225)
    expect(box.width).toBeCloseTo(158.571, 3)
  })

  it("draws a square 225 × 225", () => {
    expect(bookBox({ w: 21, h: 21 })).toEqual({ width: 225, height: 225 })
  })

  it("holds a book wide past 300 at 300 wide: 300 × (300 × h / w)", () => {
    expect(bookBox({ w: 30, h: 15 })).toEqual({ width: 300, height: 150 })
  })

  it("leaves a book exactly 300 wide at height 225", () => {
    expect(bookBox({ w: 400, h: 300 })).toEqual({ width: 300, height: 225 })
  })

  it("names its bounds", () => {
    expect([BOOK_H, BOOK_MAX_W]).toEqual([225, 300])
  })
})

describe("trimOfSize", () => {
  it("reads the size fact", () => {
    expect(trimOfSize("14.8 × 21 cm")).toEqual({ w: 14.8, h: 21 })
    expect(trimOfSize("28 × 21 cm")).toEqual({ w: 28, h: 21 })
  })

  it("reads nothing else", () => {
    expect(trimOfSize("110 pages")).toBeUndefined()
    expect(trimOfSize("x 28 × 21 cm")).toBeUndefined()
    expect(trimOfSize("28 × 21 cm x")).toBeUndefined()
    expect(trimOfSize("28. × 21 cm")).toBeUndefined()
    expect(trimOfSize("28 × 21.5.1 cm")).toBeUndefined()
  })
})
