import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { designOf } from '../../core/coverDesign'
import { makeBook } from '../../core/testing/fixtures'
import { sampleSiteInput } from '../../site/sampleSite'
import type { SiteCatalogBook } from '../../site/siteInput'
import {
  bookOf,
  formatOf,
  shelfDataOf,
  shelvedViewsOf,
  slugOf,
  spreadsOf,
  viewsOf,
  type ShelfData,
} from './bookOf'
import { pagesOf } from '../../core/pages'
import { coverOf, type ShelfEntry } from './coverOf'
import { makeHrefOf, ownerOf } from './owner'
import { photoOf } from './photos'

// The kit's own mountShelf, read through a glob so the kit stays out of the
// site's import graph (the door opens runtime modules only).
const kit = Object.values(
  import.meta.glob<{
    mountShelf: (
      host: HTMLElement,
      opts: ShelfData,
    ) => {
      destroy: () => void
      select: (i: number, o?: { instant?: boolean }) => void
    }
  }>('../../../uikit/src/shelf/site/shelf.ts', { eager: true }),
)[0]

/** Every entry the sample site holds: the catalog and the unlisted book. */
function sampleEntries(): SiteCatalogBook[] {
  const catalog = sampleSiteInput('')
  if (catalog.kind !== 'catalog') throw new Error('sample catalog')
  const unlisted = sampleSiteInput('?book=crop')
  if (unlisted.kind !== 'book') throw new Error('sample crop')
  return [...catalog.books, unlisted.entry]
}

const SITE = { title: 'Sample photobooks', author: 'A. Photographer' }

function entry(over: Partial<SiteCatalogBook> = {}): SiteCatalogBook {
  const [first] = sampleEntries()
  if (first === undefined) throw new Error('no sample entry')
  return { ...first, ...over }
}

const REF = {
  src: 'assets/d.webp',
  srcset: 'assets/t.webp 480w, assets/d.webp 1600w, assets/l.webp 3200w',
  w: 3200,
  h: 2133,
}

