import { describe, expect, it } from 'vitest'
import { applyBookOp, planFillBook } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { TRAY_SORTS } from '../../kitFrame'
import {
  fillOff,
  fillPages,
  fillOrder,
  firstFillPhoto,
  nextSpreadFrame,
  photoRatio,
  spreadPlacedIds,
  trayFileName,
  trayPhotoKeeper,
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
    expect([...spreadPlacedIds(onCover.spreads)]).toEqual(['a'])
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
      spreadPlacedIds(b.spreads),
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
        src: '',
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

/** A book of `count` photos `p0`…, each with its own asset record; `p1` placed. */
const bigBook = (count: number) => {
  const gallery = Array.from({ length: count }, (_, i) => `p${String(i)}`)
  return makeBook({
    assets: Object.fromEntries(
      gallery.map((id) => [id, { widthPx: 300, heightPx: 200 }]),
    ),
    gallery,
    spreads: [
      makeSpread({
        id: 's1',
        frames: [makeFrame({ id: 'f1', assetId: 'p1' })],
      }),
    ],
  })
}

/** `source()` that counts the photos it is asked to name (one per photo derived). */
const counted = () => {
  const asked: string[] = []
  return {
    asked,
    source: source({
      name: (id) => {
        asked.push(id)
        return `${id}.jpg`
      },
    }),
  }
}

describe('trayPhotoKeeper', () => {
  it('a record patched among 8,000 photos: that entry alone is derived, every other is the same object', () => {
    const keep = trayPhotoKeeper()
    const b = bigBook(8000)
    const { asked, source: s } = counted()
    const before = keep(b, spreadPlacedIds(b.spreads), s)
    asked.length = 0
    const patched = {
      ...b,
      assets: { ...b.assets, p4321: { widthPx: 200, heightPx: 300 } },
    }
    const after = keep(patched, spreadPlacedIds(patched.spreads), s)
    expect(asked).toEqual(['p4321'])
    expect(after).not.toBe(before)
    const fresh = after.filter((p, i) => p !== before[i]).map((p) => p.id)
    expect(fresh).toEqual(['p4321'])
    expect(after[4321]?.ratio).toBeCloseTo(2 / 3)
    // the same as the whole list made again
    expect(after).toEqual(
      trayPhotos(patched, spreadPlacedIds(patched.spreads), s),
    )
  })

  it('nothing changed: the same list, no photo read', () => {
    const keep = trayPhotoKeeper()
    const b = bigBook(50)
    const { asked, source: s } = counted()
    const before = keep(b, spreadPlacedIds(b.spreads), s)
    asked.length = 0
    expect(keep(b, spreadPlacedIds(b.spreads), s)).toBe(before)
    expect(asked).toEqual([])
  })

  it('photos read in: the kept entries stay, the new ones are added', () => {
    const keep = trayPhotoKeeper()
    const all = bigBook(10)
    const part = { ...all, gallery: all.gallery.slice(0, 6) }
    const { asked, source: s } = counted()
    const before = keep(part, spreadPlacedIds(part.spreads), s)
    asked.length = 0
    const after = keep(all, spreadPlacedIds(all.spreads), s)
    expect(asked).toEqual(['p6', 'p7', 'p8', 'p9'])
    expect(after.slice(0, 6)).toEqual(before)
    expect(after.slice(0, 6).every((p, i) => p === before[i])).toBe(true)
    expect(after.map((p) => p.id)).toEqual(all.gallery)
  })

  it('a photo placed or removed in the middle: its mark and the order follow, the rest kept', () => {
    const keep = trayPhotoKeeper()
    const b = bigBook(5)
    const s = source()
    const before = keep(b, spreadPlacedIds(b.spreads), s)
    const placedToo = keep(b, new Set(['p1', 'p3']), s)
    expect(placedToo.map((p) => p.placed)).toEqual([
      false,
      true,
      false,
      true,
      false,
    ])
    expect(
      placedToo.filter((p, i) => p !== before[i]).map((p) => p.id),
    ).toEqual(['p3'])
    const removed = { ...b, gallery: ['p0', 'p1', 'p3', 'p4'] }
    const after = keep(removed, new Set(['p1', 'p3']), s)
    expect(after.map((p) => p.id)).toEqual(['p0', 'p1', 'p3', 'p4'])
    expect(after[2]).toBe(placedToo[3])
    // the removed photo is forgotten: back in, it is made again
    const back = keep(b, new Set(['p1', 'p3']), s)
    expect(back[2]).not.toBe(placedToo[2])
    expect(back[2]).toEqual(placedToo[2])
    // the photos still in the gallery were not forgotten with it
    expect(back[0]).toBe(after[0])
  })

  it('a gallery that loses its last photo is the shorter list', () => {
    const keep = trayPhotoKeeper()
    const b = bigBook(4)
    const s = source()
    const before = keep(b, new Set(), s)
    const after = keep({ ...b, gallery: b.gallery.slice(0, 3) }, new Set(), s)
    expect(after.map((p) => p.id)).toEqual(['p0', 'p1', 'p2'])
    expect(after.every((p, i) => p === before[i])).toBe(true)
  })

  it('a record made again with the same fields keeps its entry', () => {
    const keep = trayPhotoKeeper()
    const b = bigBook(4)
    const s = source()
    const before = keep(b, new Set(), s)
    const again = { ...b, assets: { ...b.assets, p2: { ...b.assets.p2 } } }
    expect(keep(again, new Set(), s)).toBe(before)
  })

  it('a new name, a new description or a new time alone makes that entry again', () => {
    const keep = trayPhotoKeeper()
    const b = makeBook({
      assets: { a: { meta: { title: 'Wing' } }, b: {} },
      gallery: ['a', 'b'],
    })
    const before = keep(b, new Set(), source())
    const named = keep(
      b,
      new Set(),
      source({
        name: (id) => (id === 'a' ? 'renamed.jpg' : (NAMES[id] ?? id)),
      }),
    )
    expect(named[0]?.file).toBe('renamed.jpg')
    expect(named[0]?.alt).toBe('Wing')
    expect(named[1]).toBe(before[1])
    const s = source()
    keep(b, new Set(), s)
    const retitled = {
      ...b,
      assets: { ...b.assets, a: { meta: { title: 'Tail' } } },
    }
    expect(keep(retitled, new Set(), s)[0]?.alt).toBe('Tail')
    const timed = keep(
      retitled,
      new Set(),
      source({ timeMs: (id) => (id === 'a' ? 5 : null) }),
    )
    expect(timed[0]?.taken).toBe(5)
    expect(timed[0]?.alt).toBe('Tail')
  })

  it('another source that reads the same: each photo is only checked, none made again', () => {
    const keep = trayPhotoKeeper()
    const b = bigBook(4)
    const timeMs = (id: string) => (id === 'p0' ? 7 : null)
    const before = keep(b, new Set(), source({ timeMs }))
    let reads = 0
    const assets = {}
    for (const [id, asset] of Object.entries(b.assets))
      Object.defineProperty(assets, id, {
        enumerable: true,
        get: () => {
          reads += 1
          return asset
        },
      })
    expect(keep({ ...b, assets }, new Set(), source({ timeMs }))).toBe(before)
    // one read of each record, to see it is the one kept; making a photo reads it twice more
    expect(reads).toBe(4)
  })

  it('a changed entry with no photo taken out does not walk the gallery to forget one', () => {
    const keep = trayPhotoKeeper()
    const b = bigBook(4)
    const s = source()
    keep(b, new Set(), s)
    let walks = 0
    const gallery = [...b.gallery]
    Object.defineProperty(gallery, Symbol.iterator, {
      value: () => {
        walks += 1
        return Array.prototype[Symbol.iterator].call(b.gallery)
      },
    })
    const patched = {
      ...b,
      gallery,
      assets: { ...b.assets, p1: { widthPx: 200, heightPx: 300 } },
    }
    expect(keep(patched, new Set(), s)[1]?.ratio).toBeCloseTo(2 / 3)
    expect(walks).toBe(0)
  })

  it('another source reads every photo again and keeps those that read the same', () => {
    const keep = trayPhotoKeeper()
    const b = bigBook(4)
    const before = keep(b, new Set(), source())
    expect(keep(b, new Set(), source())).toBe(before)
    const after = keep(b, new Set(), source({ lowRes: (id) => id === 'p2' }))
    expect(after.filter((p, i) => p !== before[i]).map((p) => p.id)).toEqual([
      'p2',
    ])
    expect(after[2]?.lowRes).toBe(true)
  })

  it('a stamped source: a new stamp alone reads that photo again under the same source, the rest kept unread', () => {
    const keep = trayPhotoKeeper()
    const b = bigBook(6)
    // the session meta the source reads names and times from: a landed size or name swaps one record
    const meta = new Map(
      b.gallery.map((id) => [id, { name: `${id}.jpg`, timeMs: 1 }]),
    )
    const asked: string[] = []
    const s = source({
      name: (id) => {
        asked.push(id)
        return meta.get(id)?.name ?? id
      },
      timeMs: (id) => meta.get(id)?.timeMs ?? null,
      stamp: (id) => meta.get(id),
    })
    const before = keep(b, new Set(), s)
    asked.length = 0
    expect(keep(b, new Set(), s)).toBe(before)
    expect(asked).toEqual([])
    meta.set('p3', { name: 'renamed.jpg', timeMs: 9 })
    const after = keep(b, new Set(), s)
    expect(asked).toContain('p3')
    expect(asked.every((id) => id === 'p3')).toBe(true)
    expect(after[3]).toMatchObject({ file: 'renamed.jpg', taken: 9 })
    expect(after.filter((p, i) => p !== before[i]).map((p) => p.id)).toEqual([
      'p3',
    ])
    // a new stamp that reads the same keeps the entry, and the stamp is kept with it
    meta.set('p3', { name: 'renamed.jpg', timeMs: 9 })
    asked.length = 0
    expect(keep(b, new Set(), s)).toBe(after)
    expect(asked).toEqual(['p3'])
    asked.length = 0
    expect(keep(b, new Set(), s)).toBe(after)
    expect(asked).toEqual([])
  })
})

describe('firstFillPhoto', () => {
  it('the first of the fill order in added order, null when none', () => {
    const b = book()
    const placed = spreadPlacedIds(b.spreads)
    expect(firstFillPhoto(b, placed, source())).toBe(
      fillOrder(b, placed, 'added', source())[0],
    )
    expect(
      firstFillPhoto(b, placed, source({ missing: (id) => id === 'b' })),
    ).toBe('c')
    expect(firstFillPhoto(b, new Set(['a', 'b', 'c']), source())).toBeNull()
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
  it('is off with every photo placed', () => {
    expect(fillOff(book(), null)).toBe('Every photo is placed')
  })

  it('places into an empty frame', () => {
    expect(fillOff(book(), 'b')).toBeNull()
  })

  it('is off with no empty frame, also while pages could still be added', () => {
    const b = full()
    // the book has room for a new spread: a fill up to the page limit would place `b` there
    expect(planFillBook(b, ['b'], 999).onNewSpreads).toBe(1)
    expect(fillOff(b, 'b')).toBe('No empty frames in the book')
  })
})

describe('fillPages', () => {
  it('is the pages the book has: a fill within it adds no spread', () => {
    const b = makeBook({
      assets: { a: {}, b: {}, c: {} },
      gallery: ['a', 'b', 'c'],
      spreads: [makeSpread({ frames: [makeFrame({ assetId: 'a' })] })],
    })
    expect(fillPages(b)).toBe(planFillBook(b, [], 999).pagesBefore)
    const filled = applyBookOp(b, {
      type: 'fillBook',
      assetIds: ['b', 'c'],
      templates: [],
      maxPages: fillPages(b),
    })
    expect(filled.spreads).toHaveLength(b.spreads.length)
  })
})
