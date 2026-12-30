import assert from 'node:assert/strict'
import { describe, expect, it } from 'vitest'
import { makeBook } from '../core/testing/fixtures'
import { bookTextState } from './diskState'
import { loadBookTextSync } from './fsa/bookLoadWorkerClient'
import { createFsaLibraryStorage } from './fsa/fsaLibraryStorage'
import { BOOK_JSON, BOOKS_DIR } from './fsa/layout'
import {
  createMemoryDirectory,
  readMemoryFileText,
} from './fsa/memoryDirectory'
import { createMemoryLibraryStorage } from './memory'

/* The disk state an adapter reports for a book: the `book.json` text it last read or wrote, so the edit
   journal can tell a file it follows from one another writer left. */

const storageOn = (root = createMemoryDirectory()) => ({
  root,
  storage: createFsaLibraryStorage({ root, loadBookText: loadBookTextSync }),
})

describe('book disk state', () => {
  it('equal texts are one state; another text is another', () => {
    expect(bookTextState('{"a":1}')).toBe(bookTextState('{"a":1}'))
    expect(bookTextState('{"a":1}')).not.toBe(bookTextState('{"a":2}'))
    expect(bookTextState('')).not.toBe(bookTextState(' '))
  })

  it('FSA: the state of the file read, of the file written, and the one a save is about to write', async () => {
    const { root, storage } = storageOn()
    const book = makeBook({ id: 'b1', title: 'Lake' })
    assert((await storage.createBook(book)).ok, 'expected create')
    const onDisk = async () =>
      bookTextState(
        (await readMemoryFileText(root, [BOOKS_DIR, 'b1', BOOK_JSON])) ?? '',
      )
    expect(storage.bookDiskState?.('b1')).toBe(await onDisk())

    const announced: string[] = []
    const saved = await storage.saveBook(
      { ...book, title: 'Sea' },
      {
        beforeWrite: (state) => {
          announced.push(state)
          return Promise.resolve()
        },
      },
    )
    assert(saved.ok, 'expected save')
    expect(announced).toEqual([await onDisk()])
    expect(storage.bookDiskState?.('b1')).toBe(await onDisk())

    // Another writer (another tab, computer or browser) on the same folder: the next read tells.
    const other = storageOn(root).storage
    assert((await other.loadBook('b1')).ok, 'expected load')
    assert(
      (await other.saveBook({ ...book, title: 'Elsewhere' })).ok,
      'expected the other save',
    )
    expect(storage.bookDiskState?.('b1')).not.toBe(await onDisk())
    assert((await storage.loadBook('b1')).ok, 'expected load')
    expect(storage.bookDiskState?.('b1')).toBe(await onDisk())

    assert((await storage.deleteBook('b1')).ok, 'expected delete')
    expect(storage.bookDiskState?.('b1')).toBeUndefined()
  })

  it('FSA: a write that fails leaves no state known', async () => {
    const { storage } = storageOn()
    const book = makeBook({ id: 'b1' })
    assert((await storage.createBook(book)).ok, 'expected create')
    await expect(
      storage.saveBook(book, {
        beforeWrite: () => Promise.reject(new Error('disk')),
      }),
    ).rejects.toThrow('disk')
    expect(storage.bookDiskState?.('b1')).toBeUndefined()
  })

  it('memory: the same rules', async () => {
    const storage = createMemoryLibraryStorage()
    const book = makeBook({ id: 'b1' })
    assert((await storage.createBook(book)).ok, 'expected create')
    const created = storage.bookDiskState?.('b1')
    const announced: string[] = []
    await storage.saveBook(
      { ...book, title: 'Sea' },
      {
        beforeWrite: (state) => {
          announced.push(state)
          return Promise.resolve()
        },
      },
    )
    expect(announced).toEqual([storage.bookDiskState?.('b1')])
    expect(announced[0]).not.toBe(created)
    expect((await storage.loadBook('missing')).ok).toBe(false)
    expect(storage.bookDiskState?.('missing')).toBeUndefined()

    // The write waits for the announcement; meanwhile no state is known and the old book is stored.
    let release: () => void = () => undefined
    const saving = storage.saveBook(
      { ...book, title: 'Held' },
      {
        beforeWrite: () =>
          new Promise<void>((resolve) => {
            release = resolve
          }),
      },
    )
    await Promise.resolve()
    expect(storage.bookDiskState?.('b1')).toBeUndefined()
    const during = await storage.loadBook('b1')
    assert(during.ok, 'expected load')
    expect(during.value.title).toBe('Sea')
    release()
    assert((await saving).ok, 'expected save')
    const after = await storage.loadBook('b1')
    assert(after.ok, 'expected load')
    expect(after.value.title).toBe('Held')

    // A book gone since its last read has no state.
    assert((await storage.deleteBook('b1')).ok, 'expected delete')
    expect((await storage.loadBook('b1')).ok).toBe(false)
    expect(storage.bookDiskState?.('b1')).toBeUndefined()
  })
})
