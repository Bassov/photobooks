import { describe, expect, it } from 'vitest'
import { applyBookOp } from './applyBookOp'
import { removedPhotoMatcher } from './gallery'
import { parseBook, serializeBook } from '../parse'
import { makeBook } from '../testing/fixtures'
import type { Book } from '../schema'

function bookOf(): Book {
  return makeBook({
    gallery: ['a', 'b', 'loose'],
    assets: {
      a: { sourceRootId: 'r1', relativePath: 'a.jpg', byteSize: 1, mtimeMs: 5 },
      b: { sourceRootId: 'r1', relativePath: 'sub/b.jpg' },
      loose: {},
    },
  })
}

describe('removedPhotos (files the user removed from the tray)', () => {
  it('a removal keeps each removed folder file, with its size and date when known', () => {
    const book = applyBookOp(bookOf(), {
      type: 'removeManyFromGallery',
      assetIds: ['a', 'b', 'loose'],
    })
    expect(book.gallery).toEqual([])
    expect(book.removedPhotos).toEqual([
      { sourceRootId: 'r1', relativePath: 'a.jpg', byteSize: 1, mtimeMs: 5 },
      { sourceRootId: 'r1', relativePath: 'sub/b.jpg' },
    ])
  })

  it('removeFromGallery keeps the file too; the same path removed again keeps one row, the newer', () => {
    const once = applyBookOp(bookOf(), {
      type: 'removeFromGallery',
      assetId: 'a',
    })
    const readded = applyBookOp(
      {
        ...once,
        assets: {
          ...once.assets,
          a2: {
            sourceRootId: 'r1',
            relativePath: 'a.jpg',
            byteSize: 9,
            mtimeMs: 6,
          },
        },
        gallery: [...once.gallery, 'a2'],
      },
      { type: 'removeFromGallery', assetId: 'a2' },
    )
    expect(readded.removedPhotos).toEqual([
      { sourceRootId: 'r1', relativePath: 'a.jpg', byteSize: 9, mtimeMs: 6 },
    ])
  })

  it('the app’s own clean-up (keepOut false) keeps nothing out', () => {
    const book = applyBookOp(bookOf(), {
      type: 'removeManyFromGallery',
      assetIds: ['a'],
      keepOut: false,
    })
    expect(book.gallery).toEqual(['b', 'loose'])
    expect(book).not.toHaveProperty('removedPhotos')
  })

  it('a removal of nothing in the book changes nothing', () => {
    const book = bookOf()
    expect(
      applyBookOp(book, { type: 'removeManyFromGallery', assetIds: ['nope'] }),
    ).toBe(book)
  })

  it('forgetRemovedPhotos drops the rows of one folder only, the field once empty', () => {
    const removed = applyBookOp(bookOf(), {
      type: 'removeManyFromGallery',
      assetIds: ['a', 'b'],
    })
    const two: Book = {
      ...removed,
      removedPhotos: [
        ...(removed.removedPhotos ?? []),
        { sourceRootId: 'r2', relativePath: 'c.jpg' },
      ],
    }
    const kept = applyBookOp(two, {
      type: 'forgetRemovedPhotos',
      sourceRootId: 'r1',
    })
    expect(kept.removedPhotos).toEqual([
      { sourceRootId: 'r2', relativePath: 'c.jpg' },
    ])
    const none = applyBookOp(kept, {
      type: 'forgetRemovedPhotos',
      sourceRootId: 'r2',
    })
    expect(none).not.toHaveProperty('removedPhotos')
    expect(
      applyBookOp(none, { type: 'forgetRemovedPhotos', sourceRootId: 'r2' }),
    ).toBe(none)
  })

  it('the matcher tells a removed file by folder, path, size and date', () => {
    const book = applyBookOp(bookOf(), {
      type: 'removeManyFromGallery',
      assetIds: ['a', 'b'],
    })
    const r1 = removedPhotoMatcher(book, 'r1')
    expect(r1({ relativePath: 'a.jpg', byteSize: 1, mtimeMs: 5 })).toBe(true)
    expect(r1({ relativePath: 'a.jpg', byteSize: 2, mtimeMs: 5 })).toBe(false)
    expect(r1({ relativePath: 'a.jpg', byteSize: 1, mtimeMs: 7 })).toBe(false)
    expect(r1({ relativePath: 'other.jpg', byteSize: 1, mtimeMs: 5 })).toBe(
      false,
    )
    // a row without size and date: the path tells it
    expect(r1({ relativePath: 'sub/b.jpg', byteSize: 4, mtimeMs: 4 })).toBe(
      true,
    )
    expect(
      removedPhotoMatcher(
        book,
        'r2',
      )({ relativePath: 'a.jpg', byteSize: 1, mtimeMs: 5 }),
    ).toBe(false)
    expect(
      removedPhotoMatcher(makeBook(), 'r1')({ relativePath: 'a.jpg' }),
    ).toBe(false)
  })

  it('a book file without the field reads as before; with it, it round-trips', () => {
    const plain = serializeBook(bookOf())
    expect(plain).not.toHaveProperty('removedPhotos')
    const parsed = parseBook(plain)
    expect(parsed.ok && parsed.book).toEqual(bookOf())

    const removed = applyBookOp(bookOf(), {
      type: 'removeManyFromGallery',
      assetIds: ['a'],
    })
    const again = parseBook(JSON.parse(JSON.stringify(serializeBook(removed))))
    expect(again.ok && again.book.removedPhotos).toEqual(removed.removedPhotos)
  })

  it('a malformed row fails the parse', () => {
    const bad = { ...bookOf(), removedPhotos: [{ relativePath: 'a.jpg' }] }
    expect(parseBook(bad).ok).toBe(false)
  })
})
