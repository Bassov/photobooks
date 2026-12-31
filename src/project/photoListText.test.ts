import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Asset, Book } from '../core'
import { photoListFile, photoListText } from './photoList'

/** What `photoListFile` reads of a book: its id, its tray and its records. */
function bookOf(count: number, extra: Partial<Book> = {}): Book {
  const gallery = Array.from({ length: count }, (_, i) => `asset-${String(i)}`)
  const assets: Record<string, Asset> = {}
  for (const [i, id] of gallery.entries()) {
    assets[id] = {
      sourceRootId: 'root-trip',
      relativePath: `day-${String(i % 7)}/IMG_${String(i)}.jpg`,
      byteSize: 1000 + i,
      mtimeMs: 1798387643000 + i,
    }
  }
  return { id: 'big-book', gallery, assets, ...extra } as unknown as Book
}

afterEach(() => {
  vi.useRealTimers()
})

describe('photoListText', () => {
  it('a small list is the one call it was, character for character', async () => {
    const book = bookOf(1000)
    expect(await photoListText(book)).toBe(JSON.stringify(photoListFile(book)))
  })

  it('a big list reads back as the same file, every record in its order', async () => {
    const book = bookOf(2501)
    const text = await photoListText(book)
    expect(JSON.parse(text)).toEqual(photoListFile(book))
    expect(text).toBe(JSON.stringify(photoListFile(book)))
  })

  it('a big list holding an id twice and an id with no record writes each record once', async () => {
    const book = bookOf(1500)
    const twice = {
      ...book,
      gallery: [...book.gallery, 'asset-3', 'gone'],
    } as Book
    const text = await photoListText(twice)
    expect(JSON.parse(text)).toEqual(photoListFile(twice))
    expect(text.match(/"asset-3":/g)).toHaveLength(1)
  })

  it('a big list is written a thousand records per task, the page free between them', async () => {
    vi.useFakeTimers()
    const book = bookOf(2500)
    let done = false
    const text = photoListText(book).then((t) => {
      done = true
      return t
    })
    await vi.advanceTimersByTimeAsync(0)
    // the first two slices are written, one per task; the third waits for its task
    expect(done).toBe(false)
    await vi.runAllTimersAsync()
    expect(done).toBe(true)
    expect(JSON.parse(await text)).toEqual(photoListFile(book))
  })
})
