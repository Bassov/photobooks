import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createMemoryAssetSource,
  createMemoryDerivedCache,
  setDerivedCacheForTests,
  type DerivedCache,
} from '../assets'
import {
  getDeferredLazyAssetIds,
  getEffectiveDecodeSlotLimitForTests,
  getQueuedDecodeAssetIds,
  processAsset,
  resetAssetPool,
  setFilmstripVisibleAssetIds,
} from '../photo/assetPool'
import {
  getAssetSource,
  resetAssetSources,
  retainAssetSource,
} from '../photo/assetSources'
import { THUMB_MAX_EDGE } from '../photo/photoEdges'
import type {
  PhotoWorkerFailure,
  PhotoWorkerRequest,
  PhotoWorkerSuccess,
} from '../photo/processPhoto'
import {
  clearRegisteredAssetSources,
  registerAssetSource,
} from './assetSourceRegistry'
import {
  getAssetAspectSnapshot,
  getBookStoreSnapshot,
  removeFailedImportAsset,
  resetBookStore,
} from './bookStore'
import { awaitPendingHashes, resetPendingHashesForTests } from './pendingHashes'
import { ensureThumb, getThumbUrl, resetThumbCache } from './thumbCache'
import { decodeThumbOnCacheMiss, sourceFileFor } from './thumbMissDecode'

const KEY = 'a'.repeat(64)
const PREVIEW = [7, 8, 9]

interface Posted {
  worker: HeldWorker
  request: PhotoWorkerRequest
}

const posted: Posted[] = []
const backgroundTasks: (() => void)[] = []

/** Decode worker double: holds requests until the test answers them. */
class HeldWorker {
  private listeners = new Set<(event: MessageEvent) => void>()

  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    if (type === 'message') {
      this.listeners.add(listener)
    }
  }

  removeEventListener(type: string, listener: (event: MessageEvent) => void) {
    if (type === 'message') {
      this.listeners.delete(listener)
    }
  }

  postMessage(request: PhotoWorkerRequest): void {
    posted.push({ worker: this, request })
  }

  fail(request: PhotoWorkerRequest): void {
    const data: PhotoWorkerFailure = {
      id: request.id,
      ok: false,
      error: 'decode failed',
    }
    for (const listener of [...this.listeners]) {
      listener({ data } as MessageEvent)
    }
  }

  answer(request: PhotoWorkerRequest): void {
    const data: PhotoWorkerSuccess = {
      id: request.id,
      ok: true,
      name: request.file.name,
      mimeType: request.file.type,
      byteLength: request.file.size,
      width: 40,
      height: 20,
      correctedWidth: 20,
      correctedHeight: 40,
      orientation: 6,
      previewBuffer: new Uint8Array(PREVIEW).buffer,
      previewMimeType: 'image/webp',
    }
    for (const listener of [...this.listeners]) {
      listener({ data } as MessageEvent)
    }
  }

  terminate(): void {
    this.listeners.clear()
  }
}

function answer(index: number): void {
  const entry = posted[index]
  assert.ok(entry)
  entry.worker.answer(entry.request)
}

function jpeg(name: string): File {
  return new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], name, {
    type: 'image/jpeg',
  })
}

function png(name: string): File {
  return new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], name, {
    type: 'image/png',
  })
}

