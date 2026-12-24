import { describe, expect, it } from 'vitest'
import {
  applyMatrix,
  blankSheets,
  compose,
  CROP_MARK_LENGTH_MM,
  cropMarkOffsetMm,
  coverCropMove,
  coverPhotoRect,
  coverSheetMarks,
  cropMarkSegments,
  frameMatrix,
  frameTouches,
  IDENTITY,
  imageMatrix,
  multiply,
  orientationMatrix,
  orientedAspect,
  pdfSheets,
  printBleedMm,
  PT_PER_MM,
  rotate,
  scale,
  sheetBoxes,
  sheetMatrix,
  translate,
} from './pdfGeometry'

const TRIM = { widthMm: 300, heightMm: 200 }

function close(point: { x: number; y: number }, x: number, y: number): void {
  expect(point.x).toBeCloseTo(x, 9)
  expect(point.y).toBeCloseTo(y, 9)
}

describe('matrices', () => {
  it('applies the right-hand matrix first', () => {
    const m = multiply(translate(10, 0), scale(2, 3))
    close(applyMatrix(m, { x: 1, y: 1 }), 12, 3)
    close(
      applyMatrix(compose(scale(2, 3), translate(10, 0)), { x: 1, y: 1 }),
      22,
      3,
    )
    expect(compose()).toEqual(IDENTITY)
  })

  it('rotates clockwise on a y-down page, like CSS', () => {
    close(applyMatrix(rotate(90), { x: 1, y: 0 }), 0, 1)
    close(applyMatrix(rotate(-90), { x: 1, y: 0 }), 0, -1)
    close(applyMatrix(rotate(180), { x: 0, y: 1 }), 0, -1)
  })
})

describe('pdfSheets', () => {
  it('prints a single first and last page and splits inner spreads into pages', () => {
    const sheets = pdfSheets(4, TRIM, 'pages')
    expect(sheets).toEqual([
      { spreadIndex: 0, trim: { x: 0, y: 0, width: 300, height: 200 } },
      { spreadIndex: 1, trim: { x: 0, y: 0, width: 300, height: 200 } },
      { spreadIndex: 1, trim: { x: 300, y: 0, width: 300, height: 200 } },
      { spreadIndex: 2, trim: { x: 0, y: 0, width: 300, height: 200 } },
      { spreadIndex: 2, trim: { x: 300, y: 0, width: 300, height: 200 } },
      { spreadIndex: 3, trim: { x: 0, y: 0, width: 300, height: 200 } },
    ])
  })

  it('prints one sheet per spread, two pages wide inside the book', () => {
    expect(pdfSheets(3, TRIM, 'spreads')).toEqual([
      { spreadIndex: 0, trim: { x: 0, y: 0, width: 300, height: 200 } },
      { spreadIndex: 1, trim: { x: 0, y: 0, width: 600, height: 200 } },
      { spreadIndex: 2, trim: { x: 0, y: 0, width: 300, height: 200 } },
    ])
  })

  it('adds blank sheets up to the minimum after the last spread', () => {
    const page = { x: 0, y: 0, width: 300, height: 200 }
    // 4 spreads print 6 pages.
    expect(blankSheets(4, 8, TRIM, 'pages')).toEqual([
      { spreadIndex: 4, trim: page },
      { spreadIndex: 4, trim: page },
    ])
    expect(blankSheets(4, 11, TRIM, 'spreads')).toEqual([
      { spreadIndex: 4, trim: { ...page, width: 600 } },
      { spreadIndex: 4, trim: { ...page, width: 600 } },
      { spreadIndex: 4, trim: page },
    ])
    expect(blankSheets(4, 6, TRIM, 'pages')).toEqual([])
    expect(blankSheets(4, 2, TRIM, 'spreads')).toEqual([])
  })

  it('prints nothing for an empty book and one page for a one-spread book', () => {
    expect(pdfSheets(0, TRIM, 'pages')).toEqual([])
    expect(pdfSheets(1, TRIM, 'spreads')).toHaveLength(1)
  })
})

