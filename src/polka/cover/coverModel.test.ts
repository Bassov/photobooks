import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyBookOp,
  BARE_PLATE_RATIO,
  genericPrintProfile,
  stampOn,
  type Book,
  type CoverStyle,
} from '../../core'
import { makeBookWithAsset } from '../../core/testing/fixtures'
import type { CoverPicture } from './coverModel'

// a fresh module each test: its tables and helpers are built inside the test
let model: typeof import('./coverModel')
beforeEach(async () => {
  vi.resetModules()
  model = await import('./coverModel')
})
const coverOf = (b: Book, picture: CoverPicture) => model.coverOf(b, picture)
const measureOf = (b: Book) => model.measureOf(b)

const SHOWN: CoverPicture = { src: 'blob:cover', missing: false }

type Asset = Book['assets'][string]

/** A 280 × 210 book of `pages` pages; its front holds `asset-1` (3000 × 2000 unless `asset` says) when `photo`. */
function book(
  options: { pages?: number; photo?: boolean; asset?: Asset } = {},
): Book {
  const { pages = 110, photo = true, asset } = options
  let b = makeBookWithAsset('asset-1')
  b = {
    ...b,
    assets: {
      'asset-1': { widthPx: 3000, heightPx: 2000, ...asset },
      // a key no front names: a book with no photo never reads it
      undefined: { widthPx: 100, heightPx: 400 },
    },
  }
  b = applyBookOp(b, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  b = applyBookOp(b, { type: 'setPageCount', pages })
  return photo
    ? applyBookOp(b, { type: 'setCoverPhoto', assetId: 'asset-1' })
    : b
}

const setCoverStyle = (b: Book, patch: Partial<CoverStyle>) =>
  applyBookOp(b, { type: 'setCoverStyle', patch })

const setCoverCrop = (b: Book, crop: ReturnType<typeof scaled>) =>
  applyBookOp(b, { type: 'setCoverCrop', crop })

/** The book's centred crop, each of its numbers times `k` (its zoom; the centre is moved back). */
function scaled(b: Book, k: number) {
  const crop = b.cover.front.crop
  if (crop === undefined) throw new Error('no crop')
  const times = Object.fromEntries(
    Object.entries(crop).map(([key, v]) => [
      key,
      typeof v === 'number' ? v * k : v,
    ]),
  ) as typeof crop
  return times
}

describe('wordOf', () => {
  it('saves each of the bar’s designs as the book’s word, read back as the same letter', () => {
    const words = (['A', 'B', 'C', 'D'] as const).map((l) => model.wordOf(l))
    expect(words).toEqual(['photo', 'cloth-photo', 'type', 'band'])
    for (const [i, design] of words.entries()) {
      const b = setCoverStyle(book(), { design })
      expect(coverOf(b, SHOWN).design).toBe('ABCD'[i])
    }
  })
})

describe('coverOf', () => {
  it('reads a book with no photo as Type only, the bare place, the cloth and its stamp', () => {
    const b = book({ photo: false })
    const cover = coverOf(b, { src: undefined, missing: false })
    expect(cover.design).toBe('C')
    expect(cover.photoState).toBe('none')
    expect(cover.colour).toBe('#3e3c3b')
    expect(cover.ink).toBe(stampOn('#3e3c3b'))
    expect(cover.title).toBe(b.cover.front.text)
    expect(cover.back).toBe(b.cover.back.text)
    expect(cover.spine).toBe(b.cover.spine.text)
    expect(cover.font).toBe('Lora Italic')
    expect(cover.photo.src).toBe('')
    expect(cover.photo.ratio).toBe(BARE_PLATE_RATIO)
    expect(cover.photo.focus).toEqual({ x: 0.5, y: 0.5 })
    expect(cover.crop).toBeUndefined()
  })

  it('reads a front photo as Photo all over: its picture, ratio, focus and no crop as placed', () => {
    const cover = coverOf(book(), SHOWN)
    expect(cover.design).toBe('A')
    expect(cover.photoState).toBeUndefined()
    expect(cover.photo).toEqual({
      id: 'asset-1',
      src: 'blob:cover',
      alt: '',
      focus: { x: 0.5, y: 0.5 },
      ratio: 1.5,
      onPhoto: 'white',
    })
    expect(cover.crop).toBeUndefined()
  })

  it('turns the ratio of a photo its EXIF stands sideways (5–8)', () => {
    const ratio = (orientation: number) =>
      coverOf(book({ asset: { orientation } }), SHOWN).photo.ratio
    expect(ratio(5)).toBe(2 / 3)
    expect(ratio(8)).toBe(2 / 3)
    expect(ratio(4)).toBe(1.5)
  })

  it('gives a bare plate ratio while the photo has no size', () => {
    const ratio = (asset: Asset) => coverOf(book({ asset }), SHOWN).photo.ratio
    expect(ratio({ widthPx: 0 })).toBe(BARE_PLATE_RATIO)
    expect(ratio({ heightPx: 0 })).toBe(BARE_PLATE_RATIO)
    expect(ratio({ widthPx: 1, heightPx: 1 })).toBe(1)
  })

  it('reads a front whose file is gone as the missing place', () => {
    const cover = coverOf(book(), { src: undefined, missing: true })
    expect(cover.photoState).toBe('missing')
  })

  it('reads the saved design word as the kit letter and the title font as its face', () => {
    let b = setCoverStyle(book(), { design: 'band', titleFont: 'sans' })
    expect(coverOf(b, SHOWN).design).toBe('D')
    expect(coverOf(b, SHOWN).font).toBe('Inter')
    b = setCoverStyle(b, { design: 'cloth-photo', titleFont: 'serif' })
    expect(coverOf(b, SHOWN).design).toBe('B')
    expect(coverOf(b, SHOWN).font).toBe('Lora')
  })

  it('gives a zoomed or turned crop as the kit crop in % about the middle', () => {
    const b = book()
    const turned = setCoverCrop(b, { ...scaled(b, 1), quarterTurns: 1 })
    expect(Object.values(coverOf(turned, SHOWN).crop ?? {})).toEqual([
      100, 0, 0, 1,
    ])
    // 3:2 on 4:3 at 200 %: the window is 4/9 × 1/2 of the photo; its middle at (0.375, 0.625)
    const zoomed = setCoverCrop(b, {
      ...scaled(b, 2),
      center: { x: 0.375, y: 0.625 },
    })
    const cover = coverOf(zoomed, SHOWN)
    expect(cover.photo.focus).toEqual({ x: 0.5, y: 0.5 })
    const [zoom, x, y, turn] = Object.values(cover.crop ?? {})
    expect(zoom).toBe(200)
    expect(x).toBeCloseTo(0.125 / (4 / 9), 12)
    expect(y).toBeCloseTo(-0.125 / 0.5, 12)
    expect(turn).toBe(0)
  })

  it('gives a photo moved at 100 % as a kit crop, and one as placed as none', () => {
    const b = book()
    // 3:2 on 4:3: 8/9 of the width shows; the middle can go 1/18 either way
    const moved = setCoverCrop(b, {
      ...scaled(b, 1),
      center: { x: 0.25, y: 0.5 },
    })
    const [zoom, x, y] = Object.values(coverOf(moved, SHOWN).crop ?? {})
    expect(zoom).toBe(100)
    expect(x).toBeCloseTo((0.5 - 4 / 9) / (8 / 9), 12)
    expect(y).toBe(0)
    expect(coverOf(b, SHOWN).crop).toBeUndefined()
  })

  it('reads the front box as the trim', () => {
    expect(model.trimOf(book())).toEqual({
      x: 0,
      y: 0,
      width: 280,
      height: 210,
    })
  })
})

describe('measureOf', () => {
  it('measures the Generic 280 × 210 book of 110 pages: spine 30 mm, safe 5 mm, hinge 8 mm', () => {
    expect(measureOf(book())).toEqual({
      page: { w: 280, h: 210 },
      spineMm: 30,
      safe: { side: 5, hinge: 8 },
      note: 'Spine 30 mm for 110 pages',
    })
    expect(measureOf(book({ pages: 120 })).note).toBe(
      'Spine 32 mm for 120 pages',
    )
  })

  it('says the table mm of a shop that sets its spine by a table', () => {
    const generic = genericPrintProfile()
    const table = {
      ...generic,
      id: 'table-shop',
      name: 'Table shop',
      spine: {
        ...generic.spine,
        width: {
          kind: 'table' as const,
          rows: [
            { maxPages: 100, widthMm: 17.25 },
            { maxPages: 200, widthMm: 22.5 },
          ],
        },
      },
    }
    const b = {
      ...book(),
      printProfile: { id: 'table-shop', overrides: {}, snapshot: table },
    }
    expect(measureOf(b).note).toBe('Spine 22.5 mm for 110 pages')
    expect(measureOf(b).spineMm).toBe(22.5)
  })
})