describe('the published catalog as the shelf', () => {
  it('D1 mounts every sample entry through the kit without a throw', () => {
    expect(kit).toBeDefined()
    const entries = sampleEntries()
    expect(entries.length).toBeGreaterThan(0)
    const data = shelfDataOf(SITE, entries, '')
    const host = document.createElement('div')
    document.body.append(host)
    const shelf = kit?.mountShelf(host, data)
    expect(host.querySelectorAll('.ps-app')).toHaveLength(1)
    shelf?.destroy()
    host.remove()
  })

  it('mounts a shelf of two books, one with a photo design and no cover photo, and both stand on it', async () => {
    const two: ShelfEntry[] = [
      entry(),
      {
        ...entry(),
        id: 'no-cover',
        href: 'books/00000000000000ab/',
        title: 'No cover photo yet',
        cover: null,
        design: 'photo',
      },
    ]
    const data = shelfDataOf(SITE, two, '')
    expect(data.books[1]?.cover).toMatchObject({ design: 'A', photoId: '' })
    const host = document.createElement('div')
    document.body.append(host)
    const shelf = kit?.mountShelf(host, data)
    const slugs = () =>
      new Set(
        [...host.querySelectorAll<HTMLElement>('.ps-b3d')].map(
          (b) => b.dataset.slug,
        ),
      )
    // the shelf builds the books in sight a frame after the fonts are ready;
    // taking the second into the hand builds it (and the book held in hand)
    await vi.waitFor(() => {
      expect(slugs().size).toBeGreaterThan(0)
    })
    shelf?.select(1, { instant: true })
    await vi.waitFor(() => {
      expect(slugs()).toEqual(new Set(data.books.map((b) => b.slug)))
    })
    const bare = host.querySelector('.ps-b3d[data-slug="00000000000000ab"]')
    expect(bare?.querySelector('.ps-pb-cover.is-bare')).not.toBeNull()
    expect(bare?.querySelector('.ps-pb-cover img')).toBeNull()
    expect(bare?.textContent).toContain('No cover photo yet')
    shelf?.destroy()
    host.remove()
  })

  it('keeps the catalog order, owner, no credits and no make link by default', () => {
    const entries = sampleEntries()
    const data = shelfDataOf(SITE, entries, '')
    expect(data.books.map((b) => b.title)).toEqual(entries.map((e) => e.title))
    expect(data.books[0]?.cover.photoId).toBe('alps-cover')
    expect(data.owner).toEqual({
      name: 'A. Photographer',
      line: 'Books by A. Photographer.',
    })
    expect(data.seriesBySlug).toEqual({})
    const [first] = data.books
    expect(first && data.creditOf(first)).toBe('')
    expect(data.start).toEqual({ credits: false })
    expect('makeHref' in data).toBe(false)
    expect(data.books.every((b) => b.spreads.length === 0)).toBe(true)
    expect(
      data.books.every((b) => data.photosById[b.cover.photoId] !== undefined),
    ).toBe(true)
  })

  it('D2 a 200 × 250 mm book has a 20 × 25 cm portrait page', () => {
    const book = bookOf(entry({ trimMm: { w: 200, h: 250 } }))
    expect(book.page).toEqual({ w: 20, h: 25 })
    expect(book.format).toBe('portrait')
  })

  it('classes a page by its ratio at 0.9 and 1.1', () => {
    expect(formatOf({ w: 89, h: 100 })).toBe('portrait')
    expect(formatOf({ w: 90, h: 100 })).toBe('square')
    expect(formatOf({ w: 110, h: 100 })).toBe('square')
    expect(formatOf({ w: 111, h: 100 })).toBe('landscape')
  })

  it('D3 a site written before designs reads as designOf of a book with none', () => {
    const withPhoto = makeBook({ id: 'a' })
    const photoBook = {
      ...withPhoto,
      cover: {
        ...withPhoto.cover,
        front: { ...withPhoto.cover.front, assetId: 'x' },
      },
    }
    expect(designOf(photoBook)).toBe('photo')
    expect(coverOf(entry(), 's', '#ffffff').design).toBe('A')
    const bare = makeBook({ id: 'b' })
    expect(designOf(bare)).toBe('type')
    expect(coverOf(entry({ cover: null }), 's', '#ffffff').design).toBe('C')
    expect(coverOf({ ...entry(), design: 'band' }, 's', '#ffffff').design).toBe(
      'D',
    )
  })

  it('D5 coverOf carries the entry’s cover crop; none on an older entry or one with no picture', () => {
    const coverCrop = { zoom: 200, x: 0.1, y: -0.2, turn: 1 }
    expect(coverOf(entry({ coverCrop }), 's', '#ffffff').crop).toEqual(
      coverCrop,
    )
    expect('crop' in coverOf(entry(), 's', '#ffffff')).toBe(false)
    expect(
      'crop' in coverOf(entry({ coverCrop, cover: null }), 's', '#ffffff'),
    ).toBe(false)
  })

  it('D4 coverOf takes its rules from coverDesign.ts and coverTone.ts', () => {
    const text = readFileSync('src/shelf/model/coverOf.ts', 'utf8')
    expect(text).toMatch(/from '\.\.\/\.\.\/core\/coverDesign'/)
    expect(text).toMatch(/from '\.\.\/\.\.\/core\/coverTone'/)
    // no colour sum of its own: no hex parsing, no channel arithmetic
    expect(text).not.toMatch(/parseInt|Math\.|#[0-9a-fA-F]{3,8}\b/)
  })

  it('D5 a missing site-large leaves the 3840 key out', () => {
    const photo = photoOf(
      'p',
      { ...REF, srcset: 'assets/t.webp 480w, assets/d.webp 1600w' },
      '#f7f4ee',
    )
    expect(Object.keys(photo.src)).toEqual(['160', '640', '1600'])
    expect(photo.dominant).toBe('#f7f4ee')
  })

  it('maps the sizes of a full srcset and a portrait picture by its long edge', () => {
    expect(photoOf('p', REF, '#fff').src).toEqual({
      160: 'assets/t.webp',
      640: 'assets/t.webp',
      1600: 'assets/d.webp',
      3840: 'assets/l.webp',
    })
    const tall = photoOf(
      'q',
      { src: 'd', srcset: 't 320w, d 1067w, l 2133w', w: 2133, h: 3200 },
      '#fff',
    )
    expect(tall.src).toEqual({ 160: 't', 640: 't', 1600: 'd', 3840: 'l' })
    expect(tall).toMatchObject({ focus: { x: 0.5, y: 0.5 }, palette: [] })
    expect(tall.ratio).toBeCloseTo(2133 / 3200)
    expect(photoOf('e', { ...REF, srcset: '' }, '#fff').src).toEqual({})
  })

  it('a book without a cover picture has no photo; one with it carries its ratio', () => {
    const bare = { ...entry(), cover: null }
    const data = shelfDataOf(SITE, [bare, entry()], '')
    expect(data.books[0]?.photos).toStrictEqual({})
    expect(data.books[0]?.cover.photoId).toBe('')
    expect(Object.keys(data.photosById)).toEqual(['alps-cover'])
    expect(data.books[1]?.photos).toStrictEqual({
      'alps-cover': {
        ratio: 1400 / 933,
        focus: { x: 0.5, y: 0.5 },
        span: undefined,
      },
    })
  })

  it('takes the key of books/<key>/ as the slug', () => {
    const key = 'aaaaaaaaaaaaaaaa'
    expect(slugOf(entry({ href: `books/${key}/` }))).toBe(key)
    expect(slugOf(entry({ href: 'site.html?book=alps', id: 'alps' }))).toBe(
      'alps',
    )
  })

  it('spine, title place and cover colours', () => {
    const book = bookOf(
      entry({
        spine: { cloth: '#1d2a44', ink: '#f2efe6', text: 'T' },
        place: 'bottom',
      }),
    )
    expect(book.color).toBe('#1d2a44')
    expect(book.ink).toBe('#f2efe6')
    expect(book.cover).toMatchObject({
      color: '#1d2a44',
      wash: '#1d2a44',
      titleAt: 'low',
      onPhoto: 'white',
      scrim: false,
    })
    const top = entry({ place: 'top' })
    expect(coverOf(top, 's', '#f7f4ee')).toMatchObject({
      titleAt: 'top',
      onSpine: 'ink',
    })
    expect(coverOf(top, 's', '#1d2a44').onSpine).toBe('white')
  })

  it("hands the book's Title font to the front; none or an unknown one: the design's face", () => {
    for (const titleFont of ['serif', 'serif-italic', 'sans'] as const) {
      expect(coverOf(entry({ titleFont }), 's', '#f7f4ee').titleFont).toBe(
        titleFont,
      )
    }
    const older = entry({})
    delete older.titleFont
    expect(coverOf(older, 's', '#f7f4ee')).not.toHaveProperty('titleFont')
    const unknown = {
      ...entry({}),
      titleFont: 'gothic',
    } as unknown as ShelfEntry
    expect(coverOf(unknown, 's', '#f7f4ee')).not.toHaveProperty('titleFont')
  })

  it('opens into one spread per product spread on the paper', () => {
    const core = makeBook({
      id: 'o',
      spreads: [
        { id: 's0', frames: [] },
        {
          id: 's1',
          frames: [
            {
              id: 'f',
              rect: { x: 0, y: 0, width: 1, height: 1 },
              z: 0,
              assetId: 'a1',
            },
            {
              id: 'empty',
              rect: { x: 0, y: 0, width: 1, height: 1 },
              z: 1,
            },
          ],
        },
      ],
    })
    const spreads = spreadsOf(core, entry({ paper: '#f7f4ee' }))
    expect(spreads.map((s) => [s.id, s.photoIds, s.ground])).toEqual([
      ['s0', [], '#f7f4ee'],
      ['s1', ['a1'], '#f7f4ee'],
    ])
    expect(viewsOf(spreads.length)).toBe(4)
  })

  it('counts the views of a book not opened yet from its page count (pagesOf read back)', () => {
    // 14 pages: a single first page, six inner spreads, a single last page = 8 spreads; + title and end
    expect(shelvedViewsOf(14)).toBe(10)
    expect(shelvedViewsOf(2)).toBe(4)
    expect(shelvedViewsOf(1)).toBe(3)
    expect(shelvedViewsOf(0)).toBe(2)
    for (const spreads of [0, 1, 2, 5, 24])
      expect(shelvedViewsOf(pagesOf(spreads))).toBe(viewsOf(spreads))
    const book = bookOf(entry({ pageCount: 36 }))
    expect(book.spreads).toEqual([])
    expect(book.views).toBe(viewsOf(19))
  })

  it('owner falls back to Polka with no line; make link only for https apps', () => {
    expect(ownerOf({ title: '' })).toEqual({ name: 'Polka', line: '' })
    expect(makeHrefOf('https://polka.example/app')).toBe(
      'https://polka.example',
    )
    expect(makeHrefOf('http://polka.example')).toBeNull()
    expect(makeHrefOf('https://localhost:5173')).toBeNull()
    expect(makeHrefOf('not a url')).toBeNull()
    expect(makeHrefOf('')).toBeNull()
    expect(shelfDataOf(SITE, [], 'https://polka.example').makeHref).toBe(
      'https://polka.example',
    )
  })
})