describe('printBleedMm', () => {
  it('keeps the book bleed inside the profile range', () => {
    const range = { bleedMinMm: 2, bleedMaxMm: 5 }
    expect(printBleedMm(3, range)).toBe(3)
    expect(printBleedMm(0, range)).toBe(2)
    expect(printBleedMm(9, range)).toBe(5)
  })
})

describe('sheetBoxes', () => {
  it('without crop marks: media = bleed box, trim inset by the bleed', () => {
    const boxes = sheetBoxes(300, 200, 3, false)
    expect(boxes.slugMm).toBe(3)
    expect(boxes.media).toEqual({
      x: 0,
      y: 0,
      width: 306 * PT_PER_MM,
      height: 206 * PT_PER_MM,
    })
    expect(boxes.bleed).toEqual(boxes.media)
    expect(boxes.trim.x).toBeCloseTo(3 * PT_PER_MM, 9)
    expect(boxes.trim.y).toBeCloseTo(3 * PT_PER_MM, 9)
    expect(boxes.trim.width).toBeCloseTo(300 * PT_PER_MM, 9)
    expect(boxes.trim.height).toBeCloseTo(200 * PT_PER_MM, 9)
  })

  it('with crop marks: media grows by the mark offset and length', () => {
    const boxes = sheetBoxes(300, 200, 3, true)
    expect(boxes.slugMm).toBe(3 + CROP_MARK_LENGTH_MM)
    expect(boxes.media.width).toBeCloseTo(316 * PT_PER_MM, 9)
    expect(boxes.media.height).toBeCloseTo(216 * PT_PER_MM, 9)
    expect(boxes.bleed.x).toBeCloseTo(5 * PT_PER_MM, 9)
    expect(boxes.bleed.width).toBeCloseTo(306 * PT_PER_MM, 9)
    expect(boxes.trim.x).toBeCloseTo(8 * PT_PER_MM, 9)
  })

  it('without bleed: bleed box = trim box, marks still clear of the trim', () => {
    const boxes = sheetBoxes(300, 200, 0, true)
    expect(cropMarkOffsetMm(0)).toBe(3)
    expect(boxes.slugMm).toBe(8)
    expect(boxes.bleed).toEqual(boxes.trim)
    expect(sheetBoxes(300, 200, 0, false).media).toEqual(
      sheetBoxes(300, 200, 0, false).trim,
    )
  })
})

describe('sheetMatrix', () => {
  it('maps the sheet trim onto the PDF trim box (y up)', () => {
    const left = {
      spreadIndex: 1,
      trim: { x: 0, y: 0, width: 300, height: 200 },
    }
    const right = { ...left, trim: { ...left.trim, x: 300 } }
    const boxes = sheetBoxes(300, 200, 3, false)
    const topLeft = { x: boxes.trim.x, y: boxes.trim.y + boxes.trim.height }
    close(
      applyMatrix(sheetMatrix(left, 3), { x: 0, y: 0 }),
      topLeft.x,
      topLeft.y,
    )
    close(
      applyMatrix(sheetMatrix(right, 3), { x: 300, y: 0 }),
      topLeft.x,
      topLeft.y,
    )
    close(
      applyMatrix(sheetMatrix(right, 3), { x: 600, y: 200 }),
      boxes.trim.x + boxes.trim.width,
      boxes.trim.y,
    )
    const lowered = { ...left, trim: { ...left.trim, y: 10 } }
    close(
      applyMatrix(sheetMatrix(lowered, 3), { x: 0, y: 10 }),
      topLeft.x,
      topLeft.y,
    )
  })
})

describe('cropMarkSegments', () => {
  it('draws two 5 mm marks per corner on the trim lines, outside the bleed', () => {
    const trim = { x: 300, y: 0, width: 300, height: 200 }
    const segments = cropMarkSegments(trim, 4)
    expect(segments).toHaveLength(8)
    expect(segments[0]).toEqual({
      from: { x: 296, y: 0 },
      to: { x: 291, y: 0 },
    })
    expect(segments[1]).toEqual({
      from: { x: 300, y: -4 },
      to: { x: 300, y: -9 },
    })
    expect(segments[7]).toEqual({
      from: { x: 600, y: 204 },
      to: { x: 600, y: 209 },
    })
  })
})

