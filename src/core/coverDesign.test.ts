import { describe, expect, it } from 'vitest'
import { setCoverPhoto, setCoverStyle } from './cover'
import {
  BARE_PLATE_RATIO,
  type CoverBox,
  coverBack,
  coverFront,
  designOf,
  emWidth,
  fitSpine,
  setTitle,
  spineType,
  titleInk,
} from './coverDesign'
import { INK } from './coverTone'
import { parseBook, serializeBook } from './parse'
import { makeBook, makeBookWithAsset } from './testing/fixtures'

/*
 * Expected rects are worked by hand from the kit's `CoverFace.css` and
 * `CoverFace.tsx` on a 400 × 300 px front (the sample's 28 × 21 cm, aspect 4/3):
 * 1 cqw = 4 px, 1 cqh = 3 px.
 */
const TITLE = 'Islands of Thailand'

type Rect = readonly [x: number, y: number, w: number, h: number]

/** The box on a `w` × `h` board equals the kit's rect within 0.5 % of the board. */
function expectRect(box: CoverBox | undefined, rect: Rect, w = 400, h = 300) {
  if (box === undefined) {
    throw new Error('no box')
  }
  const [x, y, bw, bh] = rect
  expect(Math.abs(box.x * w - x)).toBeLessThan(0.005 * w)
  expect(Math.abs(box.y * h - y)).toBeLessThan(0.005 * h)
  expect(Math.abs(box.w * w - bw)).toBeLessThan(0.005 * w)
  expect(Math.abs(box.h * h - bh)).toBeLessThan(0.005 * h)
}

describe('designOf', () => {
  it('reads a book with no design and no front photo as Type only', () => {
    const book = makeBook()
    expect(book.cover.style.design).toBeUndefined()
    expect(designOf(book)).toBe('type')
  })

  it('reads a book with no design and a front photo as Photo all over', () => {
    const book = setCoverPhoto(makeBookWithAsset('a1'), 'a1')
    expect(designOf(book)).toBe('photo')
  })

  it('reads the stored design over the front', () => {
    const book = setCoverPhoto(makeBookWithAsset('a1'), 'a1')
    expect(designOf(setCoverStyle(book, { design: 'band' }))).toBe('band')
    expect(designOf(setCoverStyle(makeBook(), { design: 'cloth-photo' }))).toBe(
      'cloth-photo',
    )
  })
})

