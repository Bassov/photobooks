import { describe, expect, it, vi } from 'vitest'
import { sampleSiteInput } from '../../site/sampleSite'
import type { SiteBookData, SiteCatalogBook } from '../../site/siteInput'
import type { PhotosById } from '../kit'
import { sampleShelf } from '../model/sampleShelf'
import {
  bookJsonHref,
  faceWidth,
  fetchBookData,
  holdPlace,
  loadBookData,
  onHome,
  openedSpreads,
  placeId,
  placeOf,
  sampleBookAt,
} from './bookData'

function bookPage(id: string): SiteBookData {
  const input = sampleSiteInput(`?book=${id}`)
  if (input.kind !== 'book') throw new Error(`no ${id}`)
  return input
}

function shelfEntries(n: number): SiteCatalogBook[] {
  const input = sampleShelf(n, '')
  if (input.kind !== 'catalog') throw new Error('no catalog')
  return input.books
}

const HOME = 'https://nora.example/site/'
const ENTRY = { ...bookPage('sea').entry, href: 'books/4bd1c37bb40aa516/' }

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}

describe('the address of a book (fetchBook’s rule)', () => {
  it('is book.json in the book page’s directory, page-relative', () => {
    expect(bookJsonHref('books/4bd1c37bb40aa516/')).toBe(
      './books/4bd1c37bb40aa516/book.json',
    )
  })

  it('keeps a tampered href on the site: no scheme, no markup', () => {
    expect(bookJsonHref('javascript:alert(1)//')).toBe(
      './javascriptalert1//book.json',
    )
  })
})

describe('fetchBookData', () => {
  it('reads book.json beside the page and rebases its pictures onto the home', async () => {
    const data = bookPage('sea')
    const written: SiteBookData = {
      ...data,
      images: {
        'photo-a': {
          src: '../../assets/a.webp',
          srcset:
            '../../assets/a-480.webp 480w, ../../assets/a.webp 1600w, https://elsewhere.example/x.webp 3200w',
          w: 1600,
          h: 1067,
        },
      },
    }
    const get = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify(written))),
    )
    const got = await fetchBookData(ENTRY, HOME, get)
    expect(get).toHaveBeenCalledWith(
      'https://nora.example/site/books/4bd1c37bb40aa516/book.json',
    )
    expect(got.images['photo-a']).toEqual({
      src: '/site/assets/a.webp',
      srcset: '/site/assets/a-480.webp 480w, /site/assets/a.webp 1600w',
      w: 1600,
      h: 1067,
    })
    // the home's entry (its links read from the home), not the book page's
    expect(got.entry).toBe(ENTRY)
    expect(got.book).toEqual(data.book)
  })

  it('fails on a book.json that does not come', async () => {
    const get = () => Promise.resolve(new Response('', { status: 404 }))
    await expect(fetchBookData(ENTRY, HOME, get)).rejects.toThrow(
      'book.json 404',
    )
  })

  it('a picture of another origin is dropped', () => {
    const data = bookPage('sea')
    const out = onHome(
      {
        ...data,
        images: {
          x: {
            src: 'https://elsewhere.example/a.webp',
            srcset: '',
            w: 1,
            h: 1,
          },
        },
      },
      ENTRY,
      new URL('https://nora.example/books/k/'),
    )
    expect(out.images.x?.src).toBe('')
  })

  it('uses the browser’s fetch by default', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(bookPage('sea'))))
    await fetchBookData(ENTRY, HOME)
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://nora.example/site/books/4bd1c37bb40aa516/book.json',
    )
    fetchSpy.mockRestore()
  })
})

describe('loadBookData', () => {
  it('a published entry is read from its book.json', async () => {
    const get = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify(bookPage('sea')))),
    )
    await loadBookData(ENTRY, 0, HOME, get)
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('the sample site’s book is built in the page (no file)', async () => {
    const get = vi.fn()
    const entry = bookPage('alps').entry
    const got = await loadBookData(entry, 0, 'http://localhost/shelf.html', get)
    expect(get).not.toHaveBeenCalled()
    expect(got.book.id).toBe('alps')
    expect(got.entry).toBe(entry)
  })

  it('an unknown sample book fails', async () => {
    const entry = { ...bookPage('alps').entry, href: 'site.html?book=nope' }
    await expect(
      loadBookData(entry, 0, 'http://localhost/shelf.html'),
    ).rejects.toThrow('no sample book')
  })

  it('the sample shelf’s book takes its look’s pages at its own size and page count', async () => {
    const entries = shelfEntries(8)
    const dublin = need(entries[3])
    const got = await loadBookData(dublin, 3, 'http://localhost/shelf.html')
    expect(got.entry).toBe(dublin)
    expect(got.book.title).toBe('Dublin, on foot')
    expect(got.book.settings.trim).toEqual({ widthMm: 280, heightMm: 210 })
    // 16 pages: a single first page, seven spreads, a single last page
    expect(got.book.spreads).toHaveLength(9)
    expect(new Set(got.book.spreads.map((s) => s.id)).size).toBe(9)
  })

  it('the sample shelf’s books take the sample site’s looks in turn', async () => {
    const entries = shelfEntries(8)
    const looks = await Promise.all(
      [0, 1, 2, 3].map(async (at) => {
        const got = await loadBookData(
          need(entries[at]),
          at,
          'http://localhost/shelf.html',
        )
        return got.book.spreads[0]?.id
      }),
    )
    // three looks (lake, alps, sea): the fourth book is the first's look again
    expect(new Set(looks.slice(0, 3)).size).toBe(3)
    expect(looks[3]).toBe(looks[0])
  })
})

