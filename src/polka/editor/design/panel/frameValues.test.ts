import { describe, expect, it } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  ALIGN_EDGE,
  angleOf,
  axisOf,
  frameFields,
  kitFrameOf,
  layersOf,
  layersWordOf,
  layerWordOf,
  lockedWordOf,
  pickedFrame,
  pickedFrames,
  rectWithMm,
  sameFrameSection,
  severalOff,
  spreadMmOf,
  stackEnds,
  styleOf,
} from './frameValues'

// Spec rd-prod-w3 §9 P25b: the book's frames (mm of the whole spread, 2 × 280 wide, 210 tall) through the kit's
// `design/Inspector/values.ts`.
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
  assetId: 'a1',
})
const onFold = makeFrame({
  id: 'f',
  rect: { x: 280, y: 0, width: 10, height: 10 },
  z: 3,
})

describe('sameFrameSection', () => {
  const text = makeFrame({
    id: 't',
    kind: 'text',
    rect: { x: 20, y: 18, width: 100, height: 40 },
    content: { type: 'static', text: 'By the water' },
  })
  const props = (over: Record<string, unknown> = {}) => ({
    spreadId: 's1',
    frame: text,
    size: { w: 560, h: 210 },
    layer: 'layer 1 of 3',
    atBack: true,
    look: { mat: 0, line: 0, corners: 0 },
    ...over,
  })

  it('reads a frame with other words, and sizes and looks built again, as the same', () => {
    const typed = {
      ...text,
      content: { type: 'static', text: 'By the water.' },
    }
    expect(
      sameFrameSection(
        props(),
        props({
          frame: typed,
          size: { w: 560, h: 210 },
          look: { mat: 0, line: 0, corners: 0 },
        }),
      ),
    ).toBe(true)
    const words = { ...text }
    delete words.content
    expect(sameFrameSection(props(), props({ frame: words }))).toBe(true)
  })

  it.each<[string, Record<string, unknown>]>([
    ['a moved frame', { frame: { ...text, rect: { ...text.rect, x: 21 } } }],
    ['a locked frame', { frame: { ...text, locked: true } }],
    ['another size', { size: { w: 560, h: 200 } }],
    ['a size with one more field', { size: { w: 560, h: 210, d: 1 } }],
    ['another look', { look: { mat: 2, line: 0, corners: 0 } }],
    ['another layer word', { layer: 'layer 2 of 3' }],
    ['a value taken for none', { look: null }],
    ['a value for an object', { size: 560 }],
    ['one prop more', { atFront: false }],
    ['the other end', { atBack: false }],
  ])('tells apart %s', (_, over) => {
    expect(sameFrameSection(props(), props(over))).toBe(false)
    expect(sameFrameSection(props(over), props())).toBe(false)
  })

  it('passes over the words of the frame alone', () => {
    const look = (content: string) => ({ mat: 0, content })
    expect(
      sameFrameSection(props({ look: look('a') }), props({ look: look('b') })),
    ).toBe(false)
  })
})

describe('spreadMmOf', () => {
  it('is two pages wide and one tall', () => {
    const book = makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
    })
    expect(spreadMmOf(book)).toEqual({ w: 560, h: 210 })
  })
})

describe('kitFrameOf', () => {
  it('gives the rect in fractions of the spread and the kind', () => {
    expect(kitFrameOf(right, SIZE)).toEqual({
      id: 'r',
      kind: 'photo',
      x: 300 / 560,
      y: 40 / 210,
      w: 120 / 560,
      h: 60 / 210,
    })
    expect(kitFrameOf(left, SIZE).kind).toBe('empty')
    expect(kitFrameOf(makeFrame({ kind: 'text' }), SIZE).kind).toBe('text')
  })
})

describe('frameFields', () => {
  it('reads X from the left page, one decimal', () => {
    expect(frameFields(left, SIZE).mm).toEqual({
      x: 20,
      y: 18,
      w: 100,
      h: 80.1,
    })
  })

  it('reads X from the fold on the right page; a frame on the fold stands on the right', () => {
    expect(frameFields(right, SIZE).mm).toEqual({ x: 20, y: 40, w: 120, h: 60 })
    expect(frameFields(onFold, SIZE).mm.x).toBe(0)
  })

  it('keeps 5 mm of the frame on the spread; W and H run from 5 mm to the spread', () => {
    expect(frameFields(right, SIZE).ranges).toEqual({
      x: { min: -395, max: 275 },
      y: { min: -55, max: 205 },
      w: { min: 5, max: 560 },
      h: { min: 5, max: 210 },
    })
  })
})

