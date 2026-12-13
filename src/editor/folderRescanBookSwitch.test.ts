import assert from 'node:assert/strict'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFsaAssetSource,
  createMemoryAssetDirectory,
  resetScanWorker,
} from '../assets'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import { resetAssetSources } from '../photo/assetSources'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
  type LibraryStorage,
} from '../project'
import {
  clearRegisteredAssetSources,
  registerAssetSource,
} from './assetSourceRegistry'
import { getBookStoreSnapshot, resetBookStore } from './bookStore'
import { resetPendingHashesForTests } from './pendingHashes'
import * as photoRootSession from './photoRootSession'
import {
  awaitFolderRescanForTests,
  resetFolderRescanForTests,
  startFolderRescan,
} from './photoRootSession'
import {
  configureProjectSession,
  createBookInLibrary,
  createLibrary,
  leaveEditorForLibrary,
  openBookFromLibrary,
  resetProjectSessionForTests,
} from './projectSession'

const ROOT_A = 'root-book-a'
const PHOTO_COUNT = 40

function galleryPaths(): string[] {
  const { book } = getBookStoreSnapshot()
  return book.gallery.map((id) => book.assets[id]?.relativePath ?? '')
}

async function savedPaths(
  storage: LibraryStorage,
  bookId: string,
): Promise<string[]> {
  const loaded = await storage.loadBook(bookId)
  assert(loaded.ok, 'expected the saved book')
  return Object.values(loaded.value.assets).map(
    (asset) => asset.relativePath ?? '',
  )
}

/** Library with books B and A (A open) and A's folder with a gated walk. */
async function openBookAWithSlowFolder() {
  const storage = createMemoryLibraryStorage()
  configureProjectSession({
    session: createMemorySessionState(),
    createStorage: () => storage,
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

  const tree = createMemoryAssetDirectory()
  for (let i = 0; i < PHOTO_COUNT; i += 1) {
    tree.putFile(`a-${String(i)}.jpg`, new Uint8Array([i + 1]), i + 1)
  }
  const source = createFsaAssetSource({ rootId: ROOT_A, directory: tree.root })
  registerAssetSource(ROOT_A, source)
  let releaseWalk!: () => void
  const walkGate = new Promise<void>((resolve) => {
    releaseWalk = resolve
  })
  const realScan = source.scanRoot.bind(source)
  const scanSpy = vi
    .spyOn(source, 'scanRoot')
    .mockImplementation(async (rootId) => {
      await walkGate
      return realScan(rootId)
    })
  return {
    storage,
    tree,
    bookA: bookA.value.id,
    bookB: bookB.value.id,
    scanSpy,
    releaseWalk,
  }
}

describe('folder re-scan across a book switch', () => {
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
    resetScanWorker()
    clearRegisteredAssetSources()
    resetAssetSources()
    resetBookStore()
    resetProjectSessionForTests()
    resetPendingHashesForTests()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("a re-scan of book A still running when the user opens book B adds none of A's photos to B or its saved book", async () => {
    const { storage, tree, bookB, scanSpy, releaseWalk } =
      await openBookAWithSlowFolder()
    // Regrant / reopen re-scan of A runs detached from the chrome busy flags.
    const rescan = startFolderRescan({
      sourceRootId: ROOT_A,
      directory: tree.root,
      runLazy: true,
    })
    await vi.waitFor(() => {
      expect(scanSpy).toHaveBeenCalled()
    })
    const cancelSpy = vi.spyOn(photoRootSession, 'cancelFolderRescan')

    await leaveEditorForLibrary()
    const leaveCancelled = cancelSpy.mock.calls.length > 0
    const opened = await openBookFromLibrary(bookB)
    assert(opened.ok, 'expected book B open')
    releaseWalk()
    await rescan
    await awaitFolderRescanForTests()

    expect(getBookStoreSnapshot().book.id).toBe(bookB)
    expect(galleryPaths()).toEqual([])
    expect(photoRootSession.getFolderRescanProgress()).toBeNull()
    await leaveEditorForLibrary()
    expect(await savedPaths(storage, bookB)).toEqual([])
    expect(leaveCancelled).toBe(true)
  })

  it("reopening book A after the interrupted re-scan still imports all of A's photos", async () => {
    const { storage, tree, bookA, bookB, releaseWalk } =
      await openBookAWithSlowFolder()
    const interrupted = startFolderRescan({
      sourceRootId: ROOT_A,
      directory: tree.root,
      runLazy: true,
    })
    await leaveEditorForLibrary()
    const openedB = await openBookFromLibrary(bookB)
    assert(openedB.ok, 'expected book B open')
    releaseWalk()
    await interrupted
    await awaitFolderRescanForTests()
    await leaveEditorForLibrary()

    const reopened = await openBookFromLibrary(bookA)
    assert(reopened.ok, 'expected book A open')
    // As restoreBySourceRootId does on reopen: register the granted folder.
    registerAssetSource(
      ROOT_A,
      createFsaAssetSource({ rootId: ROOT_A, directory: tree.root }),
    )
    await startFolderRescan({
      sourceRootId: ROOT_A,
      directory: tree.root,
      runLazy: true,
    })
    await awaitFolderRescanForTests()

    const expected = Array.from(
      { length: PHOTO_COUNT },
      (_, i) => `a-${String(i)}.jpg`,
    ).sort()
    expect(galleryPaths().sort()).toEqual(expected)
    await leaveEditorForLibrary()
    expect((await savedPaths(storage, bookA)).sort()).toEqual(expected)
    expect(await savedPaths(storage, bookB)).toEqual([])
  })
})
