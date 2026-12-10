import { describe, expect, it } from "vitest"
import { type Crop, NO_CROP, straightenScale } from "../SpreadPaper/SpreadPaper"
import { alongFrame, clampCrop, panned, wheelZoom } from "./PhotoInFrame"

const PHOTO = { ratio: 1.5, focus: { x: 0.5, y: 0.5 } }
const SQUARE = { w: 300, h: 300 }

describe("clampCrop keeps the crop's other fields (Designer spec demo-behaviour 3.1)", () => {
  it("keeps straighten, focus, flips and adjust while clamping zoom, x and y", () => {
    const adjust = { Brightness: 10, Contrast: -5, Saturation: 0 }
    const c: Crop = { zoom: 500, x: 9, y: -9, turn: 1, straighten: 10, focus: { x: 0.2, y: 0.7 }, flipH: true, flipV: true, adjust }
    expect(clampCrop(c)).toEqual({ ...c, zoom: 400, x: 1.5, y: -1.5 })
    expect(clampCrop({ ...NO_CROP, zoom: 50, x: 0.1 })).toEqual(NO_CROP)
  })
})

describe("straightenScale (spec demo-behaviour 3.1)", () => {
  it("is 1 level and 1.2453 for a 1.5 frame at 10°, either way and for the frame's inverse", () => {
    expect(straightenScale(0, 1.5)).toBe(1)
    expect(straightenScale(10, 1.5)).toBeCloseTo(1.2453, 4)
    expect(straightenScale(-10, 1 / 1.5)).toBeCloseTo(1.2453, 4)
  })
})

describe("wheelZoom (spec demo-behaviour 3.2)", () => {
  it("zooms 10 % per 100 px, whole per cent, 100–400", () => {
    expect(wheelZoom(200, -100)).toBe(220)
    expect(wheelZoom(200, 100)).toBe(182)
    expect(wheelZoom(100, 100)).toBe(100)
    expect(wheelZoom(390, -100)).toBe(400)
  })
})

describe("panned (spec demo-behaviour 3.2, 4 B1)", () => {
  it("at 100 % moves the focus over the cover slack: +30 px → focus.x 0.3, +200 px → 0", () => {
    expect(panned(NO_CROP, 30, 0, SQUARE, 0, PHOTO)).toEqual({ ...NO_CROP, focus: { x: 0.3, y: 0.5 } })
    expect(panned(NO_CROP, 200, 0, SQUARE, 0, PHOTO).focus).toEqual({ x: 0, y: 0.5 })
    expect(panned(NO_CROP, -200, 0, SQUARE, 0, PHOTO).focus).toEqual({ x: 1, y: 0.5 })
  })

  it("leaves an axis with no slack as it is: 30 px down a wide photo moves nothing", () => {
    expect(panned(NO_CROP, 0, 30, SQUARE, 0, PHOTO)).toEqual({ ...NO_CROP, focus: { x: 0.5, y: 0.5 } })
  })

  it("moves a tall photo's focus down its own y; a photo the frame's shape moves nothing", () => {
    expect(panned(NO_CROP, 0, 30, SQUARE, 0, { ratio: 1 / 1.5, focus: { x: 0.5, y: 0.5 } }).focus?.y).toBeCloseTo(0.3, 9)
    expect(panned(NO_CROP, 30, 30, SQUARE, 0, { ratio: 1, focus: { x: 0.5, y: 0.5 } }).focus).toEqual({ x: 0.5, y: 0.5 })
  })

  it("at 200 % first uses the zoom's room: +180 px → x 0.5, focus.x 0.4", () => {
    const c = panned({ ...NO_CROP, zoom: 200 }, 180, 0, SQUARE, 0, PHOTO)
    expect(c.x).toBe(0.5)
    expect(c.focus?.x).toBeCloseTo(0.4, 9)
    expect(panned({ ...NO_CROP, zoom: 200 }, 60, 0, SQUARE, 0, PHOTO)).toEqual({ ...NO_CROP, zoom: 200, x: 0.2 })
  })

  it("reads a quarter turn in the photo's own axes: turn 1, box 300 × 200, 50 px down → focus.x 0.3", () => {
    const c = panned({ ...NO_CROP, turn: 1 }, 0, 50, { w: 300, h: 200 }, 0, PHOTO)
    expect(c.focus?.x).toBeCloseTo(0.3, 9)
    expect(c.focus?.y).toBe(0.5)
  })

  it("turns 2 and 3 and the flips mirror the move", () => {
    const left = (c: Partial<Crop>, dx: number, dy: number, box = SQUARE) =>
      panned({ ...NO_CROP, ...c }, dx, dy, box, 0, PHOTO).focus?.x
    expect(left({ turn: 2 }, 30, 0)).toBeCloseTo(0.7, 9)
    expect(left({ turn: 3 }, 0, 50, { w: 300, h: 200 })).toBeCloseTo(0.7, 9)
    expect(left({ flipH: true }, 30, 0)).toBeCloseTo(0.7, 9)
    expect(
      panned({ ...NO_CROP, flipV: true }, 0, 30, SQUARE, 0, { ratio: 1 / 1.5, focus: { x: 0.5, y: 0.5 } }).focus?.y,
    ).toBeCloseTo(0.7, 9)
  })

  it("starts from the crop's own focus, reads the frame's angle, and a straightened photo's scale", () => {
    expect(panned({ ...NO_CROP, focus: { x: 0.6, y: 0.5 } }, 30, 0, SQUARE, 0, PHOTO).focus?.x).toBeCloseTo(0.4, 9)
    // a frame turned 90°: the pointer 30 px down is the frame's +x
    expect(panned(NO_CROP, 0, 30, SQUARE, 90, PHOTO).focus?.x).toBeCloseTo(0.3, 9)
    const k = straightenScale(10, 1)
    const s = (10 * Math.PI) / 180
    const c = panned({ ...NO_CROP, straighten: 10 }, 30, 0, SQUARE, 0, PHOTO)
    expect(c.focus?.x).toBeCloseTo(0.5 - (30 * Math.cos(s)) / (0.5 * 300 * k), 9)
  })

  it("with no photo under the press keeps today's room-only move", () => {
    expect(panned(NO_CROP, 30, 0, SQUARE, 0, null)).toEqual(NO_CROP)
    expect(panned({ ...NO_CROP, zoom: 200 }, 180, 0, SQUARE, 0, null)).toEqual({ ...NO_CROP, zoom: 200, x: 0.5 })
  })
})

const close = (v: { dx: number; dy: number }, dx: number, dy: number) => {
  expect(v.dx).toBeCloseTo(dx, 9)
  expect(v.dy).toBeCloseTo(dy, 9)
}

describe("alongFrame (Designer spec rd-demo-1 4.3)", () => {
  it("leaves a level frame's move as it is", () => {
    close(alongFrame(40, -12, 0), 40, -12)
  })

  it("moves the photo along a frame turned 90°: 40 px to the right is 40 px up the frame's own y", () => {
    close(alongFrame(40, 0, 90), 0, -40)
    close(alongFrame(0, 40, 90), 40, 0)
  })

  it("turns the move back by the frame's angle", () => {
    const a = (60 * Math.PI) / 180
    close(alongFrame(40, 0, 60), 40 * Math.cos(a), -40 * Math.sin(a))
    close(alongFrame(40, 0, -90), 0, 40)
    close(alongFrame(40, 10, 180), -40, -10)
  })
})