describe('coverFront: the kit numbers per design', () => {
  it('Photo all over: photo on the whole front, title low left', () => {
    const front = coverFront('photo', { title: TITLE, aspect: 4 / 3 })
    expect(front.band).toBeUndefined()
    expectRect(front.photo, [0, 0, 400, 300])
    // 8.5 cqw in, foot at 300 − 7.5 cqw − 1.4 cqw; max(3.5 cqw, 3.3 cqh) = 14 px × 1.25
    expectRect(front.title.box, [34, 264.4 - 17.5, 332, 17.5])
    expect(front.title.size * 400).toBeCloseTo(14, 6)
    expect(front.title).toMatchObject({
      lines: [TITLE],
      wrap: true,
      lineHeight: 1.25,
      upper: true,
      align: 'start',
    })
  })

  it('Photo all over: a portrait board sizes by 3.3 cqh; wrapped lines grow up', () => {
    const front = coverFront('photo', {
      title: TITLE,
      aspect: 0.75,
      wrappedLines: 2,
    })
    // 300 × 400: 3.3 cqh = 13.2 px; foot 400 − 26.7; two lines 33 px
    expect(front.title.size * 300).toBeCloseTo(13.2, 6)
    expectRect(front.title.box, [25.5, 373.3 - 33, 249, 33], 300, 400)
  })

  it('Cloth with a photo: the plate and the title centred in a column', () => {
    const front = coverFront('cloth-photo', {
      title: TITLE,
      aspect: 4 / 3,
      photoRatio: 4 / 3,
    })
    // plate min(62 cqw, 72 cqh) = 216 × 162; title 150 / 19 cqw × 1.08;
    // the column (plate, 7 cqh, title) centred over 300 − 2 cqh
    const size = (150 / 19) * 4
    const titleH = 1.08 * size
    const top = (294 - (162 + 21 + titleH)) / 2
    expectRect(front.photo, [92, top, 216, 162])
    expectRect(front.title.box, [36, top + 183, 328, titleH])
    expect(front.title.align).toBe('center')
    expect(front.title.size * 400).toBeCloseTo(size, 6)
  })

  it('Cloth with a photo: a portrait photo is 46 cqw; no photo is the bare plate', () => {
    const portrait = coverFront('cloth-photo', {
      title: TITLE,
      aspect: 0.75,
      photoRatio: 0.75,
    })
    // 300 × 400: min(46 cqw, 40.5 cqh) = 138 × 184
    expectRect(
      portrait.photo,
      [81, portrait.title.box.y * 400 - 28 - 184, 138, 184],
      300,
      400,
    )
    const bare = coverFront('cloth-photo', { title: TITLE, aspect: 4 / 3 })
    const sample = coverFront('cloth-photo', {
      title: TITLE,
      aspect: 4 / 3,
      photoRatio: BARE_PLATE_RATIO,
    })
    expect(bare).toEqual(sample)
  })

  it('Cloth with a photo: the size stays within 4.8–8.6 cqw', () => {
    const short = coverFront('cloth-photo', { title: 'Lakes', aspect: 4 / 3 })
    const long = coverFront('cloth-photo', {
      title: 'x'.repeat(60),
      aspect: 4 / 3,
    })
    expect(short.title.size).toBeCloseTo(0.086, 9)
    expect(long.title.size).toBeCloseTo(0.048, 9)
  })

  it('Type only: no photo, the lines by sense, low left', () => {
    const front = coverFront('type', { title: TITLE, aspect: 4 / 3 })
    expect(front.photo).toBeUndefined()
    expect(front.band).toBeUndefined()
    // "Islands" / "of Thailand": 81 cqw / 5.12 em = 15.82 cqw; 2 × 0.9 lines
    expect(front.title.lines).toEqual(['Islands', 'of Thailand'])
    const size = (81 / 5.12) * 4
    expect(front.title.size * 400).toBeCloseTo(size, 6)
    expectRect(front.title.box, [34, 272 - 1.8 * size, 324, 1.8 * size])
  })

  it('Photo with a title band: photo over 78 %, the title centred in the band', () => {
    const front = coverFront('band', { title: TITLE, aspect: 4 / 3 })
    expectRect(front.photo, [0, 0, 400, 234])
    expectRect(front.band, [0, 234, 400, 66])
    // 5.2 cqw = 20.8 px × 1.05; 8.5 cqw in from the left, 7 cqw from the right
    expectRect(front.title.box, [34, 234 + (66 - 21.84) / 2, 338, 21.84])
    expect(front.title).toMatchObject({ wrap: false, lines: [TITLE] })
  })

  it('Photo with a title band: a long title shrinks to 62 cqw of run', () => {
    const title = 'A very long summer on the islands of Thailand'
    const front = coverFront('band', { title, aspect: 4 / 3 })
    expect(front.title.size * 100 * emWidth(title) * 0.92).toBeCloseTo(62, 6)
    // a tall board's band title grows by 0.92 / aspect
    const tall = coverFront('band', { title: 'Lakes', aspect: 0.46 })
    expect(tall.title.size).toBeCloseTo((5.2 * 2) / 100, 9)
  })

  it('sets each design’s type as the kit’s CSS: weight, tracking, case, wrap', () => {
    const typeOf = (design: Parameters<typeof coverFront>[0]) => {
      const { weight, tracking, upper, wrap, lineHeight, align } = coverFront(
        design,
        {
          title: TITLE,
          aspect: 4 / 3,
        },
      ).title
      return { weight, tracking, upper, wrap, lineHeight, align }
    }
    expect(typeOf('photo')).toEqual({
      weight: 600,
      tracking: 0.16,
      upper: true,
      wrap: true,
      lineHeight: 1.25,
      align: 'start',
    })
    expect(typeOf('cloth-photo')).toEqual({
      weight: 400,
      tracking: -0.01,
      upper: false,
      wrap: true,
      lineHeight: 1.08,
      align: 'center',
    })
    expect(typeOf('type')).toEqual({
      weight: 800,
      tracking: -0.04,
      upper: false,
      wrap: false,
      lineHeight: 0.9,
      align: 'start',
    })
    expect(typeOf('band')).toEqual({
      weight: 600,
      tracking: -0.02,
      upper: false,
      wrap: false,
      lineHeight: 1.05,
      align: 'start',
    })
  })

  it('Cloth with a photo: a square photo takes the 62 cqw plate', () => {
    const front = coverFront('cloth-photo', {
      title: TITLE,
      aspect: 0.75,
      photoRatio: 1,
    })
    expect(front.photo?.w).toBeCloseTo(0.62, 9)
  })

  it('an empty title sets no lines and no height', () => {
    for (const design of ['photo', 'cloth-photo', 'type', 'band'] as const) {
      const front = coverFront(design, { title: '', aspect: 4 / 3 })
      expect(front.title.lines).toEqual([])
      expect(front.title.box.h).toBe(0)
    }
  })
})

