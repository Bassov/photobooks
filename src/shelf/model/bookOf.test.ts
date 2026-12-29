import { afterEach, describe, expect, it } from 'vitest'
import { pageLabel, pagesOf, spreadsForPages } from '../../core/pages'
import { sampleSiteInput } from '../../site/sampleSite'
import type { SiteCatalogBook } from '../../site/siteInput'
import { createReader, type Book as KitBook } from '../kit'
import { bookOf } from './bookOf'

// site-page-numbers: Preview and the site number a product book's pages as the editor and print do
// (`src/core/pages.ts`): the first and the last spread are single pages.

function entry(pageCount: number): SiteCatalogBook {
  const home = sampleSiteInput('')
  if (home.kind !== 'catalog') throw new Error('no catalog')
  const [first] = home.books
  if (first === undefined) throw new Error('no sample entry')
  return { ...first, pageCount }
}

/** The product's book of `pages` pages as the reader opens it: its spreads in. */
function opened(pages: number): KitBook {
  const book = bookOf(entry(pages))
  const spreads = Array.from({ length: spreadsForPages(pages) }, (_, i) => ({
    id: `s${String(i)}`,
    layout: '',
    label: '',
    cls: 'bleed' as const,
    photoIds: [],
    slots: [],
  }))
  return { ...book, spreads }
}

const hosts: HTMLElement[] = []
afterEach(() => {
  for (const h of hosts.splice(0)) h.remove()
})

describe('the reader numbers a product book as print does', () => {
  it.each([4, 20])('a book of %i pages', (pages) => {
    const host = document.createElement('div')
    document.body.append(host)
    hosts.push(host)
    const reader = createReader(host, {
      photosById: {},
      author: '',
      creditOf: () => '',
    })
    const book = opened(pages)
    const n = book.spreads.length
    expect(pagesOf(n)).toBe(pages)
    const want = Array.from({ length: n }, (_, i) => pageLabel(i, n))
    reader.open(book, 0)
    const tabs = [...host.querySelectorAll('.ps-rd-tab')].map((t) =>
      t.getAttribute('aria-label'),
    )
    expect(tabs).toEqual(['Title', ...want, 'End'])
    reader.showGrid(true)
    const cells = [...host.querySelectorAll('.ps-rd-cell-n')].map(
      (c) => c.textContent,
    )
    expect(cells).toEqual(['Title', ...want, 'End'])
    reader.showGrid(false)
    const counter = want.map((_, i) => {
      reader.open(book, i + 1)
      return host.querySelector('.ps-rd-num')?.textContent
    })
    expect(counter).toEqual(want.map((label) => `${label} / ${String(pages)}`))
    reader.destroy()
  })

  it('the shelved book (no spreads yet) counts its views from the page count', () => {
    const book = bookOf(entry(20))
    expect(book.singleEnds).toBe(true)
    expect(book.views).toBe(spreadsForPages(20) + 2)
  })
})