describe('rectWithMm', () => {
  it('moves by X on its own page and by Y, the other sides untouched', () => {
    expect(rectWithMm(right, 'x', 50, SIZE)).toEqual({ ...right.rect, x: 330 })
    expect(rectWithMm(left, 'x', 50, SIZE)).toEqual({ ...left.rect, x: 50 })
    expect(rectWithMm(left, 'y', 7, SIZE)).toEqual({ ...left.rect, y: 7 })
  })

  it('sizes from the top left', () => {
    expect(rectWithMm(left, 'w', 60, SIZE)).toEqual({
      ...left.rect,
      width: 60,
    })
    expect(rectWithMm(left, 'h', 30.3, SIZE)).toEqual({
      ...left.rect,
      height: 30.3,
    })
  })

  it('clamps a value out of the room', () => {
    expect(rectWithMm(left, 'x', 9999, SIZE).x).toBe(555)
    expect(rectWithMm(left, 'w', 1, SIZE).width).toBe(5)
    expect(rectWithMm(left, 'h', 999, SIZE).height).toBe(210)
  })
})

describe('angleOf', () => {
  it('reads the turn, one decimal, 0 without one', () => {
    expect(angleOf(makeFrame({ rotationDeg: 12.34 }))).toBe(12.3)
    expect(angleOf(makeFrame())).toBe(0)
  })
})

const spread = makeSpread({ id: 's', frames: [onFold, left, right] })

describe('layer words', () => {
  it('stacks by z, ties by order', () => {
    expect(layersOf(spread)).toEqual(['l', 'r', 'f'])
    const tie = makeSpread({
      frames: [{ ...right, z: 1 }, left],
    })
    expect(layersOf(tie)).toEqual(['r', 'l'])
  })

  it('counts a layer from the back', () => {
    expect(layerWordOf(spread, 'r')).toBe('layer 2 of 3')
  })

  it('reads a run with the dash and others with commas', () => {
    expect(layersWordOf(spread, ['r', 'f'])).toBe('layers 2–3 of 3')
    expect(layersWordOf(spread, ['f', 'l'])).toBe('layers 1, 3 of 3')
  })
})

describe('lockedWordOf and severalOff', () => {
  const lock = (f: typeof left) => ({ ...f, locked: true as const })

  it('says how many are locked when some are', () => {
    expect(lockedWordOf([lock(left), right, onFold])).toBe('1 of 3 locked')
    expect(lockedWordOf([left, right])).toBeNull()
    expect(lockedWordOf([lock(left), lock(right)])).toBeNull()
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

describe('the kit words as the book ops', () => {
  it('maps Align to edges and Distribute to axes', () => {
    expect(ALIGN_EDGE).toEqual({
      left: 'left',
      centre: 'centerX',
      right: 'right',
      top: 'top',
      middle: 'centerY',
      bottom: 'bottom',
    })
    expect(axisOf(true)).toBe('horizontal')
    expect(axisOf(false)).toBe('vertical')
  })
})

describe('styleOf', () => {
  const book = makeBook({
    frameStyles: { 'style-1': { matMm: 2, strokeMm: 0.5, cornerRadiusMm: 1 } },
  })

  it('is none without a style', () => {
    expect(styleOf(book, left)).toEqual({
      style: 'none',
      look: { mat: 0, line: 0, corners: 0 },
    })
  })

  it("reads the book's own style, else the preset, else zeros", () => {
    expect(styleOf(book, { ...left, frameStyleId: 'style-1' })).toEqual({
      style: 'style-1',
      look: { mat: 2, line: 0.5, corners: 1 },
    })
    expect(styleOf(book, { ...left, frameStyleId: 'hairline' })).toEqual({
      style: 'hairline',
      look: { mat: 0, line: 0.3, corners: 0 },
    })
    expect(styleOf(book, { ...left, frameStyleId: 'gone' }).look).toEqual({
      mat: 0,
      line: 0,
      corners: 0,
    })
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
    const got = pickedFrames(book, 's', { spreadId: 's', frameIds: ['l', 'f'] })
    expect(got?.spread.id).toBe('s')
    expect(got?.frames.map((f) => f.id)).toEqual(['f', 'l'])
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
