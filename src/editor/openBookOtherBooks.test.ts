import assert from 'node:assert/strict'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetScanWorker } from '../assets'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import { makeBook } from '../core/testing/fixtures'
import { resetAssetSources } from '../photo/assetSources'
import { createMemorySessionState } from '../project'
import { loadBookTextSync } from '../project/fsa/bookLoadWorkerClient'
import { createFakeBrowserDirectory } from '../project/fsa/browserDirectory.test-helpers'
import { createFsaLibraryStorage } from '../project/fsa/fsaLibraryStorage'
import { createMemoryDirectory } from '../project/fsa/memoryDirectory'
import * as sourceRootHandles from '../project/session/browserSourceRootHandles'
import { clearRegisteredAssetSources } from './assetSourceRegistry'
import { resetBookStore } from './bookStore'
import { resetPendingHashesForTests } from './pendingHashes'
import {
  awaitFolderRescanForTests,
  resetFolderRescanForTests,
  resetPhotoRootSessionForTests,
} from './photoRootSession'
import {
  configureProjectSession,
  createLibrary,
  getProjectSessionSnapshot,
  leaveEditorForLibrary,
  openBookFromLibrary,
  resetProjectSessionForTests,
} from './projectSession'

const ROOT = 'shared-photos'
const BOOK_COUNT = 20
const OPENED = 'book-0'

interface BookRead {
  bookId: string
  busy: boolean
}

/** FSA library of 20 books sharing one granted photo folder; counts book.json parses. */
async function libraryOfTwentyBooks() {
  const reads: BookRead[] = []
  const storage = createFsaLibraryStorage({
    root: createMemoryDirectory(),
    loadBookText: (text) => {
      const { id } = JSON.parse(text) as { id: string }
      reads.push({ bookId: id, busy: getProjectSessionSnapshot().actionBusy })
      return loadBookTextSync(text)
    },
  })
  configureProjectSession({
    session: createMemorySessionState(),
    createStorage: () => storage,
    pickDirectory: () =>
      Promise.resolve({
        id: 'library',
      } as unknown as FileSystemDirectoryHandle),
  })
  assert((await createLibrary()).ok, 'expected the library')
  await leaveEditorForLibrary()

  const folder = createFakeBrowserDirectory({ name: 'Photos' })
  for (let i = 0; i < BOOK_COUNT; i += 1) {
    const path = `p-${String(i)}.jpg`
    folder.writeFile(path, new Uint8Array([i + 1]))
    const assetId = `asset-${String(i)}`
    const created = await storage.createBook(
      makeBook({
        id: `book-${String(i)}`,
        gallery: [assetId],
        assets: { [assetId]: { sourceRootId: ROOT, relativePath: path } },
      }),
    )
    assert(created.ok, 'expected the seeded book')
  }
  vi.spyOn(sourceRootHandles, 'getBookPhotoRoot').mockResolvedValue({
    ok: true,
    value: { sourceRootId: ROOT, label: 'Photos' },
  })
  vi.spyOn(sourceRootHandles, 'recallSourceRootHandle').mockResolvedValue({
    ok: true,
    value: folder,
  })
  reads.length = 0
  return { reads }
}

const otherBooks = (reads: readonly BookRead[]): BookRead[] =>
  reads.filter((read) => read.bookId !== OPENED)

describe('opening a book in a 20-book library', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory())
    stubScanWorker()
    resetBookStore()
    resetProjectSessionForTests()
    clearRegisteredAssetSources()
    resetAssetSources()
    resetFolderRescanForTests()
    resetPendingHashesForTests()
  })

  afterEach(() => {
    resetFolderRescanForTests()
    resetPhotoRootSessionForTests()
    resetScanWorker()
    clearRegisteredAssetSources()
    resetAssetSources()
    resetBookStore()
    resetProjectSessionForTests()
    resetPendingHashesForTests()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("reads no other book's book.json while the open holds the busy gate", async () => {
    const { reads } = await libraryOfTwentyBooks()

    const opened = await openBookFromLibrary(OPENED)
    assert(opened.ok, 'expected the book open')
    const insideGate = otherBooks(reads).length
    expect(getProjectSessionSnapshot().actionBusy).toBe(false)
    await awaitFolderRescanForTests()

    expect(insideGate).toBe(0)
    const others = otherBooks(reads)
    expect(others.filter((read) => read.busy)).toEqual([])
    // Listing + one load per other book, now after the gate released.
    expect(others).toHaveLength(2 * (BOOK_COUNT - 1))
  })

  it('leaving the book right after it opens stops reading the other books', async () => {
    const { reads } = await libraryOfTwentyBooks()

    const opened = await openBookFromLibrary(OPENED)
    assert(opened.ok, 'expected the book open')
    await leaveEditorForLibrary()
    await awaitFolderRescanForTests()

    expect(otherBooks(reads).length).toBeLessThanOrEqual(BOOK_COUNT - 1)
  })
})
