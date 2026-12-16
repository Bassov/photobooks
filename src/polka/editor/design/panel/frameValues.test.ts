import { describe, expect, it } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  alignCommands,
  angleOf,
  axisOf,
  clamp,
  distributeCommands,
  edgeOf,
  frameMm,
  layersWord,
  layerWord,
  lockedWord,
  orderCommands,
  pickedFrame,
  pickedFrames,
  rangeOf,
  rangesOf,
  severalOff,
  spreadMmOf,
  stackEnds,
  withMm,
  zMoveOf,
} from './frameValues'

// Spec rd-prod-w3 §9 P25b: the kit's `frameMm`, `rangeOf`, `withMm` and words over the book's frames (mm of the
// whole spread, 2 × 280 wide, 210 tall).
const SIZE = { w: 560, h: 210 }

const left = makeFrame({
  id: 'l',
  rect: { x: 20.04, y: 18, width: 100, height: 80.06 },
  z: 1,
})
const right = makeFrame({
  id: 'r',
  rect: { x: 300, y: 40, width: 120, height: 60 },
  z: 2,
})
const onFold = makeFrame({
  id: 'f',
  rect: { x: 280, y: 0, width: 10, height: 10 },
  z: 3,
})

describe('spreadMmOf', () => {
  it('is two pages wide and one tall', () => {
    const book = makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
    })
    expect(spreadMmOf(book)).toEqual({ w: 560, h: 210 })
  })
})

describe('frameMm', () => {
  it('reads X from the left page, one decimal', () => {
    expect(frameMm(left, SIZE)).toEqual({ x: 20, y: 18, w: 100, h: 80.1 })
  })

  it('reads X from the fold on the right page; a frame on the fold stands on the right', () => {
    expect(frameMm(right, SIZE)).toEqual({ x: 20, y: 40, w: 120, h: 60 })
    expect(frameMm(onFold, SIZE).x).toBe(0)
  })
})

describe('rangeOf', () => {
  it('keeps 5 mm of the frame on the spread for X and Y', () => {
    expect(rangeOf(left, 'x', SIZE)).toEqual({ min: -95, max: 555 })
    expect(rangeOf(right, 'x', SIZE)).toEqual({ min: -395, max: 275 })
    expect(rangeOf(left, 'y', SIZE)).toEqual({ min: -75.1, max: 205 })
  })

  it('runs W and H from 5 mm to the spread', () => {
    expect(rangeOf(left, 'w', SIZE)).toEqual({ min: 5, max: 560 })
    expect(rangeOf(left, 'h', SIZE)).toEqual({ min: 5, max: 210 })
  })

  it('gives the four together', () => {
    expect(rangesOf(right, SIZE)).toEqual({
      x: rangeOf(right, 'x', SIZE),
      y: rangeOf(right, 'y', SIZE),
      w: rangeOf(right, 'w', SIZE),
      h: rangeOf(right, 'h', SIZE),
    })
  })
})

describe('withMm', () => {
  it('moves by X on its own page and by Y', () => {
    expect(withMm(right, 'x', 50, SIZE)).toEqual({ ...right.rect, x: 330 })
    expect(withMm(left, 'x', 50, SIZE)).toEqual({ ...left.rect, x: 50 })
    expect(withMm(left, 'y', 7, SIZE)).toEqual({ ...left.rect, y: 7 })
  })

  it('sizes from the top left', () => {
    expect(withMm(left, 'w', 60, SIZE)).toEqual({ ...left.rect, width: 60 })
    expect(withMm(left, 'h', 30, SIZE)).toEqual({ ...left.rect, height: 30 })
  })

  it('clamps a value out of the room', () => {
    expect(withMm(left, 'x', 9999, SIZE).x).toBe(555)
    expect(withMm(left, 'w', 1, SIZE).width).toBe(5)
    expect(withMm(left, 'h', 999, SIZE).height).toBe(210)
  })
})

describe('clamp and angleOf', () => {
  it('clamps both ways', () => {
    expect(clamp(-200, { min: -180, max: 180 })).toBe(-180)
    expect(clamp(200, { min: -180, max: 180 })).toBe(180)
    expect(clamp(12, { min: -180, max: 180 })).toBe(12)
  })

  it('reads the turn, one decimal, 0 without one', () => {
    expect(angleOf(makeFrame({ rotationDeg: 12.34 }))).toBe(12.3)
    expect(angleOf(makeFrame())).toBe(0)
  })
})

const spread = makeSpread({ id: 's', frames: [left, right, onFold] })

describe('layer words', () => {
  it('counts a layer from the back', () => {
    expect(layerWord(spread, 'r')).toBe('layer 2 of 3')
    expect(layerWord(spread, 'gone')).toBe('')
  })

  it('reads a run with the dash and others with commas', () => {
    expect(layersWord(spread, ['r', 'f'])).toBe('layers 2–3 of 3')
    expect(layersWord(spread, ['f', 'l'])).toBe('layers 1, 3 of 3')
    expect(layersWord(spread, ['r'])).toBe('layers 2 of 3')
  })
})

