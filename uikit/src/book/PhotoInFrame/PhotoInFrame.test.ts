import { describe, expect, it } from "vitest"
import { type Crop, NO_CROP, straightenScale } from "../SpreadPaper/SpreadPaper"
import { alongFrame, clampCrop, extentOf, panned, sized, wheelZoom } from "./PhotoInFrame"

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

/** SlotPhoto's drawing as the browser composes it, in px of a box `aspect` × 1 about its middle: the `img` box
 *  (turned a quarter: the box turned), its `object-fit` content placed by `object-position`, the img's `rotate` and
 *  flip `scale`, then the crop span's `translate`, `rotate` and `scale`. The content's four corners on the box. */
function cssCorners(crop: Crop, aspect: number, photo: typeof PHOTO, contain: boolean): [number, number][] {
  const t = ((crop.turn % 4) + 4) % 4
  const [ew, eh] = t % 2 === 1 ? [1, aspect] : [aspect, 1]
  const ch = (contain ? Math.min : Math.max)(eh, ew / photo.ratio)
  const cw = ch * photo.ratio
  const f = crop.focus ?? photo.focus
  const [mx, my] = [(ew - cw) * (f.x - 0.5), (eh - ch) * (f.y - 0.5)]
  const s = crop.straighten ?? 0
  const z = (crop.zoom / 100) * (s ? straightenScale(s, aspect) : 1)
  const turnBy = (deg: number, [x, y]: [number, number]): [number, number] => {
    const a = (deg * Math.PI) / 180
    return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
  }
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx = 0, sy = 0]) => {
    const own: [number, number] = [(mx + (sx * cw) / 2) * (crop.flipH ? -1 : 1), (my + (sy * ch) / 2) * (crop.flipV ? -1 : 1)]
    const [x, y] = turnBy(s, turnBy(t * 90, own))
    return [crop.x * aspect + z * x, crop.y + z * y]
  })
}

/** The extent's own four corners (turned `turn` about its middle), in the same px. */
function extentCorners(crop: Crop, aspect: number, photo: typeof PHOTO, contain: boolean): [number, number][] {
  const e = extentOf(crop, aspect, photo, contain)
  const a = (e.turn * Math.PI) / 180
  const [w, h] = [e.w * aspect, e.h]
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx = 0, sy = 0]) => {
    const [x, y] = [(sx * w) / 2, (sy * h) / 2]
    return [e.cx * aspect + x * Math.cos(a) - y * Math.sin(a), e.cy + x * Math.sin(a) + y * Math.cos(a)]
  })
}

/** The same set of corners, whatever the order the turn and the flips put them in. */
function sameCorners(a: [number, number][], b: [number, number][]) {
  const key = (p: [number, number]) => p.map((v) => v.toFixed(6)).join(",")
  expect(a.map(key).sort()).toEqual(b.map(key).sort())
}

describe("extentOf (Designer spec rd-design-3 2.1)", () => {
  const PD10_ASPECT = 299.82 / 159.34
  const PD10_PHOTO = { ratio: 1600 / 1067, focus: { x: 0.458, y: 0.579 } }

  it("gives PD10's whole extent: w 1.4000, h 1.7568, middle (−0.1200, 0.0318)", () => {
    const e = extentOf({ zoom: 140, x: -0.12, y: 0.06, turn: 0 }, PD10_ASPECT, PD10_PHOTO, false)
    expect(e.w).toBeCloseTo(1.4, 4)
    expect(e.h).toBeCloseTo(1.7568, 3)
    expect(e.cx).toBeCloseTo(-0.12, 4)
    expect(e.cy).toBeCloseTo(0.0318, 4)
    expect(e.turn).toBe(0)
  })

  it("a quarter-turned photo with its own focus stands where SlotPhoto's CSS draws it", () => {
    const crop: Crop = { zoom: 150, x: 0.1, y: -0.05, turn: 1, focus: { x: 0.3, y: 0.8 } }
    sameCorners(extentCorners(crop, 1.6, PHOTO, false), cssCorners(crop, 1.6, PHOTO, false))
    const three: Crop = { ...crop, turn: -1, flipH: true }
    sameCorners(extentCorners(three, 0.7, PHOTO, false), cssCorners(three, 0.7, PHOTO, false))
  })

  it("a flipped photo stands where SlotPhoto's CSS draws it; the flip mirrors its focus's offset", () => {
    const crop: Crop = { zoom: 120, x: 0, y: 0, turn: 0, focus: { x: 0.2, y: 0.9 }, flipH: true, flipV: true }
    sameCorners(extentCorners(crop, 0.8, PHOTO, false), cssCorners(crop, 0.8, PHOTO, false))
    const plain = extentOf({ ...crop, flipH: false, flipV: false }, 0.8, PHOTO, false)
    const flipped = extentOf(crop, 0.8, PHOTO, false)
    expect(flipped.cx).toBeCloseTo(-plain.cx, 9)
    expect(flipped.w).toBeCloseTo(plain.w, 9)
    expect(plain.cx).not.toBeCloseTo(0, 3)
  })

  it("a straightened photo turns with its extent about the crop's middle", () => {
    const crop: Crop = { zoom: 130, x: 0.05, y: -0.04, turn: 2, straighten: 8, focus: { x: 0.7, y: 0.4 } }
    sameCorners(extentCorners(crop, 1.88, PHOTO, false), cssCorners(crop, 1.88, PHOTO, false))
    expect(extentOf(crop, 1.88, PHOTO, false).turn).toBe(8)
  })

  it("Fit (contain) at 100 % lies inside the box: the whole photo, its short side on the box's", () => {
    const e = extentOf(NO_CROP, 299.82 / 159.34, PHOTO, true)
    expect(e.h).toBeCloseTo(1, 9)
    expect(e.w).toBeCloseTo(1.5 / (299.82 / 159.34), 9)
    sameCorners(extentCorners(NO_CROP, 1.88, PHOTO, true), cssCorners(NO_CROP, 1.88, PHOTO, true))
  })
})