/** The kit's `setTitle(title, 81, 62 / aspect)` (uikit `cover/demo/cover.ts`), run once and pinned. */
const KIT_SET_TITLE: readonly (readonly [
  string,
  number,
  readonly string[],
  number,
])[] = [
  ['Rain, Sun and Sea', 2, ['Rain, Sun', 'and Sea'], 17.22222222222222],
  [
    'Summer: north; south',
    4 / 3,
    ['Summer:', 'north;', 'south'],
    17.22222222222222,
  ],
  [
    'Summer: north; south',
    0.75,
    ['Summer:', 'north;', 'south'],
    19.37799043062201,
  ],
  ['Summer: north; south', 2, ['Summer:', 'north; south'], 14.673913043478265],
  [
    'Walks in the old town of Lisbon',
    4 / 3,
    ['Walks', 'in the old', 'town', 'of Lisbon'],
    12.916666666666666,
  ],
  [
    'Walks in the old town of Lisbon',
    0.75,
    ['Walks', 'in the old', 'town', 'of Lisbon'],
    18.837209302325583,
  ],
  [
    'Walks in the old town of Lisbon',
    2,
    ['Walks in the old', 'town of Lisbon'],
    11.376404494382026,
  ],
  [
    'Days with the family',
    4 / 3,
    ['Days with', 'the family'],
    17.532467532467535,
  ],
  [
    'Days with the family',
    0.75,
    ['Days', 'with the', 'family'],
    21.42857142857143,
  ],
  ['A B C D E F', 4 / 3, ['A B C', 'D E F'], 25.833333333333332],
  ['A B C D E F', 0.75, ['A B C', 'D E F'], 26],
  ['Notes  from   home', 4 / 3, ['Notes', 'from home'], 16.330645161290327],
  ['Notes  from   home', 0.75, ['Notes', 'from', 'home'], 26],
  [
    'Wide wide wide wide wide wide wide wide wide wide',
    4 / 3,
    ['Wide wide wide', 'wide wide wide', 'wide wide wide'],
    11.281337047353764,
  ],
  ['Mmm ii', 4 / 3, ['Mmm ii'], 24.10714285714286],
  [
    'The road to the north and back',
    4 / 3,
    ['The road', 'to the north', 'and back'],
    15.340909090909093,
  ],
  [
    'The road to the north and back',
    2,
    ['The road', 'to the north', 'and back'],
    11.481481481481481,
  ],
]

describe('setTitle: the kit’s breaks', () => {
  it.each(KIT_SET_TITLE)('%s at %d', (title, aspect, lines, size) => {
    const set = setTitle(title, 81, 62 / aspect)
    expect(set.lines).toEqual(lines)
    expect(set.size).toBeCloseTo(size, 9)
    expect(coverFront('type', { title, aspect }).title.lines).toEqual(lines)
  })
})

