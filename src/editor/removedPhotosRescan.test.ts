import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFsaAssetSource,
  createMemoryAssetDirectory,
  resetScanWorker,
} from '../assets'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { resetAssetSources } from '../photo/assetSources'
import {
  clearRegisteredAssetSources,
  registerAssetSource,
} from './assetSourceRegistry'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  redoBook,
  resetBookStore,
  undoBook,
} from './bookStore'
import {
  awaitFolderRescanForTests,
  resetFolderRescanForTests,
  startFolderRescan,
} from './photoRootSession'
import { resetPendingHashesForTests } from './pendingHashes'

const ROOT = 'root-removed'

type Tree = ReturnType<typeof createMemoryAssetDirectory>

function folderWith(names: readonly string[]): Tree {
  const tree = createMemoryAssetDirectory()
  names.forEach((name, index) => {
    tree.putFile(name, new Uint8Array([index + 1, 2]), 100 + index)
  })
  registerAssetSource(
    ROOT,
    createFsaAssetSource({ rootId: ROOT, directory: tree.root }),
  )
  return tree
}

async function rescan(tree: Tree): Promise<void> {
  await startFolderRescan({
    sourceRootId: ROOT,
    directory: tree.root,
    runLazy: true,
  })
  await awaitFolderRescanForTests()
}

function idOf(path: string): string {
  const { book } = getBookStoreSnapshot()
  const id = book.gallery.find((g) => book.assets[g]?.relativePath === path)
  expect(id, path).toBeDefined()
  return id ?? ''
}

function galleryPaths(): (string | undefined)[] {
  const { book } = getBookStoreSnapshot()
  return book.gallery.map((id) => book.assets[id]?.relativePath).sort()
}

function assetPaths(): (string | undefined)[] {
  const { book } = getBookStoreSnapshot()
  return Object.values(book.assets)
    .map((asset) => asset.relativePath)
    .sort()
}

/** Import the folder into an empty book (the first reading). */
async function importFolder(names: readonly string[]): Promise<Tree> {
  const tree = folderWith(names)
  resetBookStore({
    book: makeBook({ gallery: [], assets: {} }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  await rescan(tree)
  expect(galleryPaths()).toEqual([...names].sort())
  return tree
}

function removeFromTray(paths: readonly string[]): void {
  dispatchBookOp({
    type: 'removeManyFromGallery',
    assetIds: paths.map(idOf),
  })
}

describe('photos removed from the tray stay out of the book', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory())
    stubScanWorker()
    resetBookStore()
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
    resetPendingHashesForTests()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('a removed photo whose file is still in the folder does not come back on a rescan', async () => {
    const tree = await importFolder(['a.jpg', 'b.jpg'])
    const aId = idOf('a.jpg')
    removeFromTray(['b.jpg'])

    await rescan(tree)

    expect(getBookStoreSnapshot().book.gallery).toEqual([aId])
    expect(assetPaths()).not.toContain('b.jpg')
  })

  it('many removed: none of them comes back, the rest stay', async () => {
    const tree = await importFolder(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'])
    removeFromTray(['b.jpg', 'c.jpg', 'd.jpg'])

    await rescan(tree)
    await rescan(tree)

    expect(galleryPaths()).toEqual(['a.jpg'])
    expect(assetPaths()).toEqual(['a.jpg'])
  })

  it('all removed: the tray stays empty', async () => {
    const tree = await importFolder(['a.jpg', 'b.jpg'])
    removeFromTray(['a.jpg', 'b.jpg'])

    await rescan(tree)

    expect(getBookStoreSnapshot().book.gallery).toEqual([])
    expect(getBookStoreSnapshot().book.assets).toEqual({})
  })

  it('a removed file changed on the disk (other size or date) is a new photo', async () => {
    const tree = await importFolder(['a.jpg', 'b.jpg', 'c.jpg'])
    const oldB = idOf('b.jpg')
    removeFromTray(['b.jpg', 'c.jpg'])
    tree.putFile('b.jpg', new Uint8Array([7, 7, 7]), 101)
    tree.putFile('c.jpg', new Uint8Array([3, 2]), 999)

    await rescan(tree)

    expect(galleryPaths()).toEqual(['a.jpg', 'b.jpg', 'c.jpg'])
    expect(idOf('b.jpg')).not.toBe(oldB)
  })

  it('another book on the same folder keeps its photo of the removed file', async () => {
    const tree = await importFolder(['a.jpg', 'b.jpg'])
    removeFromTray(['b.jpg'])
    expect(getBookStoreSnapshot().book.removedPhotos).toHaveLength(1)

    // a second book on the folder, b.jpg in its tray
    resetBookStore({
      book: makeBook({
        id: 'other-book',
        gallery: ['ob'],
        assets: {
          ob: {
            sourceRootId: ROOT,
            relativePath: 'b.jpg',
            byteSize: 2,
            mtimeMs: 101,
          },
        },
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    await rescan(tree)

    expect(galleryPaths()).toEqual(['a.jpg', 'b.jpg'])
    expect(getBookStoreSnapshot().book.gallery).toContain('ob')
  })

  it('Undo and Redo after a removal neither bring the photo back nor forget it', async () => {
    const tree = folderWith(['a.jpg', 'b.jpg'])
    const spread = makeSpread({ frames: [makeFrame({ id: 'f1' })] })
    resetBookStore({
      book: makeBook({ gallery: [], assets: {}, spreads: [spread] }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    await rescan(tree)
    const bId = idOf('b.jpg')
    dispatchBookOp({
      type: 'place',
      spreadId: spread.id,
      frameId: 'f1',
      assetId: bId,
    })
    removeFromTray(['b.jpg'])

    undoBook()
    expect(getBookStoreSnapshot().book.gallery).not.toContain(bId)
    redoBook()
    undoBook()
    await rescan(tree)

    expect(galleryPaths()).toEqual(['a.jpg'])
    expect(getBookStoreSnapshot().book.removedPhotos).toEqual([
      {
        sourceRootId: ROOT,
        relativePath: 'b.jpg',
        byteSize: 2,
        mtimeMs: 101,
      },
    ])
  })
})
