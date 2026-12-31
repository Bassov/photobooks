import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFsaAssetSource,
  createMemoryAssetDirectory,
  resetScanWorker,
  type ScannedEntry,
} from '../assets'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import type { Asset } from '../core'
import {
  awaitPendingGalleryFlush,
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
} from './bookStore'
import { IMPORT_BODY_READ_CAP } from './importBodyReads'
import { importPhotoFiles, type ImportProgress } from './importPhotos'
import { importScannedEntriesInBatches } from './photoRootSession'
import { resetPendingHashesForTests } from './pendingHashes'

type DecodeItems = readonly { assetId: string; file: File }[]
interface DecodeOptions {
  onProgress?: (state: ImportProgress) => void
}
const runImportBatch = vi.hoisted(() =>
  vi.fn<
    (
      items: DecodeItems,
      options?: DecodeOptions,
    ) => Promise<{ results: never[]; errors: never[] }>
  >(() => Promise.resolve({ results: [], errors: [] })),
)

vi.mock('../photo/assetPool', async () => {
  const actual =
    await vi.importActual<typeof import('../photo/assetPool')>(
      '../photo/assetPool',
    )
  return {
    ...actual,
    runImportBatch: (items: DecodeItems, options?: DecodeOptions) =>
      runImportBatch(items, options),
  }
})

// The memory folder's Files carry no MIME type: take every one as a photo.
vi.mock('../photo/pickPhotos', async () => {
  const actual = await vi.importActual<typeof import('../photo/pickPhotos')>(
    '../photo/pickPhotos',
  )
  return {
    ...actual,
    partitionImportFiles: (files: readonly File[]) => ({
      accepted: [...files],
      rejected: [],
      skipped: [],
    }),
  }
})

const ROOT = 'root'
const MTIME = 1_700_000_000_000
const BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47])
// two batches of the read
const COUNT = IMPORT_BODY_READ_CAP * 2

function photoPath(i: number): string {
  return `album/p${String(i).padStart(3, '0')}.png`
}

/** A walked folder of `COUNT` photos, with list-first placeholders `id-<i>` in the gallery. */
async function walkedFolder(): Promise<{
  tree: ReturnType<typeof createMemoryAssetDirectory>
  entries: ScannedEntry[]
}> {
  const tree = createMemoryAssetDirectory()
  for (let i = 0; i < COUNT; i += 1) {
    tree.putFile(photoPath(i), BYTES, MTIME + i)
  }
  const scanned = await createFsaAssetSource({
    rootId: ROOT,
    directory: tree.root,
  }).scanRoot(ROOT)
  const entries = scanned.ok ? [...scanned.value] : []
  entries.sort((a, b) => a.relativePath.localeCompare(b.relativePath))
  const gallery: string[] = []
  const assets: Record<string, Asset> = {}
  for (let i = 0; i < COUNT; i += 1) {
    const id = `id-${String(i)}`
    gallery.push(id)
    assets[id] = {
      sourceRootId: ROOT,
      relativePath: photoPath(i),
      byteSize: BYTES.byteLength,
      mtimeMs: MTIME + i,
    }
  }
  resetBookStore({
    book: { ...getBookStoreSnapshot().book, gallery, assets },
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  return { tree, entries }
}

describe('a tile removed while its folder is read', () => {
  beforeEach(() => {
    stubScanWorker()
    resetPendingHashesForTests()
    resetBookStore()
  })

  afterEach(() => {
    delete window.__pbHoldRead
    resetScanWorker()
    resetPendingHashesForTests()
    resetBookStore()
    vi.restoreAllMocks()
  })

  it.each([
    ['a library book', true],
    ['a session book', false],
  ])(
    'in %s stays removed: the later batch that holds its file adds it again under no id',
    async (_label, libraryBacked) => {
      const { tree, entries } = await walkedFolder()
      expect(entries).toHaveLength(COUNT)
      const removedIndex = COUNT - 1
      const removedId = `id-${String(removedIndex)}`
      const removedPath = photoPath(removedIndex)
      const decoded: string[] = []
      runImportBatch.mockImplementation((items) => {
        decoded.push(...items.map((item) => item.assetId))
        return Promise.resolve({ results: [], errors: [] })
      })
      const held: number[] = []
      // before the second batch: the user removes a tile that batch holds
      window.__pbHoldRead = (batch) => {
        held.push(batch)
        if (batch === 1) {
          dispatchBookOp({
            type: 'removeManyFromGallery',
            assetIds: [removedId],
          })
        }
        return undefined
      }

      const result = await importScannedEntriesInBatches(tree.root, entries, {
        sourceRootId: ROOT,
        libraryBacked,
        listAlreadyEnqueued: true,
        onProgress: vi.fn(),
        onErrors: vi.fn(),
      })
      await awaitPendingGalleryFlush(() => Promise.resolve())

      expect(held).toEqual([0, 1])
      expect(result.errors).toEqual([])
      const book = getBookStoreSnapshot().book
      const withPath = book.gallery.filter(
        (id) => book.assets[id]?.relativePath === removedPath,
      )
      expect(withPath).toEqual([])
      expect(book.gallery).toHaveLength(COUNT - 1)
      expect(book.removedPhotos).toEqual([
        expect.objectContaining({
          sourceRootId: ROOT,
          relativePath: removedPath,
        }),
      ])
      // every other file found its own placeholder; the removed one is not decoded
      expect(decoded).toEqual(
        entries.slice(0, removedIndex).map((_, i) => `id-${String(i)}`),
      )
    },
  )

  it('a batch whose listed file was removed counts it done: its progress reaches the batch total', async () => {
    await walkedFolder()
    dispatchBookOp({ type: 'removeManyFromGallery', assetIds: ['id-2'] })
    stubDecodeWithProgress()
    const told: ImportProgress[] = []

    await importPhotoFiles([0, 1, 2].map(folderFile), {
      source: 'folder',
      sourceRootId: ROOT,
      libraryBacked: true,
      listAlreadyEnqueued: true,
      onProgress: (state) => told.push(state),
    })
    await awaitPendingGalleryFlush(() => Promise.resolve())

    expect(told.at(-1)).toMatchObject({ total: 3, completed: 3 })
    expect(pathsInGallery(photoPath(2))).toEqual([])
  })

  it('a pick that lists nothing first adds a removed file again (the person picked it)', async () => {
    await walkedFolder()
    dispatchBookOp({ type: 'removeManyFromGallery', assetIds: ['id-2'] })
    stubDecodeWithProgress()

    await importPhotoFiles([folderFile(2)], {
      source: 'folder',
      sourceRootId: ROOT,
      libraryBacked: true,
    })
    await awaitPendingGalleryFlush(() => Promise.resolve())

    expect(pathsInGallery(photoPath(2))).toHaveLength(1)
  })
})

/** The file of photo `i` as a folder read hands it over (its path in the folder). */
function folderFile(i: number): File {
  const file = new File([BYTES], `p${String(i).padStart(3, '0')}.png`, {
    lastModified: MTIME + i,
  })
  Object.defineProperty(file, 'webkitRelativePath', { value: photoPath(i) })
  return file
}

/** Decode stub that reports every item of a batch done. */
function stubDecodeWithProgress(): void {
  runImportBatch.mockImplementation((items, options) => {
    options?.onProgress?.({
      total: items.length,
      completed: items.length,
      errors: [],
      running: false,
    })
    return Promise.resolve({ results: [], errors: [] })
  })
}

function pathsInGallery(relativePath: string): string[] {
  const book = getBookStoreSnapshot().book
  return book.gallery.filter(
    (id) => book.assets[id]?.relativePath === relativePath,
  )
}