describe('setTitle and emWidth (engine rules)', () => {
  it('measures capitals, digits and the rest as the kit does', () => {
    expect(emWidth('AZ09(')).toBeCloseTo(3.04, 9)
    expect(emWidth('@[`{')).toBeCloseTo(2.24, 9)
  })

  it('measures by the engine’s advance table', () => {
    expect(emWidth('Islands')).toBeCloseTo(3.32, 9)
    expect(emWidth('of')).toBeCloseTo(0.94, 9)
    expect(emWidth('Mw 9-')).toBeCloseTo(
      0.92 + 0.92 + 0.24 + 0.62 + 0.42 - 0.2,
      9,
    )
  })

  it('keeps a weak word off a line end and holds 4 lines, 26 cqw at most', () => {
    expect(setTitle('Rain', 81, 46.5)).toEqual({ lines: ['Rain'], size: 26 })
    const many = setTitle(
      'one two three four five six seven eight nine ten',
      81,
      46.5,
    )
    expect(many.lines.length).toBeLessThanOrEqual(4)
    expect(many.lines.join(' ')).toBe(
      'one two three four five six seven eight nine',
    )
    expect(setTitle('   ', 81, 46.5)).toEqual({ lines: [], size: 0 })
  })

  it('prefers a line ending on a comma', () => {
    // as the kit's `setTitle` breaks it on a 3 : 4 front
    expect(setTitle('Rain, Sun and Sea', 81, 62 / 0.75).lines).toEqual([
      'Rain,',
      'Sun',
      'and Sea',
    ])
    expect(setTitle('Rain, Sun and Sea', 81, 46.5).lines).toEqual([
      'Rain, Sun',
      'and Sea',
    ])
  })
})

describe('titleInk', () => {
  it('follows the photo on Photo all over, ink with no photo', () => {
    expect(titleInk('photo', '#1d1d1f', 'white')).toBe('#ffffff')
    expect(titleInk('photo', '#1d1d1f', 'ink')).toBe(INK)
    expect(titleInk('photo', '#1d1d1f', undefined)).toBe(INK)
  })

  it('is ink on the band and stamped on the cloth', () => {
    expect(titleInk('band', '#1d1d1f', 'white')).toBe(INK)
    expect(titleInk('type', '#1d1d1f', undefined)).toBe('#e5e5e6')
    expect(titleInk('cloth-photo', '#cdb88f', 'white')).toBe('#382e19')
  })
})

describe('spine type and text', () => {
  /** A run 0.6 em per character. */
  const measure = (text: string, size: number) =>
    Array.from(text).length * size * 0.6

  it('is 55 % of the spine, never under 11 px, never over the front title rule', () => {
    // the kit's cover of rd-cover-2 §3: spine 31.39, faces 665.3 × 499
    expect(spineType(31.39, 665.3, 499)).toBe(17.3)
    expect(spineType(10, 400, 300)).toBe(11)
    expect(spineType(100, 400, 300)).toBe(14)
    expect(spineType(100, 300, 400)).toBe(13.2)
  })

  it('keeps a short text whole at its size', () => {
    const cover = { spine: 20, face: 400, height: 300 }
    expect(fitSpine('Islands', cover, measure)).toEqual({
      size: 11,
      text: 'Islands',
    })
    expect(fitSpine('', cover, measure)).toEqual({ size: 11, text: '' })
  })

  it('steps the type down to fit 90 % of the spine', () => {
    const cover = { spine: 40, face: 400, height: 300 }
    expect(fitSpine('x'.repeat(30), cover, measure)).toEqual({
      size: 14,
      text: 'x'.repeat(30),
    })
    // 35 × 0.6 × s ≤ 270 → s ≤ 12.857
    expect(fitSpine('x'.repeat(35), cover, measure)).toEqual({
      size: 12.8,
      text: 'x'.repeat(35),
    })
  })

  it('finds the largest fitting size when the run is not in proportion to it', () => {
    // start 14 px; room 0.9 × height
    const over = (_t: string, s: number) => 10 * s + 100
    // 10 s + 100 ≤ 225 → 12.5, reached by steps down from the room's share (13.1)
    expect(
      fitSpine('t', { spine: 40, face: 400, height: 250 }, over).size,
    ).toBe(12.5)
    const under = (_t: string, s: number) => 10 * s - 30
    // 10 s − 30 ≤ 90 → 12, reached by steps up from the room's share (11.4)
    expect(
      fitSpine('t', { spine: 40, face: 400, height: 100 }, under).size,
    ).toBe(12)
    // a run that fits exactly keeps the start
    const exact = (_t: string, s: number) => (s * 225) / 14
    expect(
      fitSpine('t', { spine: 40, face: 400, height: 250 }, exact).size,
    ).toBe(14)
  })

  it('cuts a text still longer at 11 px with "…" inside the spine', () => {
    const cover = { spine: 20, face: 400, height: 300 }
    const set = fitSpine('y'.repeat(60), cover, measure)
    expect(set.size).toBe(11)
    expect(set.text).toBe(`${'y'.repeat(39)}…`)
    expect(measure(set.text, set.size)).toBeLessThanOrEqual(270)
    const steps = fitSpine(
      'z'.repeat(60),
      { spine: 40, face: 400, height: 300 },
      measure,
    )
    expect(steps).toEqual({ size: 11, text: `${'z'.repeat(39)}…` })
  })
})

