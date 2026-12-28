import { describe, expect, it } from 'vitest'

import { withOwnAssetsOnly } from './ownAssets'
import { parseBook, serializeBook } from './parse'
import type { Book } from './schema'
import { makeBook, makeFrame, makeSpread } from './testing/fixtures'

const crop = { zoom: 1.5, center: { x: 0.25, y: 0.75 } }

/** A book that uses a photo in every place a book can hold one, plus `foreign` entries. */
function bookWithEveryPlace(foreign: readonly string[] = []): Book {
  const base = makeBook()
  const assets: Book['assets'] = {
    tray: { relativePath: 'tray.jpg' },
    page: { relativePath: 'page.jpg' },
    copy: { relativePath: 'copy.jpg' },
    master: { relativePath: 'master.jpg' },
    front: { relativePath: 'front.jpg' },
    spine: { relativePath: 'spine.jpg' },
    back: { relativePath: 'back.jpg' },
    paperFront: { relativePath: 'paper-front.jpg' },
    paperBack: { relativePath: 'paper-back.jpg' },
  }
  for (const id of foreign) {
    assets[id] = { sourceRootId: 'root-other', relativePath: `${id}.jpg` }
  }
  return {
    ...base,
    assets,
    gallery: ['tray', 'page', 'copy'],
    cover: {
      ...base.cover,
      front: { ...base.cover.front, assetId: 'front', crop },
      spine: { ...base.cover.spine, assetId: 'spine' },
      back: { ...base.cover.back, assetId: 'back' },
    },
    endpapers: {
      front: { assetId: 'paperFront', crop },
      back: { assetId: 'paperBack' },
    },
    parents: [
      {
        id: 'parent-1',
        name: 'Master A',
        frames: [makeFrame({ id: 'm1', assetId: 'master' })],
        guides: [],
      },
    ],
    spreads: [
      makeSpread({
        id: 'spread-1',
        parentId: 'parent-1',
        frames: [makeFrame({ id: 'f1', assetId: 'page', crop })],
        parentOverrides: {
          frames: [
            { ...makeFrame({ id: 'c1', assetId: 'copy' }), overridesId: 'm1' },
          ],
        },
      }),
    ],
  }
}

const written = (book: Book): Book => serializeBook(book) as Book

function opens(raw: unknown): Book {
  const result = parseBook(raw)
  if (!result.ok) throw new Error(`does not open: ${result.code}`)
  return result.book
}

describe('a book file holds only its own photos', () => {
  it('writes every photo the book uses or keeps in its tray', () => {
    const book = bookWithEveryPlace()
    expect(Object.keys(written(book).assets).sort()).toEqual(
      Object.keys(book.assets).sort(),
    )
    expect(withOwnAssetsOnly(book)).toBe(book)
  })

  it('leaves out entries the book neither uses nor keeps, and nothing else', () => {
    const own = bookWithEveryPlace()
    const book = bookWithEveryPlace(['other-book-1', 'other-book-2'])
    const out = written(book)
    expect(out.assets).toEqual(own.assets)
    expect(out).toEqual(serializeBook(own))
    // the book in the editor keeps its object: only the file changes
    expect(Object.keys(book.assets)).toContain('other-book-1')
  })

  it('opens a file with foreign entries as it is; the next save drops them', () => {
    const opened = opens(structuredClone(bookWithEveryPlace(['stray'])))
    expect(opened.assets.stray).toEqual({
      sourceRootId: 'root-other',
      relativePath: 'stray.jpg',
    })
    const saved = written(opened)
    expect(saved.assets.stray).toBeUndefined()
    expect(opens(JSON.parse(JSON.stringify(saved)))).toEqual(
      opens(structuredClone(bookWithEveryPlace())),
    )
  })
})