describe('coverSheetMarks', () => {
  it('adds fold marks at each spine edge and round the closed cover (A5 Generic: spine 163 and 175 mm, wrap 15)', () => {
    const sheet = {
      sheetW: 338,
      sheetH: 240,
      spine: 12,
      wrap: 15,
      rects: { spine: { x: 163 } },
    }
    const segments = coverSheetMarks(sheet, 3)
    expect(segments.slice(0, 8)).toEqual(
      cropMarkSegments({ x: 0, y: 0, width: 338, height: 240 }, 3),
    )
    expect(segments.slice(8)).toEqual([
      { from: { x: 163, y: -3 }, to: { x: 163, y: -8 } },
      { from: { x: 163, y: 243 }, to: { x: 163, y: 248 } },
      { from: { x: 175, y: -3 }, to: { x: 175, y: -8 } },
      { from: { x: 175, y: 243 }, to: { x: 175, y: 248 } },
      // the boards' outer edges and their top and bottom: the 308 × 210 mm closed cover
      { from: { x: 15, y: -3 }, to: { x: 15, y: -8 } },
      { from: { x: 15, y: 243 }, to: { x: 15, y: 248 } },
      { from: { x: 323, y: -3 }, to: { x: 323, y: -8 } },
      { from: { x: 323, y: 243 }, to: { x: 323, y: 248 } },
      { from: { x: -3, y: 15 }, to: { x: -8, y: 15 } },
      { from: { x: 341, y: 15 }, to: { x: 346, y: 15 } },
      { from: { x: -3, y: 225 }, to: { x: -8, y: 225 } },
      { from: { x: 341, y: 225 }, to: { x: 346, y: 225 } },
    ])
  })

  it('draws no board folds with no wrap: the sheet is the closed cover', () => {
    const sheet = {
      sheetW: 308,
      sheetH: 210,
      spine: 12,
      wrap: 0,
      rects: { spine: { x: 148 } },
    }
    expect(coverSheetMarks(sheet, 3)).toHaveLength(12)
  })

  it('starts the fold marks where the crop marks start', () => {
    const sheet = {
      sheetW: 100,
      sheetH: 50,
      spine: 4,
      wrap: 5,
      rects: { spine: { x: 40 } },
    }
    const [, , , , , , , , top] = coverSheetMarks(sheet, 1)
    expect(top).toEqual({
      from: { x: 40, y: -cropMarkOffsetMm(1) },
      to: { x: 40, y: -cropMarkOffsetMm(1) - CROP_MARK_LENGTH_MM },
    })
  })
})

describe('coverCropMove', () => {
  // A 2:3 trim and a 2:3 photo: the window is the zoom's share of the photo on both axes.
  const trim = { x: 0, y: 0, width: 160, height: 240 }

  it('is none as placed: 100 %, the middle, unturned', () => {
    const crop = { zoom: 1, center: { x: 0.5, y: 0.5 } }
    expect(coverCropMove(trim, crop, 2 / 3)).toBeUndefined()
  })

  it('moves the photo’s middle by the window’s offset over its size: 200 % at x 0.25 shows 0 to 0.5', () => {
    const crop = { zoom: 2, center: { x: 0.25, y: 0.5 } }
    expect(coverCropMove(trim, crop, 2 / 3)).toEqual({
      zoom: 200,
      x: 0.5,
      y: 0,
      turn: 0,
    })
  })

  it('holds an old crop past the kit’s reach at its edge and keeps the turns', () => {
    const crop = { zoom: 1.5, center: { x: 0.9, y: 0.5 }, quarterTurns: 3 }
    // a turned 3:2 photo stands 2:3: the window is 2/3 of it, its middle held to 1/4 of the place
    expect(coverCropMove(trim, crop, 1.5)).toEqual({
      zoom: 150,
      x: -0.25,
      y: 0,
      turn: 3,
    })
  })
})

