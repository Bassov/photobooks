import { describe, expect, it, vi } from 'vitest'
import { sampleSiteInput } from '../../site/sampleSite'
import type { SitePageInput } from '../../site/siteInput'
import { shelfDataOf } from './bookOf'
import { sampleShelf } from './sampleShelf'

function asCatalog(input: SitePageInput) {
  if (input.kind !== 'catalog') throw new Error('not a catalog')
  return input
}
const catalog = (n: number, origin = 'https://app.example') =>
  asCatalog(sampleShelf(n, origin))

const EIGHT = [
  ['Ruby', 2026, 210, 210, 14],
  ['The garden year', 2025, 210, 280, 12],
  ['Tyrol, March', 2024, 210, 280, 14],
  ['Dublin, on foot', 2023, 280, 210, 16],
  ['Japan, in the rain', 2022, 210, 280, 16],
  ['October', 2021, 210, 210, 14],
  ['Utah, by Beetle', 2020, 280, 210, 12],
  ['Iceland, ring road', 2019, 280, 210, 14],
]

interface KitBook {
  slug: string
  title: string
  year: number | string
  page: { w: number; h: number }
  pageCount: number
  format: string
  cover: { design: string }
}
// The kit's own sample sets, read through a glob so the kit's demo stays out of the site's import graph.
const kit = Object.values(
  import.meta.glob<{ sets: { first: (n: number) => KitBook[] } }>(
    '../../../uikit/src/shelf/demo/books.ts',
    { eager: true },
  ),
)[0]

/** What the shelf's boxes and label read of a book: title, year, page (cm), pages, class and cover design. */
const facts = (b: KitBook) => [
  b.title,
  Number(b.year),
  b.page.w,
  b.page.h,
  b.pageCount,
  b.format,
  b.cover.design,
]

describe("sampleShelf against the kit's sets", () => {
  it.each([1, 3, 8, 12, 30, 100])(
    'the first %i books have the kit’s titles, years, pages, counts, classes and designs',
    async (n) => {
      // a fresh module graph: the table is read at load
      vi.resetModules()
      const fresh = asCatalog(
        (await import('./sampleShelf')).sampleShelf(n, ''),
      )
      const ours = shelfDataOf(fresh.site, fresh.books, '').books
      const want = need(kit, 'kit').sets.first(n)
      expect(ours.map((b) => facts(b))).toEqual(want.map(facts))
    },
  )

  it("names each book of the hundred by the kit's slug (the eight keep their series' names)", () => {
    const eight = new Set(
      need(kit, 'kit')
        .sets.first(8)
        .map((b) => b.title),
    )
    const want = need(kit, 'kit')
      .sets.first(100)
      .filter((b) => !eight.has(b.title))
      .map((b) => b.slug)
    const ours = catalog(100)
      .books.filter((b) => !eight.has(b.title))
      .map((b) => b.id)
    expect(ours).toEqual(want)
    expect(ours).toContain('kitzbuhel')
  })

  it("dresses the books in the product sample's covers, cloths and papers in turn", () => {
    const sample = asCatalog(sampleSiteInput(''))
    const looks = catalog(8).books.map((b) => [b.cover, b.spine.cloth, b.paper])
    expect(looks).toEqual(
      looks.map((_, i) => {
        const look = need(sample.books[i % sample.books.length], 'look')
        return [look.cover, look.spine.cloth, look.paper]
      }),
    )
    expect(new Set(looks.map(([, cloth]) => cloth)).size).toBeGreaterThan(1)
  })
})

function need<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`no ${what}`)
  return value
}

describe('sampleShelf', () => {
  it("is the kit's eight up to 8: titles, years, pages in mm and page counts", () => {
    expect(
      catalog(8).books.map((b) => [
        b.title,
        b.year,
        b.trimMm.w,
        b.trimMm.h,
        b.pageCount,
      ]),
    ).toEqual(EIGHT)
    expect(catalog(3).books.map((b) => b.title)).toEqual([
      'Ruby',
      'The garden year',
      'Tyrol, March',
    ])
  })

  it('past 8 is the first n of the hundred, newest first, the eight among them', () => {
    const books = catalog(12).books
    expect(books.map((b) => b.title).slice(0, 5)).toEqual([
      'Ruby',
      'Krabi, February',
      'Tom at forty',
      'The allotment, spring',
      'The garden year',
    ])
    expect(catalog(100).books).toHaveLength(100)
    const years = catalog(100).books.map((b) => b.year)
    expect(years).toEqual([...years].sort((a, b) => b - a))
    expect(catalog(100).books.at(-1)?.title).toBe('Venice in January')
  })

  it('clamps n to 0..100 and reads a bad n as none', () => {
    expect(catalog(0).books).toEqual([])
    expect(catalog(-3).books).toEqual([])
    expect(catalog(Number.NaN).books).toEqual([])
    expect(catalog(250).books).toHaveLength(100)
    expect(catalog(2.7).books).toHaveLength(2)
  })

  it('gives each book its kit page class, design, a cover and its own slug', () => {
    const data = shelfDataOf(catalog(8).site, catalog(8).books, '')
    expect(data.books.map((b) => b.format)).toEqual([
      'square',
      'portrait',
      'portrait',
      'landscape',
      'portrait',
      'square',
      'landscape',
      'landscape',
    ])
    expect(data.books.map((b) => b.cover.design).join('')).toBe('BBDCADAC')
    expect(data.books.map((b) => b.page)).toEqual(
      EIGHT.map(([, , w, h]) => ({ w: Number(w) / 10, h: Number(h) / 10 })),
    )
    expect(data.books[0]?.slug).toBe('ruby')
    expect(Object.keys(data.photosById)).toHaveLength(8)
  })

  it("names the kit's owner and the page's origin over https", () => {
    const { site } = catalog(1, 'http://127.0.0.1:4173')
    expect(site).toEqual({
      title: 'Nora Vale',
      author: 'Nora Vale',
      intro: 'Trips, a dog and the odd city, printed so they get looked at.',
      madeWith: 'https://127.0.0.1:4173',
    })
    expect(catalog(1, 'https://app.example').site.madeWith).toBe(
      'https://app.example',
    )
  })
})
