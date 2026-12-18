import { describe, expect, it } from 'vitest'
import { applyBookOp, planFillBook } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { TRAY_SORTS } from '../../kitFrame'
import {
  fillOff,
  fillOrder,
  nextSpreadFrame,
  photoRatio,
  spreadPlacedIds,
  trayFileName,
  trayPhotos,
  traySortIn,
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
      wide: { widthPx: 300 },
      five: { widthPx: 300, heightPx: 200, orientation: 5 },
      four: { widthPx: 300, heightPx: 200, orientation: 4 },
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
    expect(photoRatio(book(), 'five')).toBeCloseTo(2 / 3)
    expect(photoRatio(book(), 'four')).toBe(1.5)
    expect(photoRatio(book(), 'c')).toBe(1.5)
    expect(photoRatio(book(), 'wide')).toBe(1.5)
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

  it('M305: a photo with a description says it; the tip stays the file name', () => {
    const b = makeBook({
      assets: { a: { meta: { title: 'Red airplane wingtip' } }, b: {} },
      gallery: ['a', 'b'],
    })
    const photos = trayPhotos(b, new Set(), source())
    expect(photos.map((p) => [p.file, p.alt])).toEqual([
      ['c.jpg', 'Red airplane wingtip'],
      ['a.jpg', 'a.jpg'],
    ])
  })
})

describe('trayFileName', () => {
  const named = () =>
    makeBook({
      assets: {
        'sample-01': { relativePath: '01.webp' },
        deep: { relativePath: 'trip/day 2/IMG_7.jpg' },
        bare: {},
        blank: { relativePath: '' },
      },
    })

  it('M324: says the session name once known, queued or landed', () => {
    expect(trayFileName(named(), 'sample-01', 'later.webp')).toBe('later.webp')
  })

  it('M324: before the name is known, says the file of the path, never the id', () => {
    expect(trayFileName(named(), 'sample-01', undefined)).toBe('01.webp')
    expect(trayFileName(named(), 'sample-01', '')).toBe('01.webp')
    expect(trayFileName(named(), 'deep', undefined)).toBe('IMG_7.jpg')
  })

  it('falls back to the id only with neither a name nor a path', () => {
    expect(trayFileName(named(), 'bare', undefined)).toBe('bare')
    expect(trayFileName(named(), 'blank', '')).toBe('blank')
    expect(trayFileName(named(), 'gone', undefined)).toBe('gone')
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
})

describe('traySortIn', () => {
  const chip = (label: string) => {
    const root = document.createElement('div')
    const button = document.createElement('button')
    button.setAttribute('aria-label', label)
    root.append(document.createElement('span'), button)
    return root
  }

  it('reads the chip, added without one', () => {
    expect(traySortIn(chip('Sort: Date taken'), TRAY_SORTS)).toBe('taken')
    expect(traySortIn(chip('Sort: File name'), TRAY_SORTS)).toBe('file')
    expect(traySortIn(chip('Sort: Added order'), TRAY_SORTS)).toBe('added')
    expect(traySortIn(chip('Sort: Size'), TRAY_SORTS)).toBe('added')
    expect(traySortIn(document.createElement('div'), TRAY_SORTS)).toBe('added')
  })
})

describe('nextSpreadFrame', () => {
  const none = { spreadId: null, frameId: null }
  const three = () =>
    makeBook({
      assets: { a: {} },
      gallery: ['a'],
      spreads: [
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({ id: 'f1', assetId: 'a' }),
            makeFrame({ id: 'f2', assetId: 'a' }),
          ],
        }),
        makeSpread({
          id: 's2',
          frames: [makeFrame({ id: 'f3', assetId: 'a' })],
        }),
      ],
    })

  it('walks the photo frames of the spreads and wraps', () => {
    const b = book()
    const first = nextSpreadFrame(b, 'a', none)
    expect(first).toEqual({ spreadId: 's1', frameId: 'f1' })
    const second = nextSpreadFrame(b, 'a', { spreadId: 's1', frameId: 'f1' })
    expect(second).toEqual({ spreadId: 's2', frameId: 'f2' })
    expect(nextSpreadFrame(b, 'a', { spreadId: 's2', frameId: 'f2' })).toEqual(
      first,
    )
    expect(nextSpreadFrame(b, 'a', { spreadId: 's2', frameId: 'f3' })).toEqual(
      first,
    )
  })

  it('needs both the spread and the frame to know where it stands', () => {
    const b = three()
    expect(nextSpreadFrame(b, 'a', none)).toEqual({
      spreadId: 's1',
      frameId: 'f1',
    })
    expect(nextSpreadFrame(b, 'a', { spreadId: 's1', frameId: 'f2' })).toEqual({
      spreadId: 's2',
      frameId: 'f3',
    })
    // a frame id of another spread, a spread with no such frame: from the first
    expect(nextSpreadFrame(b, 'a', { spreadId: 's9', frameId: 'f2' })).toEqual({
      spreadId: 's1',
      frameId: 'f1',
    })
    expect(nextSpreadFrame(b, 'a', { spreadId: 's1', frameId: 'f9' })).toEqual({
      spreadId: 's1',
      frameId: 'f1',
    })
  })

  it('has nowhere to go for a photo off the spreads', () => {
    const onCover = applyBookOp(book(), { type: 'setCoverPhoto', assetId: 'b' })
    expect(nextSpreadFrame(onCover, 'b', none)).toBeNull()
    expect(nextSpreadFrame(onCover, 'c', none)).toBeNull()
  })
})

describe('fillOff', () => {
  const full = () =>
    makeBook({
      assets: { a: {}, b: {} },
      gallery: ['a', 'b'],
      spreads: [makeSpread({ frames: [makeFrame({ assetId: 'a' })] })],
    })
  const pages = (b: ReturnType<typeof full>) =>
    planFillBook(b, [], 999).pagesBefore

  it('is off with every photo placed', () => {
    expect(fillOff(book(), [], 999)).toBe('Every photo is placed')
  })

  it('places into an empty frame, even with no room for a spread', () => {
    const b = book()
    expect(fillOff(b, ['b'], 999)).toBeNull()
    expect(fillOff(b, ['b'], pages(b))).toBeNull()
  })

  it('places on a new spread while the book has room, off without it', () => {
    const b = full()
    expect(fillOff(b, ['b'], 999)).toBeNull()
    expect(fillOff(b, ['b'], pages(b))).toBe('No empty frames in the book')
  })
})