describe('coverPhotoRect', () => {
  const box = { x: 10, y: 20, width: 160, height: 240 }

  it('is the Cover screen’s cover fit about the place’s middle without a crop', () => {
    // 3:2 landscape: height-limited, 360 mm wide, centred
    expect(coverPhotoRect(box, 1.5)).toEqual({
      x: -90,
      y: 20,
      width: 360,
      height: 240,
      turn: 0,
    })
  })

  it('scales by the zoom about the place’s middle and moves by x · width, y · height', () => {
    const move = { zoom: 200, x: 0.25, y: -0.1, turn: 0 }
    expect(coverPhotoRect(box, 1.5, move)).toEqual({
      x: 10 + 80 + 40 - 360,
      y: 20 + 120 - 24 - 240,
      width: 720,
      height: 480,
      turn: 0,
    })
  })

  it('fits a quarter-turned photo to the place turned: its box stands on its side', () => {
    // the 3:2 photo turned stands 2:3 on the 2:3 place: flush
    // turns are held to 0–3
    for (const [turn, held] of [
      [1, 1],
      [3, 3],
      [-1, 3],
      [5, 1],
    ] as const) {
      expect(coverPhotoRect(box, 1.5, { zoom: 100, x: 0, y: 0, turn })).toEqual(
        { ...box, turn: held },
      )
    }
    expect(
      coverPhotoRect(box, 1.5, { zoom: 100, x: 0, y: 0, turn: 2 }),
    ).toEqual({ x: -90, y: 20, width: 360, height: 240, turn: 2 })
  })

  it('grows about the place’s middle just enough to cover the bleed box', () => {
    // a 2:3 photo is flush with the place: 3 mm on the outer side needs k
    const bleed = { x: 10, y: 17, width: 163, height: 246 }
    const rect = coverPhotoRect(box, 2 / 3, undefined, bleed)
    const k = 83 / 80
    expect(rect.width).toBeCloseTo(160 * k, 9)
    expect(rect.height).toBeCloseTo(240 * k, 9)
    expect(rect.x).toBeCloseTo(90 - 80 * k, 9)
    expect(rect.y).toBeCloseTo(140 - 120 * k, 9)
    // already covering (zoomed in, in the middle): unchanged
    const zoomed = { zoom: 200, x: 0, y: 0, turn: 0 }
    expect(coverPhotoRect(box, 2 / 3, zoomed, bleed)).toEqual(
      coverPhotoRect(box, 2 / 3, zoomed),
    )
  })
})

describe('frameMatrix', () => {
  it('places the frame rect and rotates it about its centre', () => {
    const rectMm = { x: 10, y: 20, width: 40, height: 20 }
    close(
      applyMatrix(frameMatrix({ rectMm, rotation: 0 }), { x: 0, y: 0 }),
      10,
      20,
    )
    const turned = frameMatrix({ rectMm, rotation: 90 })
    close(applyMatrix(turned, { x: 20, y: 10 }), 30, 30)
    close(applyMatrix(turned, { x: 0, y: 0 }), 40, 10)
  })
})

describe('frameTouches', () => {
  const area = { x: 297, y: -3, width: 306, height: 206 }
  const at = (x: number, width: number, rotation = 0) => ({
    rectMm: { x, y: 10, width, height: 20 },
    rotation,
  })

  it('keeps frames reaching into the area, by their rotated bounds', () => {
    expect(frameTouches(at(10, 100), area)).toBe(false)
    expect(frameTouches(at(200, 97), area)).toBe(false)
    expect(frameTouches(at(200, 98), area)).toBe(true)
    expect(frameTouches(at(400, 20), area)).toBe(true)
    expect(frameTouches(at(603, 20), area)).toBe(false)
    expect(frameTouches(at(602, 20), area)).toBe(true)
    // 100 × 20 turned 90° about its centre spans x 245–265 only.
    expect(frameTouches(at(205, 100, 90), area)).toBe(false)
    expect(frameTouches(at(160, 100, 90), area)).toBe(false)
    expect(frameTouches(at(300, 20), { ...area, y: 31 })).toBe(false)
    expect(frameTouches(at(300, 20), { ...area, y: 30 })).toBe(false)
    expect(frameTouches(at(300, 20), { ...area, y: 29 })).toBe(true)
    expect(frameTouches(at(300, 20), { ...area, y: -200, height: 210 })).toBe(
      false,
    )
    expect(frameTouches(at(300, 20), { ...area, y: -200, height: 211 })).toBe(
      true,
    )
  })
})

