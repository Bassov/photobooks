import { describe, expect, it } from "vitest"
import { AVOID_GAP, BAR_INSET, levelBox, placePhotoBar, TABLE_CLEAR, type Box } from "./placePhotoBar"

const PAPER: Box = { x: 40, y: 60, width: 1000, height: 375 }
/** 200 × 150 at 140, 135 on `PAPER`; its middle at 240, 210. */
const FRAME = { x: 0.1, y: 0.2, w: 0.2, h: 0.4 }
const TABLE: Box = { x: 0, y: 0, width: 1200, height: 800 }
const BAR = { width: 366, height: 36 }

describe("levelBox", () => {
  it("is the frame's box on the paper when level", () => {
    expect(levelBox(FRAME, PAPER, 0)).toEqual({ x: 140, y: 135, width: 200, height: 150 })
  })

  it.each([4, -4, 45, -45, 180, -180, 136, -136, 315, 540])("keeps the frame's sides at %s°", (angle) => {
    expect(levelBox(FRAME, PAPER, angle)).toEqual({ x: 140, y: 135, width: 200, height: 150 })
  })

  it.each([46, -46, 60, 90, -90, 135, -135, 270, -300])("swaps the sides about the same middle at %s°", (angle) => {
    expect(levelBox(FRAME, PAPER, angle)).toEqual({ x: 165, y: 110, width: 150, height: 200 })
  })
})

describe("placePhotoBar", () => {
  const photo: Box = { x: 140, y: 135, width: 200, height: 150 }

  it("centres the bar on the photo, its lower edge 10 px inside the photo's", () => {
    const p = placePhotoBar(photo, TABLE, BAR, null)
    expect(p).toEqual({ x: 240 - 366 / 2, y: 285 - BAR_INSET - 36, place: "lower" })
  })

  it("measures from the table's corner", () => {
    const table: Box = { ...TABLE, x: 20, y: 30 }
    expect(placePhotoBar(photo, table, BAR, null)).toEqual({ x: 240 - 183 - 20, y: 285 - 46 - 30, place: "lower" })
  })

  it("keeps the bar 8 px clear of the table's sides", () => {
    expect(placePhotoBar({ ...photo, x: 0 }, TABLE, BAR, null).x).toBe(TABLE_CLEAR)
    expect(placePhotoBar({ ...photo, x: 1100 }, TABLE, BAR, null).x).toBe(1200 - TABLE_CLEAR - 366)
  })

  it("moves inside the upper edge when the photo's lower edge is outside the table", () => {
    const p = placePhotoBar({ ...photo, y: 700 }, TABLE, BAR, null)
    expect(p).toEqual({ x: 57, y: 700 + BAR_INSET, place: "upper" })
  })

  it("moves inside the upper edge when the bar under the spread is closer than 12 px", () => {
    const near: Box = { x: 100, y: 285 + AVOID_GAP - 1, width: 400, height: 40 }
    expect(placePhotoBar(photo, TABLE, BAR, near).place).toBe("upper")
    expect(placePhotoBar(photo, TABLE, BAR, { ...near, y: 285 + AVOID_GAP }).place).toBe("lower")
    expect(placePhotoBar(photo, TABLE, BAR, { ...near, x: 340 }).place).toBe("lower")
  })

  it("places a turned frame's bar by its level box: at 4° as the frame, past 45° by the swapped box", () => {
    expect(placePhotoBar(levelBox(FRAME, PAPER, 4), TABLE, BAR, null)).toEqual({ x: 57, y: 239, place: "lower" })
    expect(placePhotoBar(levelBox(FRAME, PAPER, 60), TABLE, BAR, null)).toEqual({ x: 57, y: 264, place: "lower" })
  })
})
