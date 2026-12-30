import { describe, expect, it } from 'vitest'

import type { Book } from '../../core'
import { makeBookWithAsset } from '../../core/testing/fixtures'
import { loadBookTextSync } from './bookLoadWorkerClient'
import { createFakeBrowserDirectory } from './browserDirectory.test-helpers'
import { createFsaLibraryStorage } from './fsaLibraryStorage'
import { fromFileSystemDirectoryHandle } from './handles'
import { BOOK_JSON, PHOTOS_JSON } from './layout'

/*
 * The save of `book.json` stays atomic: the whole file is serialised before a
 * writable opens, goes out in one write, and lands only when the writable
 * closes (File System Access commits a swap file on close). A save that fails
 * on the way leaves the previous file whole.
 */

interface Spy {
  ops: string[]
  /** The file whose write fails (disk full), if any. */
  failWrite: string | null
}

function spyFile(file: FileSystemFileHandle, spy: Spy): FileSystemFileHandle {
  return new Proxy(file, {
    get(target, key) {
      if (key !== 'createWritable') {
        return Reflect.get(target, key) as unknown
      }
      return async () => {
        spy.ops.push(`open ${target.name}`)
        const out = await target.createWritable()
        return {
          write(chunk: string) {
            spy.ops.push(`write ${target.name} ${String(chunk.length)}`)
            return spy.failWrite === target.name
              ? Promise.reject(
                  new DOMException('disk full', 'QuotaExceededError'),
                )
              : out.write(chunk)
          },
          close() {
            spy.ops.push(`close ${target.name}`)
            return out.close()
          },
        }
      }
    },
  })
}

function spyDirectory(
  dir: FileSystemDirectoryHandle,
  spy: Spy,
): FileSystemDirectoryHandle {
  return new Proxy(dir, {
    get(target, key) {
      if (key === 'getDirectoryHandle') {
        return async (name: string, options?: FileSystemGetDirectoryOptions) =>
          spyDirectory(await target.getDirectoryHandle(name, options), spy)
      }
      if (key === 'getFileHandle') {
        return async (name: string, options?: FileSystemGetFileOptions) =>
          spyFile(await target.getFileHandle(name, options), spy)
      }
      const value = Reflect.get(target, key) as unknown
      return typeof value === 'function'
        ? (value.bind(target) as unknown)
        : value
    },
  })
}

function harness() {
  const spy: Spy = { ops: [], failWrite: null }
  const fake =
    createFakeBrowserDirectory() as unknown as FileSystemDirectoryHandle
  const root = fromFileSystemDirectoryHandle(spyDirectory(fake, spy))
  const storage = createFsaLibraryStorage({
    root,
    loadBookText: loadBookTextSync,
  })
  const fileText = async (id: string, name = BOOK_JSON) =>
    (await (await root.getDirectory('books')).getDirectory(id))
      .getFile(name)
      .then((file) => file.getText())
  return { spy, storage, fileText }
}

describe('the save of book.json is atomic', () => {
  it('serialises the whole book, then writes it once and closes', async () => {
    const { spy, storage, fileText } = harness()
    const book = makeBookWithAsset('a1')
    await storage.createBook(book)
    spy.ops.length = 0

    const saved = await storage.saveBook({ ...book, title: 'Second' })
    expect(saved.ok).toBe(true)
    const text = await fileText(book.id)
    expect(spy.ops).toEqual([
      `open ${BOOK_JSON}`,
      `write ${BOOK_JSON} ${String(text.length)}`,
      `close ${BOOK_JSON}`,
    ])
    expect((JSON.parse(text) as Book).title).toBe('Second')
  })

  it('a write that fails leaves the previous file whole', async () => {
    const { spy, storage, fileText } = harness()
    const book = makeBookWithAsset('a1')
    await storage.createBook(book)
    const before = await fileText(book.id)
    spy.failWrite = BOOK_JSON

    await expect(
      storage.saveBook({ ...book, title: 'Lost' }).then((r) => r.ok),
    ).rejects.toThrow('disk full')
    expect(await fileText(book.id)).toBe(before)
    const reopened = await storage.loadBook(book.id)
    expect(reopened.ok && reopened.value).toEqual(book)
  })

  it('a book that cannot be serialised opens no writable', async () => {
    const { spy, storage, fileText } = harness()
    const book = makeBookWithAsset('a1')
    await storage.createBook(book)
    const before = await fileText(book.id)
    spy.ops.length = 0

    const broken = { ...book, title: (() => 'no') as unknown as string }
    await expect(storage.saveBook(broken)).rejects.toThrow()
    expect(spy.ops).toEqual([])
    expect(await fileText(book.id)).toBe(before)
  })
})

