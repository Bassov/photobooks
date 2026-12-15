import { describe, expect, it } from "vitest"
import type { DesignGrid } from "../types"
import { BACKGROUNDS, clampGrid, GRID_RANGES, type GridKey, gridValue } from "./grid"

const KEYS = Object.keys(GRID_RANGES) as GridKey[]

/** A grid with numbers no sample has, each distinct. */
const GRID: DesignGrid = {
  cols: 3,
  rows: 7,
  gutter: 2.5,
  rowGap: 4.5,
  margins: { top: 11, bottom: 12, inside: 13, outside: 14 },
}

describe("GRID_RANGES", () => {
  it("names the eight numbers of the Grid section with the spec's ranges", () => {
    expect(GRID_RANGES).toEqual({
      cols: { min: 1, max: 12 },
      rows: { min: 1, max: 12 },
      gutter: { min: 0, max: 50 },
      rowGap: { min: 0, max: 50 },
      top: { min: 0, max: 100 },
      bottom: { min: 0, max: 100 },
      inside: { min: 0, max: 100 },
      outside: { min: 0, max: 100 },
    })
  })
})

describe("clampGrid", () => {
  it.each(KEYS)("keeps %s's edges and takes a number past them to the nearest edge", (k) => {
    const { min, max } = GRID_RANGES[k]
    expect(clampGrid(k, min)).toBe(min)
    expect(clampGrid(k, max)).toBe(max)
    expect(clampGrid(k, min - 1)).toBe(min)
    expect(clampGrid(k, max + 1)).toBe(max)
  })

  it("rounds counts whole and millimetres to one decimal", () => {
    expect(clampGrid("cols", 4.4)).toBe(4)
    expect(clampGrid("rows", 4.6)).toBe(5)
    expect(clampGrid("gutter", 4.44)).toBe(4.4)
    expect(clampGrid("outside", 20.06)).toBe(20.1)
  })
})

describe("gridValue", () => {
  it("reads each key of a grid, margins from its margins", () => {
    expect(KEYS.map((k) => gridValue(GRID, k))).toEqual([3, 7, 2.5, 4.5, 11, 12, 13, 14])
  })
})

describe("BACKGROUNDS", () => {
  it("runs from paper white to near black", () => {
    expect(BACKGROUNDS.map((b) => b.name)).toEqual(["White", "Cream", "Light grey", "Grey", "Charcoal", "Black"])
  })
})
