import { describe, expect, it } from "vitest"
import { DEFAULT_SPREAD_MM, type DesignFrame, type SpreadMm } from "../types"
import { frameMm, rangeOf, withMm } from "./values"

/* KD4 (rd-prod-w3 §3): the Frame section's millimetres come from the spread's size given (`spreadMm`), the kit's
   560 × 210 when left out. Dyadic fractions, so every number is exact. */

const SPREAD: SpreadMm = { w: 400, h: 300 }

const frame = (x: number): DesignFrame => ({ id: "f", kind: "photo", x, y: 0.125, w: 0.5, h: 0.25 })

describe("frameMm with a spread's size", () => {
  it("measures a frame on the left page in that spread's millimetres", () => {
    expect(frameMm(frame(0.25), SPREAD)).toEqual({ x: 100, y: 37.5, w: 200, h: 75 })
  })

  it("measures X on the right page from that spread's spine", () => {
    expect(frameMm(frame(0.75), SPREAD)).toEqual({ x: 100, y: 37.5, w: 200, h: 75 })
  })

  it("reads the kit's 560 × 210 spread when left out", () => {
    expect(frameMm(frame(0.25))).toEqual(frameMm(frame(0.25), DEFAULT_SPREAD_MM))
    expect(frameMm(frame(0.25))).toEqual({ x: 140, y: 26.3, w: 280, h: 52.5 })
  })
})

describe("rangeOf with a spread's size", () => {
  it("runs W and H up to that spread's size", () => {
    expect(rangeOf(frame(0.25), "w", SPREAD)).toEqual({ min: 5, max: 400 })
    expect(rangeOf(frame(0.25), "h", SPREAD)).toEqual({ min: 5, max: 300 })
  })

  it("keeps 5 mm of the frame on that spread for X and Y", () => {
    expect(rangeOf(frame(0.75), "x", SPREAD)).toEqual({ min: -395, max: 195 })
    expect(rangeOf(frame(0.25), "y", SPREAD)).toEqual({ min: -70, max: 295 })
  })
})

describe("withMm with a spread's size", () => {
  it("places a typed X on the right page in that spread's fractions", () => {
    expect(withMm(frame(0.75), "x", 50, SPREAD).x).toBe(0.625)
  })

  it("sizes W and H in that spread's fractions, clamped to its size", () => {
    expect(withMm(frame(0.25), "w", 100, SPREAD).w).toBe(0.25)
    expect(withMm(frame(0.25), "h", 600, SPREAD).h).toBe(1)
  })
})
