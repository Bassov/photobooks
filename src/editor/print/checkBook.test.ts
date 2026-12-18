import { describe, expect, it, vi } from 'vitest'
import {
  genericPrintProfile,
  preflight,
  type Asset,
  type Book,
} from '../../core'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'

const store = vi.hoisted(() => ({
  book: null as Book | null,
  sizes: new Map<string, { widthPx: number; heightPx: number }>(),
}))
vi.mock('../bookStore', () => ({
  getBookStoreSnapshot: () => ({ book: store.book }),
  getAssetPixelSizeSnapshot: (id: string) => store.sizes.get(id),
}))

const { openBookForCheck, withPixelSizes } = await import('./checkBook')

/** A folder scan's record: where the file is, no pixel size. */
const scanned = (name: string): Asset => ({
  sourceRootId: 'root-1',
  relativePath: `Trip/${name}`,
  byteSize: 1000,
  mtimeMs: 1,
})

/** `low` placed in a 100 mm frame on page 2; `big` known by its record; `loose` in the gallery only. */
function folderBook(): Book {
  return makeBook({
    settings: { trim: { widthMm: 200, heightMm: 200 }, bleedMm: 3 },
    assets: {
      low: scanned('low.png'),
      big: { ...scanned('big.png'), widthPx: 6000, heightPx: 4000 },
      loose: scanned('loose.png'),
    },
    gallery: ['low', 'big', 'loose'],
    spreads: [
      makeSpread({ id: 's0', frames: [] }),
      makeSpread({
        id: 's1',
        frames: [
          makeFrame({
            id: 'f-low',
            rect: { x: 50, y: 50, width: 100, height: 100 },
            assetId: 'low',
            crop: { zoom: 1, center: { x: 0.5, y: 0.5 } },
          }),
        ],
      }),
    ],
  })
}

describe('withPixelSizes (round 98 M294)', () => {
  it('gives each asset the size the editor knows and keeps the rest of its record', () => {
    const book = folderBook()
    const sized = withPixelSizes(book, (id) =>
      id === 'low' ? { widthPx: 300, heightPx: 300 } : undefined,
    )
    expect(sized.assets.low).toStrictEqual({
      ...scanned('low.png'),
      widthPx: 300,
      heightPx: 300,
    })
    expect(sized.assets.big).toBe(book.assets.big)
    expect(sized.assets.loose).toBe(book.assets.loose)
    expect(sized.spreads).toBe(book.spreads)
    expect(book.assets.low).toStrictEqual(scanned('low.png'))
  })

  it('a decoded size another than the record’s wins (the tray reads it first)', () => {
    const sized = withPixelSizes(folderBook(), (id) =>
      id === 'big' ? { widthPx: 4000, heightPx: 6000 } : undefined,
    )
    expect(sized.assets.big).toMatchObject({ widthPx: 4000, heightPx: 6000 })
  })

  it('the book itself when nothing is new', () => {
    const book = folderBook()
    expect(withPixelSizes(book, () => undefined)).toBe(book)
    expect(
      withPixelSizes(book, (id) =>
        id === 'big' ? { widthPx: 6000, heightPx: 4000 } : undefined,
      ),
    ).toBe(book)
  })

  it('a size equal in width only is still new', () => {
    const sized = withPixelSizes(folderBook(), (id) =>
      id === 'big' ? { widthPx: 6000, heightPx: 3000 } : undefined,
    )
    expect(sized.assets.big).toMatchObject({ widthPx: 6000, heightPx: 3000 })
  })
})

describe('openBookForCheck', () => {
  it('the open book with the session’s sizes: the check finds the photo under 150 ppi', () => {
    store.book = folderBook()
    store.sizes = new Map([['low', { widthPx: 300, heightPx: 300 }]])
    const rules = (book: Book) =>
      preflight(book, genericPrintProfile()).map(({ rule, location }) => [
        rule,
        location.page,
      ])
    expect(rules(store.book)).not.toContainEqual(['dpi-below-min', 2])
    expect(rules(openBookForCheck())).toContainEqual(['dpi-below-min', 2])
  })
})