describe('lockedWord and severalOff', () => {
  const lock = (f: typeof left) => ({ ...f, locked: true as const })

  it('says how many are locked when some are', () => {
    expect(lockedWord([lock(left), right, onFold])).toBe('1 of 3 locked')
    expect(lockedWord([left, right])).toBeNull()
    expect(lockedWord([lock(left), lock(right)])).toBeNull()
  })

  it('turns Align off under two unlocked frames and Distribute under three', () => {
    expect(severalOff([left, right, onFold])).toEqual({
      align: false,
      distribute: false,
    })
    expect(severalOff([left, right, lock(onFold)])).toEqual({
      align: false,
      distribute: true,
    })
    expect(severalOff([left, lock(right)])).toEqual({
      align: true,
      distribute: true,
    })
  })
})

describe('commands', () => {
  it('words the order commands and turns each pair off at its end', () => {
    const cmds = orderCommands({ atBack: true, atFront: false })
    expect(cmds.map((c) => [c.id, c.icon, c.label, c.isDisabled])).toEqual([
      ['front', 'toFront', 'Bring to front', false],
      ['forward', 'forward', 'Bring forward', false],
      ['backward', 'backward', 'Send backward', true],
      ['back', 'toBack', 'Send to back', true],
    ])
    expect(
      orderCommands({ atBack: false, atFront: true }).map((c) => c.isDisabled),
    ).toEqual([true, true, false, false])
  })

  it('words Align and Distribute as the kit', () => {
    expect(alignCommands(true).map((c) => [c.id, c.icon, c.label])).toEqual([
      ['left', 'alL', 'Align left'],
      ['centre', 'alC', 'Align centre'],
      ['right', 'alR', 'Align right'],
      ['top', 'alT', 'Align top'],
      ['middle', 'alM', 'Align middle'],
      ['bottom', 'alB', 'Align bottom'],
    ])
    expect(alignCommands(true).every((c) => c.isDisabled)).toBe(true)
    expect(alignCommands(false).some((c) => c.isDisabled)).toBe(false)
    expect(
      distributeCommands(false).map((c) => [
        c.id,
        c.icon,
        c.label,
        c.isDisabled,
      ]),
    ).toEqual([
      ['horizontal', 'diH', 'Distribute horizontally', false],
      ['vertical', 'diV', 'Distribute vertically', false],
    ])
    expect(distributeCommands(true).every((c) => c.isDisabled)).toBe(true)
  })

  it("maps the commands' ids to the book's words", () => {
    expect(
      ['left', 'centre', 'right', 'top', 'middle', 'bottom', 'x'].map(edgeOf),
    ).toEqual(['left', 'centerX', 'right', 'top', 'centerY', 'bottom', null])
    expect(['horizontal', 'vertical', 'h'].map(axisOf)).toEqual([
      'horizontal',
      'vertical',
      null,
    ])
    expect(['front', 'forward', 'backward', 'back', 'x'].map(zMoveOf)).toEqual([
      'front',
      'forward',
      'backward',
      'back',
      null,
    ])
  })
})

describe('stackEnds', () => {
  const book = makeBook({ spreads: [spread] })

  it('knows the back and the front', () => {
    expect(stackEnds(book, 's', ['l'])).toEqual({
      atBack: true,
      atFront: false,
    })
    expect(stackEnds(book, 's', ['f'])).toEqual({
      atBack: false,
      atFront: true,
    })
    expect(stackEnds(book, 's', ['r'])).toEqual({
      atBack: false,
      atFront: false,
    })
  })
})

describe('picking', () => {
  const book = makeBook({ spreads: [makeSpread({ id: 'o' }), spread] })

  it("takes the view's pick, else a selection of one on the spread", () => {
    expect(pickedFrame(book, 's', 'r', null)?.frame.id).toBe('r')
    expect(
      pickedFrame(book, 's', null, { spreadId: 's', frameIds: ['f'] })?.frame
        .id,
    ).toBe('f')
    expect(
      pickedFrame(book, 's', null, { spreadId: 'o', frameIds: ['f'] }),
    ).toBeNull()
    expect(
      pickedFrame(book, 's', null, { spreadId: 's', frameIds: ['l', 'r'] }),
    ).toBeNull()
    expect(pickedFrame(book, 's', 'gone', null)).toBeNull()
    expect(pickedFrame(book, 'none', 'r', null)).toBeNull()
  })

  it("takes two frames or more of the spread's selection, in the spread's order", () => {
    const got = pickedFrames(book, 's', { spreadId: 's', frameIds: ['f', 'l'] })
    expect(got?.spread.id).toBe('s')
    expect(got?.frames.map((f) => f.id)).toEqual(['l', 'f'])
    expect(
      pickedFrames(book, 's', { spreadId: 's', frameIds: ['l'] }),
    ).toBeNull()
    expect(
      pickedFrames(book, 's', { spreadId: 's', frameIds: ['l', 'gone'] }),
    ).toBeNull()
    expect(
      pickedFrames(book, 's', { spreadId: 'o', frameIds: ['l', 'r'] }),
    ).toBeNull()
    expect(pickedFrames(book, 's', null)).toBeNull()
    expect(
      pickedFrames(book, 'none', { spreadId: 'none', frameIds: ['l', 'r'] }),
    ).toBeNull()
  })
})
