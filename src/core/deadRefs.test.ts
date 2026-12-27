import { describe, expect, it } from 'vitest'
import {
  deadAssetIds,
  dropDeadAssetRefs,
  emptiedOnLoad,
  noteEmptiedOnLoad,
  parseBook,
  serializeBook,
  type Book,
} from './index'
import { makeBook, makeFrame, makeSpread } from './testing/fixtures'

function opened(parsed: ReturnType<typeof parseBook>): Book {
  if (!parsed.ok) {
    throw new Error(`book did not open: ${parsed.code}`)
  }
  return parsed.book
}

const CROP = { zoom: 1.5, center: { x: 0.4, y: 0.6 } }

/**
 * A book saved by the bug: a frame, a local copy, the cover and an endpaper
 * still show photos that left `assets`; one live photo and a text frame stay.
 */
function damagedBook(): Book {
  const base = makeBook({
    assets: { live: {} },
    gallery: ['live'],
    spreads: [
      makeSpread({
        id: 'spread-1',
        frames: [
          makeFrame({ id: 'dead', z: 0, assetId: 'gone-1', crop: CROP }),
          makeFrame({ id: 'kept', z: 1, assetId: 'live', crop: CROP }),
          makeFrame({ id: 'text', z: 2, kind: 'text' }),
        ],
        parentOverrides: {
          frames: [
            {
              ...makeFrame({ id: 'copy', z: 3, assetId: 'gone-2' }),
              overridesId: 'm1',
            },
          ],
        },
      }),
    ],
  })
  return {
    ...base,
    cover: {
      ...base.cover,
      front: { ...base.cover.front, assetId: 'gone-1', crop: CROP },
    },
    endpapers: { ...base.endpapers, back: { assetId: 'gone-3' } },
  }
}

describe('dropDeadAssetRefs', () => {
  it('returns the same book when every photo is held', () => {
    const book = makeBook({
      assets: { a: {} },
      gallery: ['a'],
      spreads: [makeSpread({ frames: [makeFrame({ assetId: 'a' })] })],
    })
    expect(dropDeadAssetRefs(book)).toEqual({ book, emptied: 0 })
    expect(dropDeadAssetRefs(book).book).toBe(book)
  })

  it('empties frames, local copies, cover and endpapers of dead photos only', () => {
    const damaged = damagedBook()
    expect([...deadAssetIds(damaged)].sort()).toEqual([
      'gone-1',
      'gone-2',
      'gone-3',
    ])
    const { book, emptied } = dropDeadAssetRefs(damaged)
    expect(emptied).toBe(3)
    const spread = book.spreads[0]
    const dead = spread?.frames.find((f) => f.id === 'dead')
    expect(dead?.assetId).toBeUndefined()
    expect(dead?.crop).toBeUndefined()
    expect(spread?.frames.find((f) => f.id === 'kept')).toEqual(
      damaged.spreads[0]?.frames[1],
    )
    expect(spread?.frames[2]).toBe(damaged.spreads[0]?.frames[2])
    expect(spread?.parentOverrides?.frames?.[0]?.assetId).toBeUndefined()
    expect(book.cover.front).toEqual({ text: damaged.cover.front.text })
    expect(book.cover.back).toBe(damaged.cover.back)
    expect(book.endpapers.back).toEqual({})
    expect(book.endpapers.front).toBe(damaged.endpapers.front)
    expect(deadAssetIds(book).size).toBe(0)
  })
})

describe('a book saved with dead photos', () => {
  it('opens with them emptied and the count noted', () => {
    const parsed = parseBook(JSON.parse(JSON.stringify(damagedBook())))
    expect(parsed).toMatchObject({ ok: true, emptied: 3 })
    const book = opened(parsed)
    expect(emptiedOnLoad(book)).toBe(3)
    expect(book).toEqual(dropDeadAssetRefs(damagedBook()).book)
    expect(book.gallery).toEqual(['live'])
  })

  it('still refuses every other violation', () => {
    const parsed = parseBook({ ...damagedBook(), gallery: [] })
    expect(parsed).toMatchObject({
      ok: false,
      code: 'invariant',
      violation: { code: 'placed-not-in-gallery', assetId: 'live' },
    })
  })

  it('a clean book reports nothing', () => {
    const parsed = parseBook(makeBook())
    expect('emptied' in parsed).toBe(false)
    expect(emptiedOnLoad(opened(parsed))).toBe(0)
  })

  it('is never written with them', () => {
    const written = serializeBook(damagedBook()) as Book
    expect(deadAssetIds(written).size).toBe(0)
    expect(parseBook(written)).toMatchObject({ ok: true })
    expect('emptied' in parseBook(written)).toBe(false)
  })

  it('noteEmptiedOnLoad ignores a clean count', () => {
    const book = makeBook()
    noteEmptiedOnLoad(book, 0)
    expect(emptiedOnLoad(book)).toBe(0)
    noteEmptiedOnLoad(book, 2)
    expect(emptiedOnLoad(book)).toBe(2)
  })
})
