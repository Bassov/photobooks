import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFsaAssetSource,
  createMemoryAssetDirectory,
  resetScanWorker,
} from '../assets'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import type { Book } from '../core'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import * as assetSources from '../photo/assetSources'
import { resetAssetSources } from '../photo/assetSources'
import { putSourceRootEntryIndex } from '../project/session/sourceRootEntryIndex'
import {
  clearRegisteredAssetSources,
  registerAssetSource,
} from './assetSourceRegistry'
import * as bookStore from './bookStore'
import { getBookStoreSnapshot, resetBookStore } from './bookStore'
import * as importPhotos from './importPhotos'
import { resetPendingHashesForTests } from './pendingHashes'
import {
  awaitFolderRescanForTests,
  type FolderRescanProgress,
  resetFolderRescanForTests,
  startFolderRescan,
  subscribeFolderRescanProgress,
} from './photoRootSession'
import * as readMissingDatesModule from './readMissingDates'

const ROOT = 'root-rescan'

/** A folder of `ROOT` holding `paths` (sizes 1, 2, …; mtimes 1, 2, …). */
function folder(paths: readonly string[]) {
  const tree = createMemoryAssetDirectory()
  paths.forEach((path, i) => {
    tree.putFile(path, new Uint8Array(i + 1), i + 1)
  })
  registerAssetSource(
    ROOT,
    createFsaAssetSource({ rootId: ROOT, directory: tree.root }),
  )
  return tree
}

