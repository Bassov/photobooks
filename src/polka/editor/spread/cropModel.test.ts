import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { assertProperty } from '../../../testFixtures/assertProperty.test-helpers'
import { panCrop } from '../../../editor/cropMath'
import { imageCropBox } from '../../../render/frameBox'
import { turnedPhotoStyle } from '../../../render/photoLayout'
import {
  alongFrame,
  dragged,
  extentOf,
  extentPlace,
  sameCrop,
  sized,
  wheelZoom,
  zoomed,
  type CropFrame,
  type EngineCrop,
} from './cropModel'

const RECT = { x: 0, y: 0, width: 200, height: 100 }
const MIDDLE = { x: 0.5, y: 0.5 }

// crops built and read by these: the polka tree's T3 reads a dotted or keyed zoom as the interface's size
function cropAt(scale: number, x = 0.5, y = 0.5): EngineCrop {
  const zoom = scale
  return { zoom, center: { x, y } }
}
function zoomOf(crop: EngineCrop): number {
  const { zoom } = crop
  return zoom
}

/** A photo twice as wide as high in a frame of 2 × 1 (no slack) or 1 × 1 (slack across). */
function frame(over: Partial<CropFrame> = {}): CropFrame {
  return {
    rect: { x: 0, y: 0, width: 100, height: 100 },
    crop: cropAt(1),
    aspect: 2,
    fit: undefined,
    ...over,
  }
}

const pctOf = (s: string) => Number.parseFloat(s) / 100

