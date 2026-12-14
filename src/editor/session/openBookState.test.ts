import assert from 'node:assert/strict'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook } from '../../core/testing/fixtures'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
} from '../../project'
import { getBookStoreSnapshot, resetBookStore } from '../bookStore'
import {
  configureProjectSession,
  createBookInLibrary,
  createLibrary,
  leaveEditorForLibrary,
  openBookFromLibrary,
  resetProjectSessionForTests,
} from '../projectSession'
import {
  openBookResetNames,
  registerOpenBookReset,
  resetOpenBookState,
} from './openBookState'

async function libraryWithTwoBooks(): Promise<{ bookB: string }> {
  configureProjectSession({
    session: createMemorySessionState(),
    createStorage: () => createMemoryLibraryStorage(),
    pickDirectory: () =>
      Promise.resolve({
        id: 'library',
      } as unknown as FileSystemDirectoryHandle),
  })
  await createLibrary()
  const bookB = await createBookInLibrary('B')
  assert(bookB.ok, 'expected book B')
  await leaveEditorForLibrary()
  const bookA = await createBookInLibrary('A')
  assert(bookA.ok, 'expected book A')
  return { bookB: bookB.value.id }
}

describe('resetOpenBookState', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory())
    resetBookStore()
    resetProjectSessionForTests()
  })

  afterEach(() => {
    resetBookStore()
    resetProjectSessionForTests()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('resets a registered store when another book opens and when the book closes', async () => {
    const { bookB } = await libraryWithTwoBooks()
    const reset = vi.fn()
    const unregister = registerOpenBookReset('test-store', reset)
    try {
      const opened = await openBookFromLibrary(bookB)
      assert(opened.ok, 'expected book B open')
      const afterSwitch = reset.mock.calls.length

      await leaveEditorForLibrary()

      expect(afterSwitch).toBeGreaterThan(0)
      expect(reset.mock.calls.length).toBeGreaterThan(afterSwitch)
    } finally {
      unregister()
    }
  })

  it('runs every registered reset before the next book lands in the book store', () => {
    const seen: string[] = []
    const unregister = registerOpenBookReset('test-store', () => {
      seen.push(getBookStoreSnapshot().book.id)
    })
    resetOpenBookState({
      book: makeBook({ id: 'book-a' }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    resetOpenBookState({
      book: makeBook({ id: 'book-b' }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    unregister()

    expect(seen.slice(-1)).toEqual(['book-a'])
    expect(getBookStoreSnapshot().book.id).toBe('book-b')
  })

  it('an unregistered store is no longer reset; a stale unregister keeps the newer registration', () => {
    const first = vi.fn()
    const second = vi.fn()
    const unregisterFirst = registerOpenBookReset('test-store', first)
    const unregisterSecond = registerOpenBookReset('test-store', second)
    unregisterFirst()
    resetOpenBookState()
    unregisterSecond()
    resetOpenBookState()

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
    expect(openBookResetNames()).not.toContain('test-store')
  })

  it('registers every per-book editor store found leaking across a switch', () => {
    expect(openBookResetNames()).toEqual([
      'textEdit',
      'frameSelection',
      'gallerySelection',
      'camera',
      'importErrors',
      'relink',
      'filmstripGridFocus',
    ])
  })
})
