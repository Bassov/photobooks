import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFsaAssetSource,
  createMemoryAssetDirectory,
  resetScanWorker,
  type ScannedEntry,
} from '../assets'
import * as resolveModule from '../assets/resolveRelativeFile'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import type { Asset } from '../core'
import * as bookStore from './bookStore'
import { enqueueScannedGalleryList } from './enqueueScannedGalleryList'
import {
  awaitPendingGalleryFlush,
  getBookStoreSnapshot,
  removeFailedImportAsset,
  resetBookStore,
} from './bookStore'
import * as importBodyReads from './importBodyReads'
import { importPhotoFiles } from './importPhotos'
import { importScannedEntriesInBatches } from './photoRootSession'
import { resetPendingHashesForTests } from './pendingHashes'

type DecodeItems = readonly { assetId: string; file: File }[]
const runImportBatch = vi.hoisted(() =>
  vi.fn<(items: DecodeItems) => Promise<{ results: never[]; errors: never[] }>>(
    () => Promise.resolve({ results: [], errors: [] }),
  ),
)

vi.mock('../photo/assetPool', async () => {
  const actual =
    await vi.importActual<typeof import('../photo/assetPool')>(
      '../photo/assetPool',
    )
  return {
    ...actual,
    runImportBatch: (items: DecodeItems) => runImportBatch(items),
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

function photoPath(i: number): string {
  return `album/p${String(i).padStart(3, '0')}.png`
}

/** A folder of `count` photos, walked, with list-first placeholders `id-<i>` in the gallery. */
async function walkedFolder(count: number): Promise<{
  tree: ReturnType<typeof createMemoryAssetDirectory>
  entries: ScannedEntry[]
}> {
  const tree = createMemoryAssetDirectory()
  for (let i = 0; i < count; i += 1) {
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
  for (let i = 0; i < count; i += 1) {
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

/** Decode stub: records the ids each batch decodes, in order. */
function stubDecode(): string[] {
  const decoded: string[] = []
  runImportBatch.mockImplementation((items) => {
    decoded.push(...items.map((item) => item.assetId))
    return Promise.resolve({ results: [], errors: [] })
  })
  return decoded
}

function need<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('missing test value')
  }
  return value
}

function read(
  tree: ReturnType<typeof createMemoryAssetDirectory>,
  entries: readonly ScannedEntry[],
): ReturnType<typeof importScannedEntriesInBatches> {
  return importScannedEntriesInBatches(tree.root, entries, {
    sourceRootId: ROOT,
    libraryBacked: true,
    listAlreadyEnqueued: true,
    onProgress: vi.fn(),
    onErrors: vi.fn(),
  })
}

/** Make the walk's File of `entry` read as a file changed or gone since the walk. */
function staleWalkedFile(entry: ScannedEntry): void {
  const file = entry.file
  if (file === undefined) {
    throw new Error('walk carried no File')
  }
  Object.defineProperty(file, 'slice', {
    value: () => ({
      arrayBuffer: () =>
        Promise.reject(new DOMException('changed', 'NotReadableError')),
    }),
  })
}

describe('a folder read builds its indexes once', () => {
  beforeEach(() => {
    stubScanWorker()
    resetPendingHashesForTests()
    resetBookStore()
  })

  afterEach(() => {
    resetScanWorker()
    resetPendingHashesForTests()
    resetBookStore()
    vi.restoreAllMocks()
  })

  it('reads 160 photos with each index built once and no path resolved again', async () => {
    const { tree, entries } = await walkedFolder(160)
    expect(entries).toHaveLength(160)
    expect(entries.every((entry) => entry.file !== undefined)).toBe(true)
    const decoded = stubDecode()
    const reuseIndex = vi.spyOn(importBodyReads, 'buildReuseIndex')
    const matcher = vi.spyOn(bookStore, 'getGalleryScanMatcher')
    const resolve = vi.spyOn(resolveModule, 'resolveRelativeFile')

    await read(tree, entries)

    expect(reuseIndex).toHaveBeenCalledTimes(1)
    expect(matcher).toHaveBeenCalledTimes(1)
    expect(resolve).not.toHaveBeenCalled()
    // Every file found its own placeholder, none minted a second row.
    expect(decoded).toEqual(entries.map((_, i) => `id-${String(i)}`))
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(160)
  })

  it('reads a walk handed over in portions in one run: each index built once, batches and count on across portions', async () => {
    const { tree, entries } = await walkedFolder(160)
    const decoded = stubDecode()
    const reuseIndex = vi.spyOn(importBodyReads, 'buildReuseIndex')
    const matcher = vi.spyOn(bookStore, 'getGalleryScanMatcher')
    // the walk's portions after its first: 40 (a batch cut short at 8), none, then the rest
    const portions: (readonly ScannedEntry[] | null)[] = [
      entries.slice(20, 60),
      [],
      entries.slice(60),
      null,
    ]
    const more = vi.fn(() => Promise.resolve(portions.shift() ?? null))
    const held: number[] = []
    window.__pbHoldRead = (batch) => {
      held.push(batch)
      return undefined
    }
    const told: { total: number; completed: number }[] = []

    try {
      const result = await importScannedEntriesInBatches(
        tree.root,
        entries.slice(0, 20),
        {
          sourceRootId: ROOT,
          libraryBacked: true,
          listAlreadyEnqueued: true,
          more,
          onProgress: (progress) => {
            if (progress !== null) told.push(progress)
          },
          onErrors: vi.fn(),
        },
      )
      expect(result.errors).toEqual([])
    } finally {
      delete window.__pbHoldRead
    }

    expect(reuseIndex).toHaveBeenCalledTimes(1)
    expect(matcher).toHaveBeenCalledTimes(1)
    expect(more).toHaveBeenCalledTimes(4)
    // 20 = 16 + 4, 40 = 16 + 16 + 8, 100 = 6 × 16 + 4: one batch count over the whole walk
    expect(held).toEqual(Array.from({ length: 12 }, (_, i) => i))
    expect(decoded).toEqual(entries.map((_, i) => `id-${String(i)}`))
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(160)
    const totals = told.map((progress) => progress.total)
    expect(totals).toEqual([...totals].sort((a, b) => a - b))
    expect(told.at(-1)).toEqual(
      expect.objectContaining({ total: 160, completed: 160 }),
    )
    expect(getBookStoreSnapshot().importRunning).toBe(false)
  })

  it('a walk that lists each portion as it hands it over: every file finds its own row, none is added twice', async () => {
    const { tree, entries } = await walkedFolder(100)
    // nothing listed yet: each portion's rows are listed as the walk hands it over
    resetBookStore()
    stubDecode()
    const portions = [
      entries.slice(0, 30),
      entries.slice(30, 70),
      entries.slice(70),
    ]
    const hand = (): readonly ScannedEntry[] | null => {
      const portion = portions.shift()
      if (portion === undefined) {
        return null
      }
      enqueueScannedGalleryList(ROOT, portion)
      return portion
    }
    const first = need(hand() ?? undefined)

    await importScannedEntriesInBatches(tree.root, first, {
      sourceRootId: ROOT,
      libraryBacked: true,
      listAlreadyEnqueued: true,
      more: () => Promise.resolve(hand()),
      onProgress: vi.fn(),
      onErrors: vi.fn(),
    })
    await awaitPendingGalleryFlush(() => Promise.resolve())

    const { gallery, assets } = getBookStoreSnapshot().book
    const paths = gallery.map((id) => assets[id]?.relativePath)
    expect(paths).toHaveLength(100)
    expect(new Set(paths).size).toBe(100)
  })

  it('a read given no entries takes them all from its walk, then ends', async () => {
    const { tree, entries } = await walkedFolder(3)
    const decoded = stubDecode()

    const result = await importScannedEntriesInBatches(tree.root, [], {
      sourceRootId: ROOT,
      libraryBacked: true,
      listAlreadyEnqueued: true,
      more: vi
        .fn<() => Promise<readonly ScannedEntry[] | null>>()
        .mockResolvedValueOnce(entries)
        .mockResolvedValue(null),
      onProgress: vi.fn(),
      onErrors: vi.fn(),
    })

    expect(result.errors).toEqual([])
    expect(decoded).toEqual(['id-0', 'id-1', 'id-2'])
  })

  it('resolves a file changed since the walk again and takes it as it is now', async () => {
    const { tree, entries } = await walkedFolder(20)
    const decoded = stubDecode()
    const resolve = vi.spyOn(resolveModule, 'resolveRelativeFile')
    // p003 was edited in place after the walk: new date, the walk's File no longer reads.
    tree.putFile(photoPath(3), BYTES, MTIME + 999)
    staleWalkedFile(need(entries[3]))

    await read(tree, entries)

    expect(resolve).toHaveBeenCalledTimes(1)
    expect(resolve.mock.calls[0]?.[1]).toBe(photoPath(3))
    // Same folder, same path: still its placeholder (paired by the list-first matcher).
    expect(decoded).toEqual(entries.map((_, i) => `id-${String(i)}`))
  })

  it('leaves out a file gone since the walk', async () => {
    const { tree, entries } = await walkedFolder(20)
    const decoded = stubDecode()
    tree.putCorrupted(photoPath(5))
    staleWalkedFile(need(entries[5]))
    vi.spyOn(resolveModule, 'resolveRelativeFile').mockImplementation(
      (_dir, relativePath) =>
        relativePath === photoPath(5)
          ? Promise.resolve(null)
          : Promise.reject(new Error('resolved a walked path again')),
    )

    await read(tree, entries)

    expect(decoded).toHaveLength(19)
    expect(decoded).not.toContain('id-5')
  })

  it('gives a photo removed during the read a new row, as a fresh index would', async () => {
    const { tree, entries } = await walkedFolder(40)
    const decoded: string[] = []
    let batches = 0
    runImportBatch.mockImplementation((items) => {
      decoded.push(...items.map((item) => item.assetId))
      batches += 1
      if (batches === 1) {
        // removed while the read is under way, before its batch lands
        removeFailedImportAsset('id-30')
      }
      return Promise.resolve({ results: [], errors: [] })
    })

    await read(tree, entries)

    expect(decoded).toHaveLength(40)
    expect(decoded).not.toContain('id-30')
    expect(decoded.slice(0, 30)).toEqual(
      entries.slice(0, 30).map((_, i) => `id-${String(i)}`),
    )
    const gallery = getBookStoreSnapshot().book.gallery
    expect(gallery).not.toContain('id-30')
  })

  it('builds no path index for a pick of files into a session editor', async () => {
    stubDecode()
    const reuseIndex = vi.spyOn(importBodyReads, 'buildReuseIndex')
    const file = new File([BYTES], 'pick.png', { lastModified: MTIME })

    await importPhotoFiles([file], { libraryBacked: false })
    expect(reuseIndex).not.toHaveBeenCalled()
    await importPhotoFiles([file], { libraryBacked: true })
    expect(reuseIndex).toHaveBeenCalledOnce()
  })

  it('pairs a file with the first of two duplicate rows, as before', async () => {
    const { tree, entries } = await walkedFolder(20)
    const book = getBookStoreSnapshot().book
    // An earlier copy of p007 (same path, size and date) sits before the list-first row.
    resetBookStore({
      book: {
        ...book,
        gallery: ['dup-7', ...book.gallery],
        assets: { ...book.assets, 'dup-7': { ...book.assets['id-7'] } },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const decoded = stubDecode()

    await read(tree, entries)

    expect(decoded[7]).toBe('dup-7')
    expect(decoded).not.toContain('id-7')
  })
})