describe('sampleBookAt', () => {
  it('scales each frame with its page and repeats the inner spreads in turn', () => {
    const look = bookPage('sea').book
    const entry = {
      ...bookPage('sea').entry,
      pageCount: 12,
      trimMm: { w: 140, h: 105 },
    }
    const book = sampleBookAt(look, entry)
    expect(book.spreads).toHaveLength(7)
    const [first] = look.spreads
    const f0 = need(first?.frames[0])
    const g0 = need(book.spreads[0]?.frames[0])
    expect(g0.rect).toEqual({
      x: f0.rect.x / 2,
      y: f0.rect.y / 2,
      width: f0.rect.width / 2,
      height: f0.rect.height / 2,
    })
    // sea: 4 spreads, so its two inner ones alternate between the first and the last
    const inner = look.spreads.slice(1, -1).map((s) => s.frames.length)
    expect(book.spreads.slice(1, -1).map((s) => s.frames.length)).toEqual([
      inner[0],
      inner[1],
      inner[0],
      inner[1],
      inner[0],
    ])
    expect(book.spreads.at(-1)?.frames.length).toBe(
      look.spreads.at(-1)?.frames.length,
    )
  })

  it('three inner spreads come in their order', () => {
    const look = bookPage('lake').book
    const entry = { ...bookPage('lake').entry, pageCount: 14 }
    const source = (id: string) => id.replace(/-\d+$/, '')
    const ids = sampleBookAt(look, entry).spreads.map((s) => source(s.id))
    const [a, b, c, d, e] = look.spreads.map((s) => s.id)
    expect(ids).toEqual([a, b, c, d, b, c, d, e])
  })

  it('a look of one spread still makes a first and a last page', () => {
    const look = { ...bookPage('sea').book, spreads: [] }
    const entry = { ...bookPage('sea').entry, pageCount: 2 }
    const book = sampleBookAt(look, entry)
    expect(book.spreads.map((s) => s.frames)).toEqual([[], []])
  })
})

describe('openedSpreads: the phone’s cards (D40)', () => {
  it('a page with a frame is a card; a blank page none; a frame across the gutter makes the spread one', () => {
    // lake: spread 1's right page is blank, spread 2 a panorama across the gutter
    const data = bookPage('lake')
    const spreads = openedSpreads(data, 'lake')
    // each page's card is as wide as its frames (8 % margins), so the kit's narrow reader brings it closer (M296)
    const round = (n: number) => Math.round(n * 1000) / 1000
    const sides = spreads.map((s) =>
      s.slots.map((sl) => [round(sl.x), round(sl.w)]),
    )
    expect(sides).toEqual([
      [[0.54, 0.42]],
      [[0.04, 0.42]],
      [[0, 1]],
      [
        [0.04, 0.42],
        [0.54, 0.42],
      ],
      [[0.04, 0.42]],
    ])
    for (const s of spreads) {
      expect(s.ground).toBe(data.entry.paper)
      for (const slot of s.slots) {
        expect(slot.photoId).toBe(placeId('lake'))
        expect([slot.y, slot.h]).toEqual([0, 1])
        expect(slot.focus).toEqual({ x: 0.5, y: 0.5 })
      }
    }
  })
})

describe('openedSpreads: a card’s slot is its page’s frames, clipped to the page (M296)', () => {
  it('joins the frames on a page, cuts bleed at the page’s edges, skips a frame off the page', () => {
    const data = bookPage('lake')
    const { widthMm: w, heightMm: h } = data.book.settings.trim
    const frame = (id: string, x: number, width: number, y = 10) => ({
      id,
      rect: { x, y, width, height: 20 },
      z: 0,
    })
    const spreads = data.book.spreads.map((spread, i) =>
      i === 3
        ? {
            ...spread,
            frames: [
              frame('bleeds-left', -10, 10 + 0.2 * w),
              frame('joins', 0.1 * w, 0.2 * w),
              frame('below', 0.5 * w, 0.4 * w, h),
              frame('above', 0.5 * w, 0.4 * w, -20),
              frame('bleeds-right', 1.4 * w, 0.6 * w + 10),
            ],
          }
        : spread,
    )
    const book = { ...data.book, spreads }
    const slots = openedSpreads({ ...data, book }, 'lake')[3]?.slots ?? []
    const round = (n: number) => Math.round(n * 1000) / 1000
    const id = spreads[3]?.id ?? ''
    expect(slots.map((sl) => [sl.id, round(sl.x), round(sl.w)])).toEqual([
      [`${id}-left`, 0, 0.15],
      [`${id}-right`, 0.7, 0.3],
    ])
  })
})

describe('the placeholder of a book’s cards', () => {
  it('is never asked and holds the paper', () => {
    expect(placeOf('lake', '#f7f4ee')).toEqual({
      id: 'lake/page',
      ratio: 1,
      src: {},
      dominant: '#f7f4ee',
      late: true,
      palette: [],
      focus: { x: 0.5, y: 0.5 },
    })
  })

  it('is written into the shared photos once', () => {
    const photos: PhotosById = {}
    holdPlace(photos, 'lake', '#fff')
    const first = photos['lake/page']
    holdPlace(photos, 'lake', '#000')
    expect(photos['lake/page']).toBe(first)
    expect(first?.dominant).toBe('#fff')
  })
})

describe('faceWidth: the three web sizes (rd-prod-w8 §11)', () => {
  it('160 and 640 ask the thumb, 1600 the display, 3840 the large', () => {
    expect([160, 640, 1600, 3840].map(faceWidth)).toEqual([
      480, 480, 1600, 3200,
    ])
  })
})
