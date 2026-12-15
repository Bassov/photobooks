import { describe, expect, it } from 'vitest'
import type { Book } from '../../core'
import { defaultCover } from '../../core/cover'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'
import { previewOf } from './previewBook'

const JUNE_2026 = Date.UTC(2026, 5, 1)

type Asset = Book['assets'][string]

function lakeTrip(
  front: string | null = 'here',
  here: Asset = { widthPx: 4000, heightPx: 3000 },
): Book {
  const cover = defaultCover('Lake trip')
  return makeBook({
    id: 'lake',
    title: 'Lake trip',
    settings: { trim: { widthMm: 280, heightMm: 210 }, pageColor: '#fbf7ef' },
    assets: { here, there: {} },
    gallery: ['here', 'there'],
    cover:
      front === null
        ? cover
        : { ...cover, front: { ...cover.front, assetId: front } },
    spreads: [
      makeSpread({ id: 'a', frames: [makeFrame({ assetId: 'here' })] }),
      makeSpread({
        id: 'b',
        frames: [
          makeFrame({ id: 'one', assetId: 'there' }),
          makeFrame({ id: 'two' }),
        ],
      }),
    ],
  })
}

const coverOf = (book: Book, url: string | undefined = 'blob:c') =>
  previewOf(book, {}, url, JUNE_2026).entry.cover

describe('previewOf', () => {
  it('makes the live book the kit’s Book: the entry the site would write, its spreads and the cover’s picture', () => {
    const data = previewOf(
      lakeTrip(),
      { author: 'Nora Vale' },
      'blob:cover',
      JUNE_2026,
    )
    expect(data.title).toBe('Lake trip')
    expect(data.author).toBe('Nora Vale')
    expect(data.entry).toMatchObject({
      id: 'lake',
      href: '',
      title: 'Lake trip',
      year: 2026,
      trimMm: { w: 280, h: 210 },
      paper: '#fbf7ef',
      design: 'photo',
      ink: data.entry.spine.ink,
      cover: {
        src: 'blob:cover',
        srcset: 'blob:cover 1600w',
        w: 4000,
        h: 3000,
      },
    })
    expect(data.book).toMatchObject({
      slug: 'lake',
      title: 'Lake trip',
      year: 2026,
      format: 'landscape',
      page: { w: 28, h: 21 },
    })
    expect(data.book.spreads.map((s) => [s.id, s.photoIds])).toEqual([
      ['a', ['here']],
      ['b', ['there']],
    ])
    expect(data.book.cover.photoId).toBe('lake-cover')
    const photo = data.photosById['lake-cover']
    expect(photo?.src).toEqual({ 1600: 'blob:cover' })
    expect(photo?.ratio).toBeCloseTo(4 / 3)
    expect(Object.keys(data.photosById)).toEqual(['lake-cover'])
  })

  it('keeps the plain cloth with no Front photo, or before its picture is there', () => {
    const bare = previewOf(lakeTrip(null), {}, 'blob:x', JUNE_2026)
    expect(bare.entry.cover).toBeNull()
    expect(bare.entry.design).toBe('type')
    expect(bare.book.cover.photoId).toBe('')
    expect(bare.photosById).toEqual({})
    const waiting = previewOf(lakeTrip(), {}, undefined, JUNE_2026)
    expect(waiting.entry.cover).toBeNull()
    expect(waiting.photosById).toEqual({})
  })

  it('lists a portrait cover by its long edge; an asset of no size, or none, is a square', () => {
    expect(
      coverOf(lakeTrip('here', { widthPx: 3000, heightPx: 4000 }))?.srcset,
    ).toBe('blob:c 1200w')
    const square = { src: 'blob:c', srcset: 'blob:c 1600w', w: 1, h: 1 }
    expect(coverOf(lakeTrip('here', {}))).toEqual(square)
    expect(coverOf(lakeTrip('here', { widthPx: -4, heightPx: 0 }))).toEqual(
      square,
    )
    expect(coverOf(lakeTrip('gone'))).toEqual(square)
  })

  it('names the author as the site does: the author, else the site’s title', () => {
    expect(
      previewOf(lakeTrip(), { title: 'Shelf' }, undefined, JUNE_2026).author,
    ).toBe('Shelf')
    expect(
      previewOf(
        lakeTrip(),
        { title: 'Shelf', author: '  Ann  ' },
        undefined,
        JUNE_2026,
      ).author,
    ).toBe('Ann')
  })
})