describe('extentOf', () => {
  it('is the frame itself with no crop window', () => {
    expect(extentOf({ rectMm: RECT })).toEqual({
      cx: 0,
      cy: 0,
      w: 1,
      h: 1,
      turn: 0,
    })
  })

  it('stands where imageCropBox lays the uncut photo out (unturned)', () => {
    return assertProperty(
      fc.property(
        fc.double({ min: 0.05, max: 1, noNaN: true }),
        fc.double({ min: 0.05, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (width, height, fx, fy) => {
          const win = {
            x: fx * (1 - width),
            y: fy * (1 - height),
            width,
            height,
          }
          const e = extentOf({ rectMm: RECT, sourceCropRect: win })
          const box = imageCropBox(win)
          const place = extentPlace(e)
          for (const k of ['left', 'top', 'width', 'height'] as const)
            expect(pctOf(place[k])).toBeCloseTo(pctOf(box[k]), 3)
        },
      ),
    )
  })

  it("follows turnedPhotoStyle's box for a quarter turn, the shown size across", () => {
    const win = { x: 0, y: 0, width: 0.5, height: 1 }
    const e = extentOf({
      rectMm: RECT,
      sourceCropRect: win,
      photoQuarterTurns: 1,
    })
    const style = turnedPhotoStyle(
      { width: RECT.width, height: RECT.height },
      win,
      1,
      0,
    )
    // source width along the frame's height, so the shown box is its height × width
    expect(e.w).toBeCloseTo(style.height / RECT.width, 9)
    expect(e.h).toBeCloseTo(style.width / RECT.height, 9)
    // the window's middle (a quarter of the photo) moved to the frame's: rotated a quarter, down
    expect(e.cx).toBeCloseTo(0, 9)
    expect(e.cy).toBeCloseTo(0.25 * (style.width / RECT.height), 9)
    expect(e.turn).toBe(0)
  })

  it('keeps the straighten turn and turns its shift with it', () => {
    const e = extentOf({
      rectMm: RECT,
      sourceCropRect: { x: 0, y: 0, width: 0.5, height: 1 },
      straightenDeg: 90,
    })
    expect(e.turn).toBe(90)
    expect(e.cx).toBeCloseTo(0, 9)
    expect(e.cy).toBeCloseTo(1, 9)
    expect(e.w).toBe(2)
    expect(e.h).toBe(1)
  })

  it('turns a shift across and down together', () => {
    // the window a quarter of the photo at its top left: the middle 100 mm left of and 50 mm above the frame's
    const e = extentOf({
      rectMm: RECT,
      sourceCropRect: { x: 0, y: 0, width: 0.5, height: 0.5 },
      straightenDeg: 90,
    })
    expect(e.cx).toBeCloseTo(-0.25, 9)
    expect(e.cy).toBeCloseTo(1, 9)
  })
})

describe('extentPlace', () => {
  it('places the box in % of the frame, turned only when straightened', () => {
    expect(extentPlace({ cx: 0.25, cy: 0, w: 1.5, h: 1, turn: 0 })).toEqual({
      left: '0%',
      top: '0%',
      width: '150%',
      height: '100%',
    })
    expect(extentPlace({ cx: 0, cy: 0, w: 1, h: 1, turn: -3 }).rotate).toBe(
      '-3deg',
    )
  })
})

describe('alongFrame', () => {
  it('is the move itself on a level frame and turned on a turned one', () => {
    expect(alongFrame(3, -4, 0)).toEqual({ dx: 3, dy: -4 })
    const q = alongFrame(1, 0, 90)
    expect(q.dx).toBeCloseTo(0, 9)
    expect(q.dy).toBeCloseTo(-1, 9)
    const r = alongFrame(0, 1, 90)
    expect(r.dx).toBeCloseTo(1, 9)
    expect(r.dy).toBeCloseTo(0, 9)
  })
})

describe('wheelZoom', () => {
  it("is the kit's: 10 % of itself per 100 px, whole per cent, 100–400", () => {
    expect(wheelZoom(100, -100)).toBe(110)
    expect(wheelZoom(110, -100)).toBe(121)
    expect(wheelZoom(200, 100)).toBe(182)
    expect(wheelZoom(100, 100)).toBe(100)
    expect(wheelZoom(390, -100)).toBe(400)
    expect(wheelZoom(150, -50)).toBe(157)
  })
})

describe('dragged', () => {
  it("is the engine's pan over the frame's px", () => {
    const from = frame()
    const px = { width: 300, height: 300 }
    expect(dragged(from, px, 30, 10)).toEqual(
      panCrop(from.rect, from.crop, 2, px, 30, 10, undefined),
    )
    // the slack is across: a move right shows more of the photo's left
    expect(dragged(from, px, 30, 0).center.x).toBeLessThan(0.5)
  })

  it('does not move a photo with no slack', () => {
    const from = frame({ rect: { x: 0, y: 0, width: 200, height: 100 } })
    expect(
      sameCrop(dragged(from, { width: 200, height: 100 }, 40, 25), from.crop),
    ).toBe(true)
  })
})

describe('sized', () => {
  it('grows from the opposite corner as the corner moves out', () => {
    const from = frame({ rect: { x: 0, y: 0, width: 200, height: 100 } })
    const next = sized(from, 'se', { x: 40, y: 20 }, false)
    expect(zoomOf(next)).toBeCloseTo(1.2, 9)
    // the nw corner kept: the window's middle moves up and left
    expect(next.center.x).toBeLessThan(0.5)
    expect(next.center.y).toBeLessThan(0.5)
  })

  it('grows about its middle with Alt', () => {
    const from = frame({ rect: { x: 0, y: 0, width: 200, height: 100 } })
    const next = sized(from, 'nw', { x: -20, y: -10 }, true)
    expect(zoomOf(next)).toBeCloseTo(1.2, 9)
    expect(next.center.x).toBeCloseTo(0.5, 9)
    expect(next.center.y).toBeCloseTo(0.5, 9)
  })

  it("stops at the bar's 400 % with the opposite corner kept", () => {
    const from = frame({ rect: { x: 0, y: 0, width: 200, height: 100 } })
    for (const corner of ['se', 'nw', 'ne', 'sw'] as const) {
      const sx = corner.endsWith('e') ? 1 : -1
      const sy = corner.startsWith('s') ? 1 : -1
      const next = sized(from, corner, { x: sx * 5000, y: sy * 2500 }, false)
      expect(zoomOf(next)).toBeCloseTo(4, 9)
      // the kept corner: a quarter of the photo from the frame's middle toward it
      expect(next.center.x).toBeCloseTo(0.5 - sx * 0.375, 9)
      expect(next.center.y).toBeCloseTo(0.5 - sy * 0.375, 9)
    }
    const alt = sized(from, 'se', { x: 5000, y: 2500 }, true)
    expect(zoomOf(alt)).toBeCloseTo(4, 9)
    expect(alt.center).toEqual(MIDDLE)
  })

  it('a corner left where it is keeps a zoomed, moved photo as it is', () => {
    const from = frame({
      rect: { x: 0, y: 0, width: 200, height: 100 },
      crop: cropAt(2, 0.4, 0.35),
    })
    for (const corner of ['se', 'nw', 'ne', 'sw'] as const) {
      const next = sized(from, corner, { x: 0, y: 0 }, false)
      expect(zoomOf(next)).toBeCloseTo(2, 9)
      expect(next.center.x).toBeCloseTo(0.4, 9)
      expect(next.center.y).toBeCloseTo(0.35, 9)
    }
  })

  it('stops at 400 % from a zoomed photo too', () => {
    const from = frame({
      rect: { x: 0, y: 0, width: 200, height: 100 },
      crop: cropAt(2),
    })
    const next = sized(from, 'se', { x: 5000, y: 2500 }, false)
    expect(zoomOf(next)).toBeCloseTo(4, 9)
    // the photo's nw corner kept 100 × 50 mm out of the frame's: the window from an eighth of the photo, a quarter wide
    expect(next.center.x).toBeCloseTo(0.25, 9)
    expect(next.center.y).toBeCloseTo(0.25, 9)
  })

  it('never goes under the frame filled', () => {
    const from = frame({ rect: { x: 0, y: 0, width: 200, height: 100 } })
    expect(zoomOf(sized(from, 'se', { x: -150, y: -75 }, false))).toBe(1)
  })
})

describe('zoomed', () => {
  it('is the crop at the percent, kept inside the photo', () => {
    const from = frame({ crop: cropAt(2, 0.3, 0.3) })
    const next = zoomed(from, 100)
    expect(zoomOf(next)).toBe(1)
    // at 100 % the window is the photo's height: centred down, the slack across kept
    expect(next.center.y).toBe(0.5)
    expect(next.center.x).toBeCloseTo(0.3, 9)
    expect(zoomOf(zoomed(from, 150))).toBe(1.5)
  })
})

describe('sameCrop', () => {
  it('tells a change of zoom or middle', () => {
    const a = cropAt(1)
    expect(sameCrop(a, cropAt(1 + 1e-9))).toBe(true)
    expect(sameCrop(a, cropAt(1.001))).toBe(false)
    expect(sameCrop(a, cropAt(1, 0.501))).toBe(false)
    expect(sameCrop(a, cropAt(1, 0.5, 0.499))).toBe(false)
  })
})
