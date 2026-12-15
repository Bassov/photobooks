import { describe, expect, it } from 'vitest'
import { applyBookOp } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { TRAY_SORTS } from '../../kitFrame'
import {
  GALLERY_SORT,
  fillOff,
  fillOrder,
  nextSpreadFrame,
  photoRatio,
  sortFromLabel,
  spreadPlacedIds,
  trayPhotos,
  type TraySource,
} from './trayPhotos'

const NAMES: Record<string, string> = { a: 'c.jpg', b: 'a.jpg', c: 'b.jpg' }
const TIMES: Record<string, number | null> = { a: 30, b: null, c: 10 }

const source = (over: Partial<TraySource> = {}): TraySource => ({
  name: (id) => NAMES[id] ?? id,
  timeMs: (id) => TIMES[id] ?? null,
  lowRes: (id) => id === 'c',
  missing: () => false,
  thumb: (id) => (id === 'a' ? 'blob:a' : undefined),
  ...over,
})

const book = () =>
  makeBook({
    assets: {
      a: { widthPx: 300, heightPx: 200 },
      b: { widthPx: 300, heightPx: 200, orientation: 6 },
      c: {},
    },
    gallery: ['a', 'b', 'c'],
    spreads: [
      makeSpread({ id: 's1', frames: [makeFrame({ id: 'f1', assetId: 'a' })] }),
      makeSpread({
        id: 's2',
        frames: [
          makeFrame({ id: 'f2', assetId: 'a' }),
          makeFrame({ id: 'f3' }),
        ],
      }),
    ],
  })

describe('spreadPlacedIds', () => {
  it('counts the frames of spreads only, not the cover', () => {
    const onCover = applyBookOp(book(), { type: 'setCoverPhoto', assetId: 'b' })
    expect([...spreadPlacedIds(onCover)]).toEqual(['a'])
  })
})

describe('photoRatio', () => {
  it('reads the size as seen, a 3 : 2 stand-in without one', () => {
    expect(photoRatio(book(), 'a')).toBe(1.5)
    expect(photoRatio(book(), 'b')).toBeCloseTo(2 / 3)
    expect(photoRatio(book(), 'c')).toBe(1.5)
    expect(photoRatio(book(), 'none')).toBe(1.5)
  })
})

describe('trayPhotos', () => {
  it('gives the kit every gallery photo in added order with its marks', () => {
    const b = book()
    const photos = trayPhotos(
      b,
      spreadPlacedIds(b),
      source({ missing: (id) => id === 'b' }),
    )
    expect(photos).toEqual([
      {
        id: 'a',
        file: 'c.jpg',
        alt: 'c.jpg',
        ratio: 1.5,
        placed: true,
        lowRes: false,
        taken: 30,
        src: 'blob:a',
        missing: false,
      },
      {
        id: 'b',
        file: 'a.jpg',
        alt: 'a.jpg',
        ratio: 2 / 3,
        placed: false,
        lowRes: false,
        taken: Number.MAX_SAFE_INTEGER,
        src: '',
        missing: true,
      },
      {
        id: 'c',
        file: 'b.jpg',
        alt: 'b.jpg',
        ratio: 1.5,
        placed: false,
        lowRes: true,
        taken: 10,
        src: '',
        missing: false,
      },
    ])
    expect(photos.some((p) => 'tone' in p)).toBe(false)
  })
})

describe('fillOrder', () => {
  const b = makeBook({
    assets: { a: {}, b: {}, c: {}, d: {} },
    gallery: ['a', 'b', 'c', 'd'],
  })
  const s = source({ missing: (id) => id === 'd' })

  it('keeps the unplaced photos with files, in the tray sort', () => {
    expect(fillOrder(b, new Set(), 'added', s)).toEqual(['a', 'b', 'c'])
    expect(fillOrder(b, new Set(['c']), 'file', s)).toEqual(['b', 'a'])
    expect(fillOrder(b, new Set(), 'taken', s)).toEqual(['c', 'a', 'b'])
  })

  it('maps the kit sorts to the product sorts', () => {
    expect(GALLERY_SORT).toEqual({
      added: 'added',
      taken: 'captured',
      file: 'name',
    })
  })
})

describe('sortFromLabel', () => {
  it('reads the chip, added without one', () => {
    expect(sortFromLabel('Sort: Date taken', TRAY_SORTS)).toBe('taken')
    expect(sortFromLabel('Sort: File name', TRAY_SORTS)).toBe('file')
    expect(sortFromLabel('Sort: Added order', TRAY_SORTS)).toBe('added')
    expect(sortFromLabel('Date taken', TRAY_SORTS)).toBe('taken')
    expect(sortFromLabel(null, TRAY_SORTS)).toBe('added')
    expect(sortFromLabel('Sort: Size', TRAY_SORTS)).toBe('added')
  })
})

describe('nextSpreadFrame', () => {
  it('walks the photo frames of the spreads and wraps', () => {
    const b = book()
    const first = nextSpreadFrame(b, 'a', null)
    expect(first).toEqual({ spreadId: 's1', frameId: 'f1' })
    const second = nextSpreadFrame(b, 'a', first)
    expect(second).toEqual({ spreadId: 's2', frameId: 'f2' })
    expect(nextSpreadFrame(b, 'a', second)).toEqual(first)
    expect(nextSpreadFrame(b, 'a', { spreadId: 's2', frameId: 'f3' })).toEqual(
      first,
    )
  })

  it('has nowhere to go for a photo off the spreads', () => {
    const onCover = applyBookOp(book(), { type: 'setCoverPhoto', assetId: 'b' })
    expect(nextSpreadFrame(onCover, 'b', null)).toBeNull()
    expect(nextSpreadFrame(onCover, 'c', null)).toBeNull()
  })
})

describe('fillOff', () => {
  it('names why the fill does nothing', () => {
    expect(fillOff(0, 0)).toBe('Every photo is placed')
    expect(fillOff(3, 0)).toBe('No empty frames in the book')
    expect(fillOff(3, 1)).toBeNull()
  })
})
