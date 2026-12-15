import { describe, expect, it } from 'vitest'
import type { Book } from '../../core'
import { defaultCover } from '../../core/cover'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'
import { previewOf } from './previewBook'

const JUNE_2026 = Date.UTC(2026, 5, 1)

function lakeTrip(withCover = true): Book {
  const cover = defaultCover('Lake trip')
  return makeBook({
    id: 'lake',
    title: 'Lake trip',
    settings: { trim: { widthMm: 280, heightMm: 210 }, pageColor: '#fbf7ef' },
    assets: { here: { widthPx: 4000, heightPx: 3000 }, there: {} },
    gallery: ['here', 'there'],
    cover: withCover
      ? { ...cover, front: { ...cover.front, assetId: 'here' } }
      : cover,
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

describe('previewOf', () => {
  it('makes the live book the kit’s Book: the entry the site would write, its spreads and the cover’s picture', () => {
    const data = previewOf(
      lakeTrip(),
      { author: 'Nora Vale' },
      { url: 'blob:cover', widthPx: 4000, heightPx: 3000 },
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
    const bare = previewOf(lakeTrip(false), {}, undefined, JUNE_2026)
    expect(bare.entry.cover).toBeNull()
    expect(bare.entry.design).toBe('type')
    expect(bare.book.cover.photoId).toBe('')
    expect(bare.photosById).toEqual({})
    const waiting = previewOf(lakeTrip(), {}, undefined, JUNE_2026)
    expect(waiting.entry.cover).toBeNull()
    expect(waiting.photosById).toEqual({})
    // a url with no Front photo on the book is not a cover
    const stray = previewOf(
      lakeTrip(false),
      {},
      { url: 'blob:x', widthPx: 1, heightPx: 1 },
      JUNE_2026,
    )
    expect(stray.entry.cover).toBeNull()
  })

  it('lists a portrait cover by its long edge and an asset of no size as a square', () => {
    const tall = previewOf(
      lakeTrip(),
      {},
      { url: 'blob:tall', widthPx: 3000, heightPx: 4000 },
      JUNE_2026,
    )
    expect(tall.entry.cover?.srcset).toBe('blob:tall 1200w')
    const none = previewOf(
      lakeTrip(),
      {},
      { url: 'blob:none', widthPx: 0, heightPx: 0 },
      JUNE_2026,
    )
    expect(none.entry.cover).toEqual({
      src: 'blob:none',
      srcset: 'blob:none 1600w',
      w: 1,
      h: 1,
    })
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