/** A book with `a1` on its page and `a2` only in the tray, then a save that adds `a3` and moves the crop. */
function trayAndPage() {
  const placed = makeBookWithAsset('a1')
  const book: Book = {
    ...placed,
    gallery: ['a1', 'a2'],
    assets: { a1: {}, a2: { byteSize: 2 } },
  }
  const spread = placed.spreads[0]
  const frame = spread?.frames[0]
  if (spread === undefined || frame === undefined) throw new Error('fixture')
  const next: Book = {
    ...book,
    gallery: [...book.gallery, 'a3'],
    assets: { ...book.assets, a3: { byteSize: 3 } },
    spreads: [
      {
        ...spread,
        frames: [{ ...frame, crop: { zoom: 2, center: { x: 0.5, y: 0.5 } } }],
      },
    ],
  }
  return { book, next }
}

describe('the two files: a failed write of either loses nothing', () => {
  it('a failed photos.json write fails the save before book.json opens', async () => {
    const { spy, storage, fileText } = harness()
    const { book, next } = trayAndPage()
    await storage.createBook(book)
    const bookBefore = await fileText(book.id)
    const listBefore = await fileText(book.id, PHOTOS_JSON)
    spy.ops.length = 0
    spy.failWrite = PHOTOS_JSON

    await expect(storage.saveBook(next)).rejects.toThrow('disk full')
    // the list is opened and written once; book.json is never opened
    expect(spy.ops.map((op) => op.split(' ').slice(0, 2).join(' '))).toEqual([
      `open ${PHOTOS_JSON}`,
      `write ${PHOTOS_JSON}`,
    ])
    expect(await fileText(book.id)).toBe(bookBefore)
    expect(await fileText(book.id, PHOTOS_JSON)).toBe(listBefore)
    const reopened = await storage.loadBook(book.id)
    expect(reopened.ok && reopened.value).toEqual(book)
  })

  it('a failed book.json write after the list: old pages, the newer tray, and the next save writes both again', async () => {
    const { spy, storage } = harness()
    const { book, next } = trayAndPage()
    await storage.createBook(book)
    spy.failWrite = BOOK_JSON

    await expect(storage.saveBook(next)).rejects.toThrow('disk full')
    const reopened = await storage.loadBook(book.id)
    const crash = reopened.ok ? reopened.value : undefined
    expect(crash?.spreads).toEqual(book.spreads)
    expect(crash?.gallery).toEqual(['a1', 'a2', 'a3'])
    expect(crash?.assets.a3).toEqual({ byteSize: 3 })

    spy.failWrite = null
    spy.ops.length = 0
    expect((await storage.saveBook(next)).ok).toBe(true)
    expect(spy.ops.filter((op) => op.startsWith('open'))).toEqual([
      `open ${PHOTOS_JSON}`,
      `open ${BOOK_JSON}`,
    ])
    const saved = await storage.loadBook(book.id)
    expect(saved.ok && saved.value).toEqual(next)
  })

  it('after a book.json write that failed behind a new list, an undo to the old tray writes that tray again', async () => {
    const { spy, storage, fileText } = harness()
    const { book, next } = trayAndPage()
    await storage.createBook(book)
    const listBefore = await fileText(book.id, PHOTOS_JSON)
    spy.failWrite = BOOK_JSON
    await expect(storage.saveBook(next)).rejects.toThrow('disk full')
    expect(await fileText(book.id, PHOTOS_JSON)).not.toBe(listBefore)

    // undo: the very objects of the last good save
    spy.failWrite = null
    expect((await storage.saveBook(book)).ok).toBe(true)
    expect(await fileText(book.id, PHOTOS_JSON)).toBe(listBefore)
    const reopened = await storage.loadBook(book.id)
    expect(reopened.ok && reopened.value).toEqual(book)
  })
})