describe('orientationMatrix', () => {
  // Where the raw top-left, top-right and bottom-left corners show.
  it.each([
    [1, [0, 0], [1, 0], [0, 1]],
    [2, [1, 0], [0, 0], [1, 1]],
    [3, [1, 1], [0, 1], [1, 0]],
    [4, [0, 1], [1, 1], [0, 0]],
    [5, [0, 0], [0, 1], [1, 0]],
    [6, [1, 0], [1, 1], [0, 0]],
    [7, [1, 1], [1, 0], [0, 1]],
    [8, [0, 1], [0, 0], [1, 1]],
  ])(
    'orientation %i shows the raw corners at %o, %o, %o',
    (orientation, topLeft, topRight, bottomLeft) => {
      const m = orientationMatrix(orientation)
      expect(
        [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 0, y: 1 },
        ].map((corner) => {
          const { x, y } = applyMatrix(m, corner)
          // `+ 0` folds -0 into 0.
          return [Math.round(x) + 0, Math.round(y) + 0]
        }),
      ).toEqual([topLeft, topRight, bottomLeft])
    },
  )

  it('turns the raw top-right corner like the EXIF rotation', () => {
    // 6: 90° clockwise, so the raw top-right lands bottom-right.
    close(applyMatrix(orientationMatrix(6), { x: 1, y: 0 }), 1, 1)
    close(applyMatrix(orientationMatrix(8), { x: 1, y: 0 }), 0, 0)
    close(applyMatrix(orientationMatrix(5), { x: 1, y: 0 }), 0, 1)
    close(applyMatrix(orientationMatrix(7), { x: 1, y: 0 }), 1, 0)
    expect(orientationMatrix(undefined)).toEqual(IDENTITY)
  })

  it('swaps the aspect for orientations 5–8 only', () => {
    expect(orientedAspect(400, 200, undefined)).toBe(2)
    expect(orientedAspect(400, 200, 4)).toBe(2)
    expect(orientedAspect(400, 200, 5)).toBe(0.5)
    expect(orientedAspect(400, 200, 8)).toBe(0.5)
  })
})

describe('imageMatrix', () => {
  const rectMm = { x: 0, y: 0, width: 40, height: 20 }

  it('fills the frame with the whole upright image (PDF image y up)', () => {
    const m = imageMatrix({ rectMm })
    close(applyMatrix(m, { x: 0, y: 1 }), 0, 0)
    close(applyMatrix(m, { x: 1, y: 0 }), 40, 20)
  })

  it('scales the crop window up to the frame', () => {
    const m = imageMatrix({
      rectMm,
      sourceCropRect: { x: 0.25, y: 0.5, width: 0.5, height: 0.25 },
    })
    // Window top-left (0.25, 0.5) is image space (0.25, 0.5) after the y flip.
    close(applyMatrix(m, { x: 0.25, y: 0.5 }), 0, 0)
    close(applyMatrix(m, { x: 0.75, y: 0.25 }), 40, 20)
  })

  it('turns, flips and orients the photo about the frame centre', () => {
    const turned = imageMatrix({ rectMm, photoQuarterTurns: 1 })
    // The image's top-left goes top-right after a clockwise quarter turn.
    close(applyMatrix(turned, { x: 0, y: 1 }), 40, 0)
    const flipped = imageMatrix({ rectMm, photoFlipH: true, photoFlipV: true })
    close(applyMatrix(flipped, { x: 0, y: 1 }), 40, 20)
    const tilted = imageMatrix({ rectMm, straightenDeg: 180 })
    close(applyMatrix(tilted, { x: 0, y: 1 }), 40, 20)
    // EXIF 6: the raw top-left shows top-right.
    close(applyMatrix(imageMatrix({ rectMm }, 6), { x: 0, y: 1 }), 40, 0)
  })
})
