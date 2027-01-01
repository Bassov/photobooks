import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetScanWorker } from '../../assets'
import { finalizeMemoryScanEntries } from '../../assets/scanWalk'
import { resetAssetPool } from '../../photo/assetPool'
import {
  bindAssetScope,
  getAssetSource,
  resetAssetSources,
  retainAssetSource,
} from '../../photo/assetSources'
import { resetPoolCoordination } from '../../photo/poolCoordination'
import { getBookStoreSnapshot, resetBookStore } from '../bookStore'
import { detectMissingAssets } from './detect'
import * as projectSession from '../projectSession'
import * as sourceRootHandles from '../../project/session/browserSourceRootHandles'
import {
  clearPendingRelinkMatches,
  getPendingRelinkMatches,
  locateMissingAsset,
  rescanRelinkFiles,
  resolvePendingRelink,
} from './rescan'
import {
  getFoundRelinkIds,
  getRelinkProgress,
  getRelinkStatus,
  resetRelinkStore,
} from './statusStore'
import * as statusStore from './statusStore'

const EMPTY_HASH =
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'

function seedBook(gallery: string[], assets: Record<string, object>): void {
  resetBookStore({
    book: {
      ...getBookStoreSnapshot().book,
      gallery,
      assets,
    },
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

function stubScanAndHashWorker(): void {
  class CombinedWorker {
    private listeners = new Map<string, Set<(event: MessageEvent) => void>>()

    addEventListener(
      type: string,
      listener: (event: MessageEvent) => void,
    ): void {
      const set = this.listeners.get(type) ?? new Set()
      set.add(listener)
      this.listeners.set(type, set)
    }

    removeEventListener(
      type: string,
      listener: (event: MessageEvent) => void,
    ): void {
      this.listeners.get(type)?.delete(listener)
    }

    postMessage(data: {
      id: string
      kind?: 'directory' | 'memory-files'
      files?: readonly {
        relativePath: string
        byteSize: number
        mtimeMs: number
      }[]
      buffer?: ArrayBuffer
    }): void {
      let event: MessageEvent
      if (data.kind === 'memory-files' && data.files) {
        const entries = finalizeMemoryScanEntries(data.files)
        event = {
          data: { id: data.id, ok: true as const, entries },
        } as MessageEvent
      } else {
        event = {
          data: {
            id: data.id,
            ok: false as const,
            error: 'unexpected worker message',
          },
        } as MessageEvent
      }
      for (const listener of this.listeners.get('message') ?? []) {
        listener(event)
      }
    }

    terminate(): void {
      this.listeners.clear()
    }
  }
  vi.stubGlobal('Worker', CombinedWorker)
}

describe('rescanRelinkFiles', () => {
  beforeEach(() => {
    stubScanAndHashWorker()
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(
      'relink-test-root' as `${string}-${string}-${string}-${string}-${string}`,
    )
  })

  afterEach(() => {
    clearPendingRelinkMatches()
    resetRelinkStore()
    resetAssetSources()
    resetBookStore()
    resetScanWorker()
    resetAssetPool()
    resetPoolCoordination()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('matches same path size and mtime and resolve reattaches Files', async () => {
    seedBook(['photo-a'], {
      'photo-a': {
        contentHash: EMPTY_HASH,
        relativePath: 'album/a.jpg',
        sourceRootId: 'relink-test-root',
        byteSize: 0,
        mtimeMs: 99,
      },
    })
    detectMissingAssets({ openDialog: false })
    expect(getRelinkStatus('photo-a')).toBe('missing')

    const file = new File([new Uint8Array()], 'a.jpg', {
      type: 'image/jpeg',
      lastModified: 99,
    })
    Object.defineProperty(file, 'webkitRelativePath', {
      value: 'album/a.jpg',
    })

    const result = await rescanRelinkFiles([file], {
      sourceRootId: 'relink-test-root',
    })

    expect(result.matched).toHaveLength(1)
    expect(getFoundRelinkIds().has('photo-a')).toBe(true)

    const applied = await resolvePendingRelink()
    expect(applied).toBe(1)
    expect(getAssetSource('photo-a')).toBe(file)
    expect(getBookStoreSnapshot().book.assets['photo-a']?.relativePath).toBe(
      'album/a.jpg',
    )
    expect(getRelinkStatus('photo-a')).toBeUndefined()
  })

  it('rescans and resolves 200 picked files without reading their bodies', async () => {
    const count = 200
    const gallery: string[] = []
    const assets: Record<string, object> = {}
    const bodyReads = vi.fn()
    const files = Array.from({ length: count }, (_, i) => {
      const id = `photo-${String(i)}`
      gallery.push(id)
      assets[id] = {
        relativePath: `trip/${String(i)}.jpg`,
        sourceRootId: 'relink-test-root',
        byteSize: 2,
        mtimeMs: 1000 + i,
      }
      const file = new File(
        [new Uint8Array([i % 256, 7])],
        `${String(i)}.jpg`,
        {
          type: 'image/jpeg',
          lastModified: 1000 + i,
        },
      )
      Object.defineProperty(file, 'webkitRelativePath', {
        value: `trip/${String(i)}.jpg`,
      })
      const read = Blob.prototype.arrayBuffer.bind(file)
      Object.defineProperty(file, 'arrayBuffer', {
        value: () => {
          bodyReads(id)
          return read()
        },
      })
      return file
    })
    seedBook(gallery, assets)

    const result = await rescanRelinkFiles(files, {
      sourceRootId: 'relink-test-root',
    })
    expect(result.matched).toHaveLength(count)
    await expect(resolvePendingRelink()).resolves.toBe(count)

    // Match runs on File.size / lastModified; the memory source keeps the
    // File itself, so no body is read (or copied) during rescan / resolve.
    expect(bodyReads).not.toHaveBeenCalled()
    expect(getAssetSource('photo-199')).toBe(files[199])
    expect(getBookStoreSnapshot().book.assets['photo-199']?.byteSize).toBe(2)

    // Bytes are read lazily, only when a consumer asks for them.
    const source = projectSession.getRegisteredAssetSource('relink-test-root')
    const read = await source?.readForHash('relink-test-root', 'trip/3.jpg')
    expect(read?.ok && [...new Uint8Array(read.value)]).toEqual([3, 7])
  })

  it('locate applies only when size and mtime match', async () => {
    seedBook(['photo-a'], {
      'photo-a': {
        relativePath: 'a.jpg',
        byteSize: 0,
        mtimeMs: 1,
      },
    })

    const mismatch = new File([new Uint8Array([1, 2, 3])], 'b.jpg', {
      type: 'image/jpeg',
      lastModified: 99,
    })
    await expect(locateMissingAsset('photo-a', mismatch)).resolves.toBe(
      'hash-mismatch',
    )
    expect(getAssetSource('photo-a')).toBeUndefined()

    const match = new File([new Uint8Array()], 'a.jpg', {
      type: 'image/jpeg',
      lastModified: 1,
    })
    await expect(locateMissingAsset('photo-a', match)).resolves.toBe('ok')
    expect(getAssetSource('photo-a')).toBe(match)
  })

  it('locate returns no-hash when the asset has no size/mtime', async () => {
    seedBook(['photo-a'], {
      'photo-a': { relativePath: 'a.jpg' },
    })
    const file = new File([new Uint8Array()], 'a.jpg', { type: 'image/jpeg' })
    await expect(locateMissingAsset('photo-a', file)).resolves.toBe('no-hash')
  })

  it('locate reuses pending sourceRootId when present', async () => {
    seedBook(['photo-a'], {
      'photo-a': {
        relativePath: 'old.jpg',
        byteSize: 0,
        mtimeMs: 1,
      },
    })
    // Non-matching path keeps pendingMatches with the chosen root id.
    await rescanRelinkFiles(
      [
        new File([new Uint8Array([9])], 'other.jpg', {
          type: 'image/jpeg',
          lastModified: 9,
        }),
      ],
      { sourceRootId: 'pending-root' },
    )
    expect(getPendingRelinkMatches()?.sourceRootId).toBe('pending-root')
    const match = new File([new Uint8Array()], 'a.jpg', {
      type: 'image/jpeg',
      lastModified: 1,
    })
    await expect(locateMissingAsset('photo-a', match)).resolves.toBe('ok')
    expect(getAssetSource('photo-a')).toBe(match)
    expect(getBookStoreSnapshot().book.assets['photo-a']?.sourceRootId).toBe(
      'pending-root',
    )
  })

  it('reports progress during rescan and resolve with no pending is zero', async () => {
    seedBook(['photo-a'], {
      'photo-a': {
        relativePath: 'a.jpg',
        sourceRootId: 'relink-progress',
        byteSize: 0,
        mtimeMs: 1,
      },
    })
    const register = vi.spyOn(projectSession, 'registerAssetSource')
    const progress: {
      total: number
      completed: number
      running: boolean
    }[] = []
    const file = new File([new Uint8Array()], 'a.jpg', {
      type: 'image/jpeg',
      lastModified: 1,
    })
    await rescanRelinkFiles([file], {
      sourceRootId: 'relink-progress',
      onProgress: (state) => {
        progress.push({ ...state })
      },
    })
    expect(register).toHaveBeenCalledWith('relink-progress', expect.anything())
    expect(progress[0]).toEqual({ total: 1, completed: 0, running: true })
    // Mid-scan ticks coalesce on rAF; terminal done always publishes.
    expect(progress.at(-1)).toEqual({
      total: 1,
      completed: 1,
      running: false,
    })
    expect(progress.some((p) => !p.running)).toBeTruthy()
    expect(getRelinkProgress()).toEqual({
      total: 1,
      completed: 1,
      running: false,
    })
    expect(getPendingRelinkMatches()?.matched.length).toBeGreaterThan(0)

    clearPendingRelinkMatches()
    expect(getPendingRelinkMatches()).toBeNull()
    expect(getFoundRelinkIds().size).toBe(0)
    await expect(resolvePendingRelink()).resolves.toBe(0)
  })

  it('defaults sourceRootId from crypto.randomUUID when omitted', async () => {
    seedBook(['photo-a'], {
      'photo-a': {
        relativePath: 'a.jpg',
        byteSize: 0,
        mtimeMs: 1,
      },
    })
    const file = new File([new Uint8Array()], 'a.jpg', {
      type: 'image/jpeg',
      lastModified: 1,
    })
    const result = await rescanRelinkFiles([file])
    expect(result.sourceRootId).toBe('relink-relink-test-root')
  })

  it('resolvePendingRelink applies matches and clears progress', async () => {
    seedBook(['photo-a'], {
      'photo-a': {
        relativePath: 'a.jpg',
        sourceRootId: 'relink-test-root',
        byteSize: 0,
        mtimeMs: 1,
      },
    })
    const file = new File([new Uint8Array()], 'a.jpg', {
      type: 'image/jpeg',
      lastModified: 1,
    })
    await rescanRelinkFiles([file], { sourceRootId: 'relink-test-root' })
    expect(getPendingRelinkMatches()?.matched).toHaveLength(1)
    const applied = await resolvePendingRelink()
    expect(applied).toBe(1)
    expect(getPendingRelinkMatches()).toBeNull()
    expect(getRelinkProgress()).toBeNull()
    expect(getRelinkStatus('photo-a')).toBeUndefined()
  })

  it('Relink remembers the folder the files came from under the relink root; looking alone does not', async () => {
    const remember = vi
      .spyOn(sourceRootHandles, 'rememberSourceRootHandle')
      .mockResolvedValue({ ok: true, value: undefined })
    seedBook(['photo-a'], {
      'photo-a': { relativePath: 'a.jpg', byteSize: 0, mtimeMs: 1 },
    })
    const file = new File([new Uint8Array()], 'a.jpg', { lastModified: 1 })
    const directory = { kind: 'directory', name: 'Away' } as never
    const staged = await rescanRelinkFiles([file], { directory })
    expect(staged.sourceRootId).toMatch(/^relink-/)
    expect(remember).not.toHaveBeenCalled()

    expect(await resolvePendingRelink()).toBe(1)
    expect(remember).toHaveBeenCalledWith(staged.sourceRootId, directory)
    expect(getBookStoreSnapshot().book.assets['photo-a']?.sourceRootId).toBe(
      staged.sourceRootId,
    )

    // files with no folder (none picked): nothing to remember
    remember.mockClear()
    seedBook(['photo-b'], {
      'photo-b': { relativePath: 'b.jpg', byteSize: 0, mtimeMs: 1 },
    })
    await rescanRelinkFiles([
      new File([new Uint8Array()], 'b.jpg', { lastModified: 1 }),
    ])
    expect(await resolvePendingRelink()).toBe(1)
    expect(remember).not.toHaveBeenCalled()
  })

  it('returns empty result when scanRoot fails', async () => {
    const { createMemoryAssetSource } = await import('../../assets')
    const failing = createMemoryAssetSource()
    failing.setPermissionRequired(true)
    vi.spyOn(
      await import('../../assets'),
      'createMemoryAssetSource',
    ).mockReturnValue(failing)

    seedBook(['photo-a'], {
      'photo-a': { contentHash: EMPTY_HASH, relativePath: 'a.jpg' },
    })
    const progress: { running: boolean; completed: number; total: number }[] =
      []
    const file = new File([new Uint8Array()], 'a.jpg', { type: 'image/jpeg' })
    const result = await rescanRelinkFiles([file], {
      sourceRootId: 'relink-test-root',
      onProgress: (state) => {
        progress.push({ ...state })
      },
    })
    expect(result.matched).toEqual([])
    expect(result.byAssetId.size).toBe(0)
    expect(getPendingRelinkMatches()?.matched).toEqual([])
    expect(progress.at(-1)).toEqual({
      total: 1,
      completed: 1,
      running: false,
    })
    await expect(resolvePendingRelink()).resolves.toBe(0)
  })

  it('another folder relinks only the missing photo: the present one keeps its root and is not counted', async () => {
    seedBook(['photo-gone', 'photo-here'], {
      'photo-gone': {
        relativePath: 'trip/gone.jpg',
        sourceRootId: 'photo-folder',
        byteSize: 0,
        mtimeMs: 1,
      },
      'photo-here': {
        relativePath: 'trip/here.jpg',
        sourceRootId: 'photo-folder',
        byteSize: 0,
        mtimeMs: 2,
      },
    })
    // the present photo's File is attached from the photo folder
    const here = new File([new Uint8Array()], 'here.jpg', { lastModified: 2 })
    retainAssetSource('photo-here', here)
    detectMissingAssets({ openDialog: false })
    expect(getRelinkStatus('photo-gone')).toBe('missing')
    expect(getRelinkStatus('photo-here')).toBeUndefined()

    // the picked folder is a copy of the photo folder: it holds both photos
    const copy = (name: string, mtimeMs: number): File => {
      const file = new File([new Uint8Array()], name, { lastModified: mtimeMs })
      Object.defineProperty(file, 'webkitRelativePath', {
        value: `trip/${name}`,
      })
      return file
    }
    const goneCopy = copy('gone.jpg', 1)
    const staged = await rescanRelinkFiles([goneCopy, copy('here.jpg', 2)])
    expect(staged.matched.map((item) => item.assetId)).toEqual(['photo-gone'])
    // found, not yet relinked: the photo stays counted missing, so the review over the count stays open
    expect(getRelinkStatus('photo-gone')).toBe('missing')

    expect(await resolvePendingRelink()).toBe(1)
    expect(getRelinkStatus('photo-gone')).toBeUndefined()
    const assets = getBookStoreSnapshot().book.assets
    expect(assets['photo-here']?.sourceRootId).toBe('photo-folder')
    expect(getAssetSource('photo-here')).toBe(here)
    expect(assets['photo-gone']?.sourceRootId).toBe(staged.sourceRootId)
    expect(getAssetSource('photo-gone')).toBe(goneCopy)
  })

  it.each(['missing', 'modified'] as const)(
    'a photo marked %s is relinked from another folder that holds its original, File or not',
    async (mark) => {
      seedBook(['photo-a'], {
        'photo-a': {
          relativePath: 'trip/a.jpg',
          sourceRootId: 'photo-folder',
          byteSize: 0,
          mtimeMs: 1,
        },
      })
      retainAssetSource(
        'photo-a',
        new File([new Uint8Array([1])], 'a.jpg', { lastModified: 5 }),
      )
      statusStore.patchRelinkStatus('photo-a', mark)
      const original = new File([new Uint8Array()], 'a.jpg', {
        lastModified: 1,
      })
      Object.defineProperty(original, 'webkitRelativePath', {
        value: 'trip/a.jpg',
      })
      const staged = await rescanRelinkFiles([original])
      expect(staged.matched.map((item) => item.assetId)).toEqual(['photo-a'])
      expect(await resolvePendingRelink()).toBe(1)
      expect(getAssetSource('photo-a')).toBe(original)
    },
  )

  it('a photo with no File that another folder does not hold is marked missing by the rescan', async () => {
    seedBook(['photo-a', 'photo-b'], {
      'photo-a': {
        relativePath: 'trip/a.jpg',
        sourceRootId: 'photo-folder',
        byteSize: 0,
        mtimeMs: 1,
      },
      'photo-b': {
        relativePath: 'trip/b.jpg',
        sourceRootId: 'photo-folder',
        byteSize: 0,
        mtimeMs: 2,
      },
    })
    // no detect ran: neither photo is marked yet
    expect(getRelinkStatus('photo-b')).toBeUndefined()
    const a = new File([new Uint8Array()], 'a.jpg', { lastModified: 1 })
    Object.defineProperty(a, 'webkitRelativePath', { value: 'trip/a.jpg' })
    const staged = await rescanRelinkFiles([a])
    expect(staged.matched.map((item) => item.assetId)).toEqual(['photo-a'])
    // the found one waits for Relink unmarked as before; the one not found is now counted missing
    expect(getRelinkStatus('photo-a')).toBeUndefined()
    expect(getRelinkStatus('photo-b')).toBe('missing')
  })

  it('indexes modified path hits by asset id', async () => {
    seedBook(['photo-a'], {
      'photo-a': {
        contentHash: EMPTY_HASH,
        relativePath: 'a.jpg',
        sourceRootId: 'relink-test-root',
        byteSize: 0,
        mtimeMs: 1,
      },
    })
    // Same path, different bytes → modified (hash differs, size/mtime differ).
    const file = new File([new Uint8Array([1, 2, 3, 4])], 'a.jpg', {
      type: 'image/jpeg',
      lastModified: 99,
    })
    const result = await rescanRelinkFiles([file], {
      sourceRootId: 'relink-test-root',
    })
    expect(result.byAssetId.has('photo-a')).toBe(true)
  })

  it('keeps unscanned entries when readForHash fails', async () => {
    const assets = await import('../../assets')
    const source = assets.createMemoryAssetSource()
    vi.spyOn(source, 'readForHash').mockResolvedValue({
      ok: false as const,
      code: 'not-found',
    })
    vi.spyOn(assets, 'createMemoryAssetSource').mockReturnValue(source)

    seedBook(['photo-a'], {
      'photo-a': { contentHash: EMPTY_HASH, relativePath: 'a.jpg' },
    })
    const file = new File([new Uint8Array([1])], 'a.jpg', {
      type: 'image/jpeg',
    })
    const result = await rescanRelinkFiles([file], {
      sourceRootId: 'relink-test-root',
    })
    // Failed reads skip hashing; no content-hash match, but scan completed.
    expect(result.sourceRootId).toBe('relink-test-root')
    expect(result.matched).toEqual([])
    expect(getRelinkProgress()?.running).toBe(false)
    expect(getRelinkProgress()?.completed).toBe(1)
  })
})

describe('relink begun in one book, another opened before it ends', () => {
  /** Each book holds `photo-a` from `a.jpg`: equal names, different files. */
  function openBook(id: string, byteSize: number): void {
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        id,
        gallery: ['photo-a'],
        assets: {
          'photo-a': {
            relativePath: 'a.jpg',
            sourceRootId: 'relink-test-root',
            byteSize,
            mtimeMs: 99,
          },
        },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    // the opening drops the left book's relink rows (openBookState)
    resetRelinkStore()
    detectMissingAssets({ openDialog: false })
  }

  const fileOfA = (): File =>
    new File([new Uint8Array([1, 2])], 'a.jpg', { lastModified: 99 })

  beforeEach(() => {
    stubScanAndHashWorker()
    bindAssetScope(() => getBookStoreSnapshot().book.id)
  })

  afterEach(() => {
    bindAssetScope(() => '')
    clearPendingRelinkMatches()
    resetRelinkStore()
    resetAssetSources()
    resetBookStore()
    resetScanWorker()
    resetAssetPool()
    resetPoolCoordination()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it.each([
    ['as they are seeded', 1],
    ['as they are listed', 2],
  ])(
    'a scan the open book changes under (%s) stages nothing and leaves no row or progress in the next book',
    async (_, at) => {
      openBook('book-a', 2)
      let reports = 0
      const result = await rescanRelinkFiles([fileOfA()], {
        sourceRootId: 'relink-test-root',
        onProgress: () => {
          reports += 1
          // book B opens while the files of book A are read
          if (reports === at) openBook('book-b', 2)
        },
      })

      // no report of book A's scan after B opened
      expect(reports).toBe(at)
      expect(result.matched).toEqual([])
      expect(getPendingRelinkMatches()).toBeNull()
      expect(getFoundRelinkIds().size).toBe(0)
      expect(getRelinkProgress()).toBeNull()
      expect(getRelinkStatus('photo-a')).toBe('missing')
      await expect(resolvePendingRelink()).resolves.toBe(0)
      expect(getAssetSource('photo-a')).toBeUndefined()
    },
  )

  it('Relink in the next book applies none of the left book’s matches; back in the left book they are its own', async () => {
    openBook('book-a', 2)
    const file = fileOfA()
    const staged = await rescanRelinkFiles([file], {
      sourceRootId: 'relink-test-root',
    })
    expect(staged.matched).toHaveLength(1)

    openBook('book-b', 2)
    await expect(resolvePendingRelink()).resolves.toBe(0)
    expect(getAssetSource('photo-a')).toBeUndefined()
    expect(getRelinkStatus('photo-a')).toBe('missing')

    // back to book A at once: its own matches still put its photo back
    openBook('book-a', 2)
    await expect(resolvePendingRelink()).resolves.toBe(1)
    expect(getAssetSource('photo-a')).toBe(file)
  })

  it('the next book’s statuses and progress stay as they are when it opens while the folder is kept', async () => {
    openBook('book-a', 2)
    await rescanRelinkFiles([fileOfA()], {
      sourceRootId: 'relink-test-root',
      directory: { name: 'Away' } as FileSystemDirectoryHandle,
    })
    const writes: string[] = []
    vi.spyOn(sourceRootHandles, 'rememberSourceRootHandle').mockImplementation(
      () => {
        // book B opens while the relink folder is written down
        openBook('book-b', 5)
        vi.spyOn(statusStore, 'setRelinkProgress').mockImplementation(() => {
          writes.push('progress')
        })
        vi.spyOn(statusStore, 'replaceRelinkStatuses').mockImplementation(
          () => {
            writes.push('statuses')
          },
        )
        return Promise.resolve({ ok: true as const, value: undefined })
      },
    )

    await expect(resolvePendingRelink()).resolves.toBe(1)
    expect(writes).toStrictEqual([])
    expect(getRelinkStatus('photo-a')).toBe('missing')
    expect(getAssetSource('photo-a')).toBeUndefined()
  })
})