function openBook(book: Partial<Book>, id = 'book-a'): void {
  resetBookStore({
    book: makeBook({ id, ...book }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

/** Placed photos of the folder (verified by the priority phase) and rows with
 * the folder's paths but no source root (left to the lazy phase). */
function bookWith(
  placed: readonly string[],
  unrooted: readonly string[] = [],
  spreads?: Book['spreads'],
): void {
  const placedIds = placed.map((_, i) => `p-${String(i)}`)
  const rowIds = unrooted.map((_, i) => `row-${String(i)}`)
  openBook({
    spreads: spreads ?? [
      makeSpread({
        id: 's0',
        frames: placedIds.map((assetId, i) =>
          makeFrame({ id: `f-${String(i)}`, assetId }),
        ),
      }),
    ],
    gallery: [...placedIds, ...rowIds],
    assets: {
      ...Object.fromEntries(
        placed.map((relativePath, i) => [
          `p-${String(i)}`,
          { sourceRootId: ROOT, relativePath, byteSize: i + 1, mtimeMs: i + 1 },
        ]),
      ),
      ...Object.fromEntries(
        unrooted.map((relativePath, i) => [
          `row-${String(i)}`,
          { relativePath },
        ]),
      ),
    },
  })
}

function seenProgress() {
  const seen: (FolderRescanProgress | null)[] = []
  const stop = subscribeFolderRescanProgress((next) => seen.push(next))
  return { seen, stop }
}

const priority = (total: number, completed: number) => ({
  total,
  completed,
  running: true,
  phase: 'priority',
})
const lazy = (total: number, completed: number) => ({
  total,
  completed,
  running: true,
  phase: 'lazy',
})

/** Frames run as macrotasks (cancellable) or as microtasks (before the phase ends). */
function stubFrames(mode: 'macro' | 'micro') {
  let next = 0
  const cancelled = new Set<number>()
  const requested: number[] = []
  const cancelledIds: (number | null)[] = []
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    next += 1
    const id = next
    requested.push(id)
    const fire = () => {
      if (!cancelled.has(id)) cb(0)
    }
    if (mode === 'macro') {
      setTimeout(fire, 0)
    } else {
      queueMicrotask(fire)
    }
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number | null) => {
    cancelledIds.push(id)
    if (id !== null) cancelled.add(id)
  })
  return { requested, cancelledIds }
}

/** Calls `hook` with each retained asset id before it is retained. */
function onRetain(hook: (assetId: string) => void) {
  const real = assetSources.retainAssetSource
  const ids: string[] = []
  vi.spyOn(assetSources, 'retainAssetSource').mockImplementation(
    (assetId, file) => {
      ids.push(assetId)
      hook(assetId)
      real(assetId, file)
    },
  )
  return ids
}

function spyImports() {
  const names: string[][] = []
  const spy = vi
    .spyOn(importPhotos, 'importPhotoFiles')
    .mockImplementation((files) => {
      names.push(files.map((file) => file.name))
      return Promise.resolve({ imported: files.length, errors: [], skipped: 0 })
    })
  return { names, spy }
}

const switchBook = (): void => {
  openBook({}, 'book-b')
}

describe('startFolderRescan phases', () => {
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

  describe('priority progress', () => {
    it('one frame shows the count; the phase end cancels it and shows the full count', async () => {
      const frames = stubFrames('macro')
      folder(['a.jpg', 'b.jpg'])
      bookWith(['a.jpg', 'b.jpg'])
      const { seen, stop } = seenProgress()

      await startFolderRescan({ sourceRootId: ROOT, runLazy: true })
      await awaitFolderRescanForTests()
      await new Promise((resolve) => setTimeout(resolve, 5))
      stop()

      expect(seen).toEqual([priority(2, 0), priority(2, 2), null])
      expect(frames.cancelledIds).toHaveLength(1)
      expect(frames.requested).toContain(frames.cancelledIds[0])
    })

    it('a frame that ran shows the count it saw; the phase end cancels nothing', async () => {
      const frames = stubFrames('micro')
      folder(['a.jpg', 'b.jpg'])
      bookWith(['a.jpg', 'b.jpg'])
      const { seen, stop } = seenProgress()

      await startFolderRescan({ sourceRootId: ROOT, runLazy: true })
      await awaitFolderRescanForTests()
      stop()

      expect(seen).toEqual([
        priority(2, 0),
        priority(2, 2),
        priority(2, 2),
        null,
      ])
      expect(frames.cancelledIds).toEqual([])
    })

    it('another book opened during the phase: no more reads, the waiting frame is cancelled', async () => {
      const frames = stubFrames('macro')
      folder(['a.jpg', 'b.jpg'])
      bookWith(['a.jpg', 'b.jpg'])
      const retained = onRetain(() => {
        if (getBookStoreSnapshot().book.id === 'book-a') switchBook()
      })
      const { seen, stop } = seenProgress()

      await startFolderRescan({ sourceRootId: ROOT, runLazy: true })
      await awaitFolderRescanForTests()
      await new Promise((resolve) => setTimeout(resolve, 5))
      stop()

      expect(retained).toEqual(['p-0'])
      expect(seen).toEqual([priority(2, 0), null])
      expect(frames.cancelledIds).toHaveLength(1)
    })

    it('a frame that runs once another book is open shows nothing', async () => {
      stubFrames('micro')
      folder(['a.jpg', 'b.jpg'])
      bookWith(['a.jpg', 'b.jpg'])
      onRetain((assetId) => {
        if (assetId === 'p-1') switchBook()
      })
      const { seen, stop } = seenProgress()

      await startFolderRescan({ sourceRootId: ROOT, runLazy: true })
      await awaitFolderRescanForTests()
      stop()

      expect(seen).toEqual([priority(2, 0), null])
    })

    it('another book opened as the phase ends: the lazy phase does not start', async () => {
      stubFrames('macro')
      const tree = folder(['a.jpg', 'l.jpg'])
      bookWith(['a.jpg'], ['l.jpg'])
      const { spy } = spyImports()
      const seen: (FolderRescanProgress | null)[] = []
      const stop = subscribeFolderRescanProgress((next) => {
        seen.push(next)
        if (next?.phase === 'priority' && next.completed === 1) switchBook()
      })

      await startFolderRescan({
        sourceRootId: ROOT,
        directory: tree.root,
        runLazy: true,
      })
      await awaitFolderRescanForTests()
      stop()

      expect(seen).toEqual([priority(2, 0), priority(2, 1), null])
      expect(spy).not.toHaveBeenCalled()
    })

    it('verifies the visible spread first', async () => {
      stubFrames('macro')
      folder(['a.jpg', 'b.jpg'])
      bookWith(
        ['a.jpg', 'b.jpg'],
        [],
        [
          makeSpread({ id: 's0', frames: [makeFrame({ assetId: 'p-0' })] }),
          makeSpread({ id: 's1', frames: [makeFrame({ assetId: 'p-1' })] }),
        ],
      )
      const retained = onRetain(() => undefined)

      await startFolderRescan({
        sourceRootId: ROOT,
        visibleSpreadId: 's1',
        runLazy: false,
      })

      expect(retained).toEqual(['p-1', 'p-0'])
    })

    it('a book without spreads and a gallery row without a record settle', async () => {
      stubFrames('macro')
      folder(['a.jpg'])
      openBook({
        spreads: [],
        gallery: ['ghost', 'p-0'],
        assets: {
          'p-0': {
            sourceRootId: ROOT,
            relativePath: 'a.jpg',
            byteSize: 9,
            mtimeMs: 9,
          },
        },
      })
      const retained = onRetain(() => undefined)
      const { seen, stop } = seenProgress()

      await startFolderRescan({ sourceRootId: ROOT, runLazy: true })
      await awaitFolderRescanForTests()
      stop()

      expect(retained).toContain('p-0')
      expect(seen.at(-1)).toBeNull()
    })

    it('removes no tile when nothing left the folder, and reads the missing dates', async () => {
      stubFrames('macro')
      folder(['a.jpg'])
      bookWith(['a.jpg'])
      const remove = vi.spyOn(bookStore, 'removeFailedImportAssets')
      const dates = vi
        .spyOn(readMissingDatesModule, 'readMissingDates')
        .mockResolvedValue(undefined)

      await startFolderRescan({ sourceRootId: ROOT, runLazy: true })
      await awaitFolderRescanForTests()

      expect(remove).not.toHaveBeenCalled()
      await vi.waitFor(() => {
        expect(dates).toHaveBeenCalledWith(ROOT, expect.any(Function))
      })
    })
  })

  describe('lazy phase', () => {
    it('reads the rows the priority phase left, counting on from it', async () => {
      stubFrames('macro')
      const tree = folder(['a.jpg', 'l-0.jpg', 'l-1.jpg'])
      bookWith(['a.jpg'], ['l-0.jpg', 'l-1.jpg'])
      const { names, spy } = spyImports()
      const { seen, stop } = seenProgress()

      await startFolderRescan({
        sourceRootId: ROOT,
        directory: tree.root,
        runLazy: true,
      })
      await awaitFolderRescanForTests()
      stop()

      expect(names.flat().sort()).toEqual(['l-0.jpg', 'l-1.jpg'])
      expect(spy.mock.calls[0]?.[1]).toMatchObject({
        sourceRootId: ROOT,
        libraryBacked: true,
        listAlreadyEnqueued: true,
      })
      expect(seen).toEqual([
        priority(3, 0),
        priority(3, 1),
        lazy(3, 1),
        lazy(3, 1),
        lazy(3, 3),
        // the batch's end, the read's end, the run's end
        null,
        null,
        null,
      ])
    })

    it('runLazy false: no lazy read and the count leaves it out', async () => {
      stubFrames('macro')
      const tree = folder(['a.jpg', 'l-0.jpg', 'l-1.jpg'])
      bookWith(['a.jpg'], ['l-0.jpg', 'l-1.jpg'])
      const { spy } = spyImports()
      const { seen, stop } = seenProgress()

      await startFolderRescan({
        sourceRootId: ROOT,
        directory: tree.root,
        runLazy: false,
      })
      await awaitFolderRescanForTests()
      stop()

      expect(spy).not.toHaveBeenCalled()
      expect(seen).toEqual([priority(1, 0), priority(1, 1), null])
    })

    it('without a directory the rows stay idle', async () => {
      stubFrames('macro')
      folder(['l-0.jpg'])
      bookWith([], ['l-0.jpg'])
      const { spy } = spyImports()
      const { seen, stop } = seenProgress()

      await startFolderRescan({ sourceRootId: ROOT, runLazy: true })
      await awaitFolderRescanForTests()
      stop()

      expect(spy).not.toHaveBeenCalled()
      expect(seen).toEqual([priority(1, 0), priority(1, 0), lazy(1, 0), null])
    })

    it('another book opened during a lazy read: nothing more is shown for it', async () => {
      stubFrames('macro')
      const tree = folder(['l-0.jpg'])
      bookWith([], ['l-0.jpg'])
      vi.spyOn(importPhotos, 'importPhotoFiles').mockImplementation((files) => {
        switchBook()
        return Promise.resolve({
          imported: files.length,
          errors: [],
          skipped: 0,
        })
      })
      const { seen, stop } = seenProgress()

      await startFolderRescan({
        sourceRootId: ROOT,
        directory: tree.root,
        runLazy: true,
      })
      await awaitFolderRescanForTests()
      stop()

      expect(seen).toEqual([
        priority(1, 0),
        priority(1, 0),
        lazy(1, 0),
        lazy(1, 0),
        lazy(1, 1),
        null,
      ])
    })

    it('reads a known row of the folder index and skips hidden and non-photo files', async () => {
      stubFrames('macro')
      const tree = folder(['l-0.jpg', '.hidden.jpg', 'notes.txt'])
      await putSourceRootEntryIndex(ROOT, {
        version: 1,
        entries: { 'l-0.jpg': { byteSize: 1, mtimeMs: 1 } },
      })
      bookWith([], ['l-0.jpg'])
      const { names } = spyImports()

      await startFolderRescan({
        sourceRootId: ROOT,
        directory: tree.root,
        runLazy: true,
      })
      await awaitFolderRescanForTests()

      expect(names.flat()).toEqual(['l-0.jpg'])
    })
  })

  describe("other books' photos", () => {
    it('verifies the other books’ photos not verified yet, then reads the rest', async () => {
      stubFrames('macro')
      const tree = folder(['a.jpg', 'l-0.jpg', 'l-1.jpg'])
      bookWith(['a.jpg'], ['l-0.jpg', 'l-1.jpg'])
      const retained = onRetain(() => undefined)
      const { names } = spyImports()
      const { seen, stop } = seenProgress()

      await startFolderRescan({
        sourceRootId: ROOT,
        directory: tree.root,
        runLazy: true,
        loadOtherBookAssets: () =>
          Promise.resolve([
            { assetId: 'other-a', relativePath: 'a.jpg' },
            { assetId: 'other-1', relativePath: 'l-1.jpg' },
          ]),
      })
      await awaitFolderRescanForTests()
      stop()

      expect(retained).toContain('other-1')
      expect(retained).not.toContain('other-a')
      expect(names.flat()).toEqual(['l-0.jpg'])
      expect(seen.find((p) => p?.phase === 'lazy')).toEqual(lazy(3, 2))
    })

    it('no lazy phase once the other books took every row', async () => {
      stubFrames('macro')
      const tree = folder(['l-0.jpg'])
      bookWith([], ['l-0.jpg'])
      const { spy } = spyImports()
      const { seen, stop } = seenProgress()

      await startFolderRescan({
        sourceRootId: ROOT,
        directory: tree.root,
        runLazy: true,
        loadOtherBookAssets: () =>
          Promise.resolve([{ assetId: 'other-0', relativePath: 'l-0.jpg' }]),
      })
      await awaitFolderRescanForTests()
      stop()

      expect(spy).not.toHaveBeenCalled()
      expect(seen.some((p) => p?.phase === 'lazy')).toBe(false)
      expect(seen.at(-1)).toBeNull()
    })

    it('runLazy false: the other books are verified, no row is read', async () => {
      stubFrames('macro')
      const tree = folder(['l-0.jpg', 'l-1.jpg'])
      bookWith([], ['l-0.jpg', 'l-1.jpg'])
      const retained = onRetain(() => undefined)
      const { spy } = spyImports()
      const { seen, stop } = seenProgress()

      await startFolderRescan({
        sourceRootId: ROOT,
        directory: tree.root,
        runLazy: false,
        loadOtherBookAssets: () =>
          Promise.resolve([{ assetId: 'other-0', relativePath: 'l-0.jpg' }]),
      })
      await awaitFolderRescanForTests()
      stop()

      expect(retained).toEqual(['other-0'])
      expect(spy).not.toHaveBeenCalled()
      expect(seen.some((p) => p?.phase === 'lazy')).toBe(false)
    })

    it('another book opened while they are verified: no lazy phase', async () => {
      stubFrames('macro')
      const tree = folder(['l-0.jpg', 'l-1.jpg'])
      bookWith([], ['l-0.jpg', 'l-1.jpg'])
      onRetain((assetId) => {
        if (assetId === 'other-0') switchBook()
      })
      const { spy } = spyImports()
      const { seen, stop } = seenProgress()

      await startFolderRescan({
        sourceRootId: ROOT,
        directory: tree.root,
        runLazy: true,
        loadOtherBookAssets: () =>
          Promise.resolve([{ assetId: 'other-0', relativePath: 'l-0.jpg' }]),
      })
      await awaitFolderRescanForTests()
      stop()

      expect(spy).not.toHaveBeenCalled()
      expect(seen.some((p) => p?.phase === 'lazy')).toBe(false)
      expect(seen.at(-1)).toBeNull()
    })
  })

  describe('the run left to wait on', () => {
    /** Each import waits until the test releases it. */
    function blockedImports() {
      const releases: (() => void)[] = []
      vi.spyOn(importPhotos, 'importPhotoFiles').mockImplementation(
        (files) =>
          new Promise((resolve) => {
            releases.push(() => {
              resolve({ imported: files.length, errors: [], skipped: 0 })
            })
          }),
      )
      return releases
    }

    function release(releases: readonly (() => void)[], at: number): void {
      const go = releases[at]
      if (go === undefined) throw new Error(`no import ${String(at)}`)
      go()
    }

    it('a finished lazy read is released: nothing is left to wait on', async () => {
      stubFrames('macro')
      const tree = folder(['a.jpg', 'l-0.jpg'])
      bookWith(['a.jpg'], ['l-0.jpg'])
      spyImports()

      await startFolderRescan({
        sourceRootId: ROOT,
        directory: tree.root,
        runLazy: true,
      })
      await awaitFolderRescanForTests()

      // a released run is not awaited: the wait settles within one microtask
      let settled = false
      void awaitFolderRescanForTests().then(() => {
        settled = true
      })
      await Promise.resolve()
      expect(settled).toBe(true)
    })

    it("an older lazy read that ends does not release a newer run's wait", async () => {
      stubFrames('macro')
      const tree = folder(['a.jpg', 'l-0.jpg'])
      bookWith(['a.jpg'], ['l-0.jpg'])
      const releases = blockedImports()
      const options = {
        sourceRootId: ROOT,
        directory: tree.root,
        runLazy: true,
      }

      await startFolderRescan(options)
      await vi.waitFor(() => {
        expect(releases).toHaveLength(1)
      })
      await startFolderRescan(options)
      await vi.waitFor(() => {
        expect(releases).toHaveLength(2)
      })

      release(releases, 0)
      // the older read ends over a few storage writes: give it time to settle
      await new Promise((resolve) => setTimeout(resolve, 100))
      let settled = false
      const waited = awaitFolderRescanForTests().then(() => {
        settled = true
      })
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(settled).toBe(false)

      release(releases, 1)
      await waited
      expect(settled).toBe(true)
    })
  })
})
