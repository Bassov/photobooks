import { describe, expect, it } from 'vitest'

import type { Book } from '../../core'
import { makeBookWithAsset } from '../../core/testing/fixtures'
import { loadBookTextSync } from './bookLoadWorkerClient'
import { createFakeBrowserDirectory } from './browserDirectory.test-helpers'
import { createFsaLibraryStorage } from './fsaLibraryStorage'
import { fromFileSystemDirectoryHandle } from './handles'
import { BOOK_JSON } from './layout'

/*
 * The save of `book.json` stays atomic: the whole file is serialised before a
 * writable opens, goes out in one write, and lands only when the writable
 * closes (File System Access commits a swap file on close). A save that fails
 * on the way leaves the previous file whole.
 */

interface Spy {
  ops: string[]
  failWrite: boolean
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
            return spy.failWrite && target.name === BOOK_JSON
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
  const spy: Spy = { ops: [], failWrite: false }
  const fake =
    createFakeBrowserDirectory() as unknown as FileSystemDirectoryHandle
  const root = fromFileSystemDirectoryHandle(spyDirectory(fake, spy))
  const storage = createFsaLibraryStorage({
    root,
    loadBookText: loadBookTextSync,
  })
  const fileText = async (id: string) =>
    (await (await root.getDirectory('books')).getDirectory(id))
      .getFile(BOOK_JSON)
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
    spy.failWrite = true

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
