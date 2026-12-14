import { assert, describe, expect, it } from 'vitest'
import { type Book, resolveTextContent } from '../../core'
import { makeFrame } from '../../core/testing/fixtures'
import type { SiteBookData } from '../siteInput'
import { buildSiteTree, SITE_MANIFEST_PATH } from './buildSiteTree'
import {
  derivativesFor,
  fileText,
  makePhotoBook,
  photoHash,
  publishAll,
} from './siteExport.test-helpers'

const tag = makeFrame({
  id: 'text-spread',
  kind: 'text',
  rect: { x: 10, y: 200, width: 120, height: 20 },
  z: 2,
  content: { type: 'template', template: '{spread}' },
})

async function exportedBook(book: Book): Promise<SiteBookData> {
  const { meta, revisions } = publishAll([book])
  const tree = await buildSiteTree({
    meta,
    revisions,
    derivatives: [1, 2, 3].flatMap((n) => derivativesFor(photoHash(n))),
  })
  const site = JSON.parse(fileText(tree, SITE_MANIFEST_PATH) ?? '') as {
    books: { path: string }[]
  }
  const path = site.books[0]?.path ?? ''
  return JSON.parse(fileText(tree, `${path}book.json`) ?? 'null') as never
}

describe('buildSiteTree {spread}', () => {
  it('ships the resolver text of the spread pages as static text', async () => {
    const book = makePhotoBook('book-sea', 'Sea', [
      [photoHash(1)],
      [photoHash(2)],
      [photoHash(3)],
    ])
    book.spreads[1]?.frames.push(tag)

    const page = await exportedBook(book)

    const spread = book.spreads[1]
    assert(spread)
    const resolved = resolveTextContent(book, spread, tag)
    expect(resolved.text).toBe('2–3')
    const shipped = page.book.spreads[1]?.frames.find((f) => f.id === tag.id)
    expect(shipped?.content).toEqual({ type: 'static', text: resolved.text })
  })
})
