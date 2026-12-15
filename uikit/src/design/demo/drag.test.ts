import { describe, expect, it } from "vitest"
import { KEEP_MM } from "../Inspector/limits"
import { keepOnSpread, MIN_SIZE, sizeBox } from "./drag"
import { SPREAD_MM } from "./spreads"

// A 512 × 256 mm spread: 5 mm and every box below are whole fractions (rd-prod-w3 KD6, plan §7 decision 6).
const MM = { w: 512, h: 256 } as const
const BOX = { x: 0.25, y: 0.25, w: 0.25, h: 0.25 }
const KX = KEEP_MM / MM.w
const KY = KEEP_MM / MM.h

describe("keepOnSpread: a frame reaches the bleed and past it, 5 mm stays on the spread", () => {
  it("keeps 5 mm, the product's KEEP_MM", () => {
    expect(KEEP_MM).toBe(5)
  })

  it("lets a move inside the spread through unchanged", () => {
    expect(keepOnSpread(BOX, 0.125, -0.125, MM)).toEqual([0.125, -0.125])
  })

  it("lets a frame past the page's edge into the bleed", () => {
    const [dx, dy] = keepOnSpread(BOX, -0.375, -0.375, MM)
    expect(BOX.x + dx).toBe(-0.125)
    expect(BOX.y + dy).toBe(-0.125)
  })

  it("stops a frame dragged far off the left and top with 5 mm on the spread", () => {
    const [dx, dy] = keepOnSpread(BOX, -10, -10, MM)
    expect((BOX.x + dx + BOX.w) * MM.w).toBeCloseTo(KEEP_MM, 12)
    expect((BOX.y + dy + BOX.h) * MM.h).toBeCloseTo(KEEP_MM, 12)
  })

  it("stops a frame dragged far off the right and bottom with 5 mm on the spread", () => {
    const [dx, dy] = keepOnSpread(BOX, 10, 10, MM)
    expect((1 - (BOX.x + dx)) * MM.w).toBeCloseTo(KEEP_MM, 12)
    expect((1 - (BOX.y + dy)) * MM.h).toBeCloseTo(KEEP_MM, 12)
  })

  it("stops exactly at the 5 mm line and not a hair past it", () => {
    const edge = KX - BOX.x - BOX.w
    expect(keepOnSpread(BOX, edge, 0, MM)[0]).toBe(edge)
    expect(keepOnSpread(BOX, edge - 2 ** -20, 0, MM)[0]).toBe(edge)
    const down = 1 - KY - BOX.y
    expect(keepOnSpread(BOX, 0, down + 2 ** -20, MM)[1]).toBe(down)
  })

  it("measures the 5 mm on the sample's spread by default", () => {
    const [dx] = keepOnSpread(BOX, -10, 0)
    expect((BOX.x + dx + BOX.w) * SPREAD_MM.w).toBeCloseTo(KEEP_MM, 9)
  })
})

describe("sizeBox beside the bleed", () => {
  const OUT = { x: -0.125, y: -0.125, w: 0.25, h: 0.25 }

  it("keeps a frame standing in the bleed where it is when its outer handle is pressed", () => {
    expect(sizeBox(OUT, "nw", 0, 0, false)).toEqual(OUT)
  })

  it("sizes a frame in the bleed from its outer edge without pulling it onto the page", () => {
    expect(sizeBox(OUT, "w", 0.0625, 0, false)).toEqual({ x: -0.0625, y: -0.125, w: 0.1875, h: 0.25 })
  })

  it("still stops a frame on the page at the page's edge, and at 5 mm small", () => {
    expect(sizeBox(BOX, "e", 1, 0, false).w).toBe(0.75)
    expect(sizeBox(BOX, "n", 0, -1, false).y).toBe(0)
    expect(sizeBox(BOX, "e", -1, 0, false).w).toBeCloseTo(MIN_SIZE.w, 12)
  })
})