function withAssets(
  assets: Record<string, { sourceRootId: string; relativePath?: string }>,
): void {
  resetBookStore({
    book: {
      ...getBookStoreSnapshot().book,
      gallery: Object.keys(assets),
      assets,
    },
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

async function flush(): Promise<void> {
  for (let step = 0; step < 20; step += 1) {
    await Promise.resolve()
  }
}

describe('ensureThumb DerivedCache miss decode', () => {
  let cache: DerivedCache

  beforeEach(() => {
    posted.length = 0
    backgroundTasks.length = 0
    resetBookStore()
    vi.stubGlobal('Worker', HeldWorker)
    // Background lane drains only when the test runs these tasks.
    vi.stubGlobal('scheduler', {
      postTask: (run: () => void) => {
        backgroundTasks.push(run)
        return Promise.resolve()
      },
    })
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:decoded')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    cache = createMemoryDerivedCache()
    setDerivedCacheForTests(cache)
  })

  afterEach(() => {
    resetThumbCache()
    resetAssetPool()
    resetAssetSources()
    clearRegisteredAssetSources()
    resetPendingHashesForTests()
    resetBookStore()
    setDerivedCacheForTests(undefined)
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('decodes thumb320 from the retained File, publishes, caches and restores aspect', async () => {
    setFilmstripVisibleAssetIds(['a1'])
    retainAssetSource('a1', jpeg('a1.jpg'))

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    expect(posted[0]?.request.maxEdge).toBe(THUMB_MAX_EDGE)
    expect(posted[0]?.request.dualTiers).toBeUndefined()
    expect(getThumbUrl('a1')).toBeUndefined()

    answer(0)
    await vi.waitFor(() => {
      expect(getThumbUrl('a1')).toBe('blob:decoded')
    })
    expect(getAssetAspectSnapshot('a1')).toBe(0.5)
    await awaitPendingHashes()
    const got = await cache.get(KEY, 'thumb')
    assert.equal(got.ok, true)
    expect(new Uint8Array(got.value.bytes)).toEqual(new Uint8Array(PREVIEW))
    expect(got.value.mimeType).toBe('image/webp')
  })

  it('resolves the File through the registered AssetSource before restore verify', async () => {
    withAssets({ a1: { sourceRootId: 'root', relativePath: 'trip/a1.jpg' } })
    const source = createMemoryAssetSource()
    source.seedFile('root', 'trip/a1.jpg', new Uint8Array([1, 2]).buffer, 5)
    registerAssetSource('root', source)
    setFilmstripVisibleAssetIds(['a1'])

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    expect(posted[0]?.request.file.name).toBe('a1.jpg')
    expect(getAssetSource('a1')).toBe(posted[0]?.request.file)

    answer(0)
    await vi.waitFor(() => {
      expect(getThumbUrl('a1')).toBe('blob:decoded')
    })
  })

  it('skips the decode when no File can be resolved', async () => {
    withAssets({
      unregistered: { sourceRootId: 'gone', relativePath: 'x.jpg' },
      missing: { sourceRootId: 'root', relativePath: 'missing.jpg' },
    })
    registerAssetSource('root', createMemoryAssetSource())
    setFilmstripVisibleAssetIds(['unregistered', 'missing', 'orphan'])
    const get = vi.spyOn(cache, 'get')

    ensureThumb('unregistered', KEY)
    ensureThumb('missing', 'b'.repeat(64))
    ensureThumb('orphan', 'c'.repeat(64))
    await vi.waitFor(() => {
      expect(get).toHaveBeenCalledTimes(3)
    })
    await flush()
    expect(posted).toHaveLength(0)
    expect(getAssetSource('missing')).toBeUndefined()
    expect(getThumbUrl('unregistered')).toBeUndefined()
  })

  it('never asks the AssetSource for an asset without a relative path', async () => {
    withAssets({ a1: { sourceRootId: 'root' } })
    const source = createMemoryAssetSource()
    const resolve = vi
      .spyOn(source, 'resolveFile')
      .mockResolvedValue({ ok: true, value: jpeg('any.jpg') })
    registerAssetSource('root', source)
    setFilmstripVisibleAssetIds(['a1'])
    const get = vi.spyOn(cache, 'get')

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(get).toHaveBeenCalledTimes(1)
    })
    await flush()
    expect(resolve).not.toHaveBeenCalled()
    expect(posted).toHaveLength(0)
  })

  it('runs the import decode deferred for the same JPEG for its owner, never a second one', async () => {
    const file = jpeg('a1.jpg')
    retainAssetSource('a1', file)
    let importedName: string | undefined
    void processAsset({ assetId: 'a1', file }).then((result) => {
      importedName = result.name
    })
    expect(getDeferredLazyAssetIds()).toEqual(['a1'])

    // Polka's tray feeds no filmstrip window: the tile's ask runs it
    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(getQueuedDecodeAssetIds()).toEqual(['a1'])
    })
    expect(getDeferredLazyAssetIds()).toEqual([])
    for (const run of backgroundTasks.splice(0)) {
      run()
    }
    expect(posted).toHaveLength(1)
    answer(0)
    await vi.waitFor(() => {
      expect(importedName).toBe('a1.jpg')
    })
    expect(posted).toHaveLength(1)
  })

  it('the import hears the failure of the deferred JPEG a tile asked for', async () => {
    const file = jpeg('broken.jpg')
    retainAssetSource('a1', file)
    const imported = processAsset({ assetId: 'a1', file })

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(getQueuedDecodeAssetIds()).toEqual(['a1'])
    })
    for (const run of backgroundTasks.splice(0)) {
      run()
    }
    const job = posted[0]
    assert.ok(job)
    job.worker.fail(job.request)
    await expect(imported).rejects.toThrow('decode failed')
  })

  it('an off-now JPEG a tile asks for decodes without waiting for the now set', async () => {
    retainAssetSource('a1', jpeg('a1.jpg'))

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(getQueuedDecodeAssetIds()).toEqual(['a1'])
    })
    expect(getDeferredLazyAssetIds()).toEqual([])
    for (const run of backgroundTasks.splice(0)) {
      run()
    }
    expect(posted).toHaveLength(1)
    answer(0)
    await vi.waitFor(() => {
      expect(getThumbUrl('a1')).toBe('blob:decoded')
    })
  })

  it('an import decode after the tile asked is not deferred: it decodes and hears its own failure', async () => {
    setFilmstripVisibleAssetIds(['a1'])
    const file = jpeg('broken.jpg')
    retainAssetSource('a1', file)
    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    setFilmstripVisibleAssetIds([])
    await flush()

    // the import reaches the file second, off-now: it still decodes
    const imported = processAsset({ assetId: 'a1', file })
    expect(getDeferredLazyAssetIds()).toEqual([])
    await vi.waitFor(() => {
      expect(getQueuedDecodeAssetIds()).toEqual(['a1'])
    })
    for (const run of backgroundTasks.splice(0)) {
      run()
    }
    const job = posted[1]
    assert.ok(job)
    job.worker.fail(job.request)
    await expect(imported).rejects.toThrow('decode failed')

    // a reset forgets the ask
    resetAssetPool()
    void processAsset({ assetId: 'a1', file }).catch(() => undefined)
    expect(getDeferredLazyAssetIds()).toEqual(['a1'])
  })

  it('a miss with no File to read asks again once the File is retained', async () => {
    withAssets({ a1: { sourceRootId: 'gone', relativePath: 'a1.png' } })
    setFilmstripVisibleAssetIds(['a1'])
    const get = vi.spyOn(cache, 'get')

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(get).toHaveBeenCalledTimes(1)
    })
    await flush()
    expect(posted).toHaveLength(0)

    // restore / `Allow access`: the folder's verify retains the File later
    retainAssetSource('a1', png('a1.png'))
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    answer(0)
    await vi.waitFor(() => {
      expect(getThumbUrl('a1')).toBe('blob:decoded')
    })
    // the wait is spent: a later retain asks nothing
    retainAssetSource('a1', png('a1-again.png'))
    await flush()
    expect(posted).toHaveLength(1)
  })

  it('a reset or a removed photo forgets the miss that waits for its File', async () => {
    withAssets({ a1: { sourceRootId: 'gone', relativePath: 'a1.png' } })
    setFilmstripVisibleAssetIds(['a1'])
    const get = vi.spyOn(cache, 'get')
    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(get).toHaveBeenCalledTimes(1)
    })
    await flush()

    resetThumbCache()
    retainAssetSource('a1', png('a1.png'))
    await flush()
    expect(get).toHaveBeenCalledTimes(1)

    withAssets({ a2: { sourceRootId: 'gone', relativePath: 'a2.png' } })
    ensureThumb('a2', 'e'.repeat(64))
    await vi.waitFor(() => {
      expect(get).toHaveBeenCalledTimes(2)
    })
    await flush()
    removeFailedImportAsset('a2')
    retainAssetSource('a2', png('a2.png'))
    await flush()
    expect(get).toHaveBeenCalledTimes(2)
    expect(posted).toHaveLength(0)
  })

  it('queues an off-now PNG on the idle background lane only', async () => {
    retainAssetSource('p1', png('p1.png'))

    ensureThumb('p1', KEY)
    await vi.waitFor(() => {
      expect(getQueuedDecodeAssetIds()).toEqual(['p1'])
    })
    expect(posted).toHaveLength(0)

    for (const run of backgroundTasks.splice(0)) {
      run()
    }
    expect(posted).toHaveLength(1)
  })

  it('queues the now-set miss ahead of queued now-lane prefetch work', async () => {
    const limit = getEffectiveDecodeSlotLimitForTests()
    const busy = Array.from({ length: limit }, (_, i) => `busy-${String(i)}`)
    setFilmstripVisibleAssetIds([...busy, 'import', 'a1'])
    for (const id of busy) {
      void processAsset({ assetId: id, file: png(`${id}.png`) })
    }
    void processAsset({ assetId: 'import', file: png('import.png') })
    expect(posted).toHaveLength(limit)
    retainAssetSource('a1', png('a1.png'))

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(getQueuedDecodeAssetIds()).toContain('a1')
    })
    answer(0)
    await vi.waitFor(() => {
      expect(posted).toHaveLength(limit + 1)
    })
    expect(posted[limit]?.request.file.name).toBe('a1.png')
  })

  it('leaves an asset with a pending import thumb decode to that job', async () => {
    setFilmstripVisibleAssetIds(['a1', 'tier'])
    const file = png('a1.png')
    retainAssetSource('a1', file)
    const imported = processAsset({ assetId: 'a1', file })
    expect(posted).toHaveLength(1)
    const get = vi.spyOn(cache, 'get')

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(get).toHaveBeenCalledTimes(1)
    })
    await flush()
    expect(posted).toHaveLength(1)
    answer(0)
    await expect(imported).resolves.toMatchObject({ assetId: 'a1' })

    // A working-tier job (1280) does not block the thumb320 miss decode.
    const tierFile = png('tier.png')
    retainAssetSource('tier', tierFile)
    void processAsset({
      assetId: 'tier',
      file: tierFile,
      priority: 'zoom',
      maxEdge: 1280,
    })
    expect(posted).toHaveLength(2)
    ensureThumb('tier', 'd'.repeat(64))
    await vi.waitFor(() => {
      expect(posted).toHaveLength(3)
    })
    expect(posted[2]?.request.maxEdge).toBe(THUMB_MAX_EDGE)
  })

  it('a failed decode publishes nothing and a later mount retries', async () => {
    setFilmstripVisibleAssetIds(['a1'])
    retainAssetSource('a1', jpeg('a1.jpg'))

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    const first = posted[0]
    assert.ok(first)
    first.worker.fail(first.request)
    await flush()
    expect(getThumbUrl('a1')).toBeUndefined()

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(posted).toHaveLength(2)
    })
  })

  it('an in-flight miss decode survives leave-now and publishes on remount', async () => {
    setFilmstripVisibleAssetIds(['a1'])
    retainAssetSource('a1', jpeg('a1.jpg'))

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    setFilmstripVisibleAssetIds([])
    await flush()
    setFilmstripVisibleAssetIds(['a1'])
    ensureThumb('a1', KEY)

    answer(0)
    await vi.waitFor(() => {
      expect(getThumbUrl('a1')).toBe('blob:decoded')
    })
    expect(posted).toHaveLength(1)
  })

  it('a queued miss decode that leaves now and remounts publishes its own decode', async () => {
    const limit = getEffectiveDecodeSlotLimitForTests()
    const busy = Array.from({ length: limit }, (_, i) => `busy-${String(i)}`)
    setFilmstripVisibleAssetIds([...busy, 'a1'])
    for (const id of busy) {
      void processAsset({ assetId: id, file: png(`${id}.png`) })
    }
    retainAssetSource('a1', jpeg('a1.jpg'))

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(getQueuedDecodeAssetIds()).toContain('a1')
    })
    setFilmstripVisibleAssetIds(busy)
    await flush()
    setFilmstripVisibleAssetIds([...busy, 'a1'])
    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(getQueuedDecodeAssetIds()).toEqual(['a1'])
    })

    answer(0)
    await vi.waitFor(() => {
      expect(posted).toHaveLength(limit + 1)
    })
    answer(limit)
    await vi.waitFor(() => {
      expect(getThumbUrl('a1')).toBe('blob:decoded')
    })
    expect(posted).toHaveLength(limit + 1)
  })

  it('a File resolved after book B opened is kept for neither book', async () => {
    withAssets({ a1: { sourceRootId: 'root', relativePath: 'trip/a1.jpg' } })
    const source = createMemoryAssetSource()
    source.seedFile('root', 'trip/a1.jpg', new Uint8Array([1, 2]).buffer, 5)
    const resolveFile = source.resolveFile.bind(source)
    let release: (() => void) | undefined
    vi.spyOn(source, 'resolveFile').mockImplementation(
      (rootId, relativePath) =>
        new Promise((resolve) => {
          release = () => {
            resolve(resolveFile(rootId, relativePath))
          }
        }),
    )
    registerAssetSource('root', source)

    const resolving = sourceFileFor('a1')
    assert(release !== undefined)
    resetBookStore({
      book: { ...getBookStoreSnapshot().book, id: 'book-b' },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    release()

    expect(await resolving).toBeUndefined()
    expect(getAssetSource('a1')).toBeUndefined()
  })

  it('a miss decode that ends as its book is left returns nothing', async () => {
    setFilmstripVisibleAssetIds(['a1'])
    retainAssetSource('a1', jpeg('a1.jpg'))
    const controller = new AbortController()
    const decoding = decodeThumbOnCacheMiss('a1', controller.signal)
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    answer(0)
    controller.abort()

    expect(await decoding).toBeNull()
  })

  it('reset aborts an in-flight miss decode without publishing', async () => {
    setFilmstripVisibleAssetIds(['a1'])
    retainAssetSource('a1', jpeg('a1.jpg'))

    ensureThumb('a1', KEY)
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    resetThumbCache()
    answer(0)
    await flush()
    expect(getThumbUrl('a1')).toBeUndefined()
  })
})