describe("sized (Designer spec rd-design-3 2.2)", () => {
  const BOX = { w: 299.82, h: 159.34 }
  const PD10_PHOTO = { ratio: 1600 / 1067, focus: { x: 0.458, y: 0.579 } }
  const PD10: Crop = { zoom: 140, x: -0.12, y: 0.06, turn: 0 }
  /** The extent's corners and middle in screen px from the photo box's middle (straighten 0). */
  const pointsOf = (c: Crop, photo = PD10_PHOTO, contain = false) => {
    const e = extentOf(c, BOX.w / BOX.h, photo, contain)
    const [x, y, w, h] = [e.cx * BOX.w, e.cy * BOX.h, e.w * BOX.w, e.h * BOX.h]
    return { nw: { x: x - w / 2, y: y - h / 2 }, se: { x: x + w / 2, y: y + h / 2 }, mid: { x, y }, w }
  }
  const near = (a: { x: number; y: number }, b: { x: number; y: number }, px: number) => {
    expect(Math.abs(a.x - b.x)).toBeLessThanOrEqual(px)
    expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(px)
  }

  it("se by (+100, +66.69) on PD10 zooms to 173.35, the nw corner stays, the se corner follows the pointer", () => {
    const c = sized(PD10, "se", 100, 66.69, BOX, 0, PD10_PHOTO, false, false)
    expect(c.zoom).toBeCloseTo(173.35, 1)
    // PD11's crop (Spec 4)
    expect(c.x).toBeCloseTo(0.0468, 3)
    expect(c.y).toBeCloseTo(0.276, 3)
    near(pointsOf(c).nw, pointsOf(PD10).nw, 0.25)
    near(pointsOf(c).se, { x: pointsOf(PD10).se.x + 100, y: pointsOf(PD10).se.y + 66.69 }, 0.5)
  })

  it("se by (−200, −133.4) stops where the extent's right edge meets the frame's: about 132 %", () => {
    const c = sized(PD10, "se", -200, -133.4, BOX, 0, PD10_PHOTO, false, false)
    expect(Math.abs(c.zoom - 132)).toBeLessThanOrEqual(0.2)
    near(pointsOf(c).nw, pointsOf(PD10).nw, 0.25)
    expect(pointsOf(c).se.x).toBeCloseTo(BOX.w / 2, 0)
    expect(clampCrop(c)).toEqual(c)
  })

  it("Alt keeps the middle and sizes from it: the same drag doubles the change", () => {
    const c = sized(PD10, "se", 50, 33.345, BOX, 0, PD10_PHOTO, false, true)
    near(pointsOf(c).mid, pointsOf(PD10).mid, 0.25)
    expect(c.zoom).toBeCloseTo(173.35, 1)
    const nw = sized(PD10, "nw", -50, -33.345, BOX, 0, PD10_PHOTO, false, true)
    expect(nw.zoom).toBeCloseTo(c.zoom, 6)
  })

  it("the zoom is kept to 0.01 % and within 100–400", () => {
    const c = sized(PD10, "se", 3.333, 1, BOX, 0, PD10_PHOTO, false, false)
    expect(Math.round(c.zoom * 100) / 100).toBeCloseTo(c.zoom, 9)
    expect(sized(PD10, "se", 5000, 5000, BOX, 0, PD10_PHOTO, false, true).zoom).toBeLessThanOrEqual(400)
  })

  it("a drag in a turned frame is read along the frame: the nw corner of a turned frame still stays", () => {
    const a = (30 * Math.PI) / 180
    const [dx, dy] = [100 * Math.cos(a) - 66.69 * Math.sin(a), 100 * Math.sin(a) + 66.69 * Math.cos(a)]
    const c = sized(PD10, "se", dx, dy, BOX, 30, PD10_PHOTO, false, false)
    expect(c.zoom).toBeCloseTo(173.35, 1)
    near(pointsOf(c).nw, pointsOf(PD10).nw, 0.25)
  })

  it("contain at 100 % grows with its room, and never goes under 100", () => {
    const fit = { ...NO_CROP }
    const grown = sized(fit, "ne", 40, -20, BOX, 0, PD10_PHOTO, true, false)
    expect(grown.zoom).toBeGreaterThan(100)
    const shrunk = sized(fit, "se", -60, -40, BOX, 0, PD10_PHOTO, true, false)
    expect(shrunk.zoom).toBe(100)
    expect(shrunk).toEqual(fit)
  })
})
