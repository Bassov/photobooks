import { describe, expect, it } from 'vitest'
import { shelfDataOf } from './bookOf'
import { sampleShelf } from './sampleShelf'

function catalog(n: number, origin = 'https://app.example') {
  const input = sampleShelf(n, origin)
  if (input.kind !== 'catalog') throw new Error('not a catalog')
  return input
}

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
