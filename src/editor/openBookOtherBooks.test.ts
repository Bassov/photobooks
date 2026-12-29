import assert from 'node:assert/strict'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFsaAssetSource,
  createMemoryAssetDirectory,
  resetScanWorker,
} from '../assets'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import { makeBook } from '../core/testing/fixtures'
import { resetAssetSources } from '../photo/assetSources'
import { createMemorySessionState } from '../project'
import { loadBookTextSync } from '../project/fsa/bookLoadWorkerClient'
import { createFakeBrowserDirectory } from '../project/fsa/browserDirectory.test-helpers'
import { createFsaLibraryStorage } from '../project/fsa/fsaLibraryStorage'
import { createMemoryDirectory } from '../project/fsa/memoryDirectory'
import * as sourceRootHandles from '../project/session/browserSourceRootHandles'
import {
  clearRegisteredAssetSources,
  registerAssetSource,
} from './assetSourceRegistry'
import { getBookStoreSnapshot, resetBookStore } from './bookStore'
import { IMPORT_BODY_READ_CAP } from './importBodyReads'
import { resetPendingHashesForTests } from './pendingHashes'
import {
  awaitFolderRescanForTests,
  getFolderRescanProgress,
  resetFolderRescanForTests,
  resetPhotoRootSessionForTests,
  startFolderRescan,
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
    // The folder check runs behind the open editor (reopen-before-folder-check):
    // wait for its reads instead of a rescan it may not have started yet.
    // Listing + one load per other book, now after the gate released.
    await vi.waitFor(() => {
      expect(otherBooks(reads)).toHaveLength(2 * (BOOK_COUNT - 1))
    })
    await awaitFolderRescanForTests()

    expect(insideGate).toBe(0)
    const others = otherBooks(reads)
    expect(others.filter((read) => read.busy)).toEqual([])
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

describe('startFolderRescan loadOtherBookAssets', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory())
    stubScanWorker()
    clearRegisteredAssetSources()
    resetAssetSources()
    resetFolderRescanForTests()
    resetPendingHashesForTests()
    resetBookStore({
      book: makeBook({
        id: 'book-a',
        gallery: ['a0'],
        assets: { a0: { sourceRootId: ROOT, relativePath: 'a-0.jpg' } },
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  })

  afterEach(() => {
    resetFolderRescanForTests()
    resetScanWorker()
    clearRegisteredAssetSources()
    resetAssetSources()
    resetBookStore()
    resetPendingHashesForTests()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  function folder() {
    const tree = createMemoryAssetDirectory()
    tree.putFile('a-0.jpg', new Uint8Array([1]), 1)
    const source = createFsaAssetSource({ rootId: ROOT, directory: tree.root })
    registerAssetSource(ROOT, source)
    return { tree, source }
  }

  const goneRefs = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      assetId: `other-${String(i)}`,
      relativePath: `gone-${String(i)}.jpg`,
    }))

  it('loads other books only after the call resolves, then verifies their photos', async () => {
    const { tree, source } = folder()
    const resolveSpy = vi.spyOn(source, 'resolveFile')
    const load = vi.fn(() => Promise.resolve(goneRefs(2)))

    await startFolderRescan({
      sourceRootId: ROOT,
      directory: tree.root,
      loadOtherBookAssets: load,
      runLazy: true,
    })
    expect(load).not.toHaveBeenCalled()
    await awaitFolderRescanForTests()

    expect(load).toHaveBeenCalledTimes(1)
    expect(resolveSpy.mock.calls.map(([, path]) => path)).toEqual([
      'gone-0.jpg',
      'gone-1.jpg',
    ])
    expect(getFolderRescanProgress()).toBeNull()
  })

  it('stops verifying other books once another book opens', async () => {
    const { tree, source } = folder()
    const resolveSpy = vi
      .spyOn(source, 'resolveFile')
      .mockImplementation(() => {
        resetBookStore({
          book: makeBook({ id: 'book-b' }),
          sessionMeta: new Map(),
          importRunning: false,
          importExpectedCount: 0,
        })
        return Promise.resolve({ ok: false, code: 'not-found' })
      })

    await startFolderRescan({
      sourceRootId: ROOT,
      directory: tree.root,
      loadOtherBookAssets: () =>
        Promise.resolve(goneRefs(IMPORT_BODY_READ_CAP + 3)),
      runLazy: true,
    })
    await awaitFolderRescanForTests()

    expect(resolveSpy).toHaveBeenCalledTimes(1)
    expect(getBookStoreSnapshot().book.gallery).toEqual([])
    expect(getFolderRescanProgress()).toBeNull()
  })
})