/** A book file opened and saved again, as the store does. */
function reSaved(json: string): string {
  const loaded = parseBook(JSON.parse(json))
  if (!loaded.ok) {
    throw new Error(loaded.code)
  }
  return JSON.stringify(serializeBook(loaded.book))
}

describe('R4: a book without a design', () => {
  it('loads and saves byte-identical, with no design written', () => {
    // a file as main saves it: a parsed book, serialized
    const json = reSaved(
      JSON.stringify(serializeBook(makeBook({ title: 'Lakes' }))),
    )
    expect(json).not.toContain('design')
    expect(reSaved(json)).toBe(json)
  })

  it('keeps a picked design through a save', () => {
    const book = setCoverStyle(makeBook(), { design: 'band' })
    const loaded = parseBook(JSON.parse(JSON.stringify(serializeBook(book))))
    expect(loaded).toMatchObject({
      ok: true,
      book: { cover: { style: { design: 'band' } } },
    })
  })

  it('refuses a design that is not one of the four', () => {
    const raw = serializeBook(makeBook()) as { cover: { style: object } }
    raw.cover.style = { ...raw.cover.style, design: 'A' }
    expect(parseBook(raw)).toMatchObject({ ok: false, code: 'invalid-shape' })
  })
})

describe('coverBack: the kit back of every design', () => {
  it('keeps no band on the back of Photo with a title band: the cloth all over, a yellow dot above the band line', () => {
    const back = coverBack('band')
    expect(back).not.toHaveProperty('band')
    // `.pk-cover-D.pk-face-back .pk-cover-mark { bottom: calc(11cqh - 1cqw) }`, the dot 2 cqw, `--yellow`, opaque
    expect(back.dot).toEqual({
      diameter: 0.02,
      bottom: { h: 0.11, w: -0.01 },
      fill: 'yellow',
      opacity: 1,
    })
  })

  it('sets the back text from 16 % to 84 %, 42 % down, 4.2 of 133 at 1.45, on every design; the stamp dot 6 cqw up', () => {
    for (const design of ['photo', 'cloth-photo', 'type'] as const) {
      const back = coverBack(design)
      expect(back.dot).toEqual({
        diameter: 0.02,
        bottom: { h: 0, w: 0.06 },
        fill: 'stamp',
        opacity: 0.7,
      })
      expect(back.text).toEqual(coverBack('band').text)
    }
    const { text } = coverBack('band')
    expect(text.x + text.w).toBeCloseTo(0.84, 9)
    expect(text).toMatchObject({ x: 0.16, y: 0.42, lineHeight: 1.45 })
    expect(text.size * 133).toBeCloseTo(4.2, 9)
  })
})
