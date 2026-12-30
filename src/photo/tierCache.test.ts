import assert from 'node:assert/strict'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryDerivedCache, setDerivedCacheForTests } from '../assets'
import {
  getPendingRetryAssetIdsForTests,
  getQueuedDecodeAssetIds,
  processAsset,
  resetAssetPool,
  runImportBatch,
  setVisibleAssetIds,
} from './assetPool'
import {
  bindAssetScope,
  noteAssetScope,
  resetAssetSources,
  retainAssetSource,
} from './assetSources'
import { mockWorkerSuccess } from './photo.test-helpers'
import {
  LARGEST_WINDOW,
  TIER_CACHE_BYTES,
  screenTierBytes,
  cancelTier,
  getTierCacheBytesForTests,
  setTierCacheByteBudgetForTests,
  getTierUrl,
  putCachedTierForHash,
  requestTier,
  resetTierCache,
  seedWorkingPreview,
  setThumbStoredListener,
  dualThumbCacheKey,
  selectTierEncodeBuffers,
  shouldSeedThumbFromDual,
  subscribeTier,
  tierJobPriority,
} from './tierCache'
import { HIDPI_PREVIEW_EDGE, WORKING_PREVIEW_EDGE } from './imageTiers'
import { tierPresetId } from '../assets/derivedCache/presets'

const SAMPLE_HASH =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

function jpeg(name: string): File {
  return new File([new Uint8Array([1])], name, { type: 'image/jpeg' })
}

/** A byte budget for the tests: their pictures are 1 byte each, so it holds this many. */
const TEST_BUDGET = 48

describe('tierCache', () => {
  afterEach(() => {
    setTierCacheByteBudgetForTests()
    resetTierCache()
    resetAssetSources()
    resetAssetPool()
    setDerivedCacheForTests(undefined)
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('keeps one screen of the largest window twice, in bytes', () => {
    expect(LARGEST_WINDOW).toEqual({ width: 2560, height: 1300, dpr: 1.5 })
    // 3840 × 1950 device px, 2 bytes each, twice
    expect(TIER_CACHE_BYTES).toBe(2 * 3840 * 1950 * 2)
    expect(TIER_CACHE_BYTES).toBe(29_952_000)
    expect(screenTierBytes({ width: 100, height: 50, dpr: 2 }, 3)).toBe(
      3 * 200 * 100 * 2,
    )
  })

  it('publishes one object url per frame and revokes the oldest past the byte budget', async () => {
    setTierCacheByteBudgetForTests(TEST_BUDGET)
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    let created = 0
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      created += 1
      return `blob:tier-${String(created)}`
    })
    const revoke = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => undefined)
    mockWorkerSuccess({
      ok: true,
      name: 'a.jpg',
      mimeType: 'image/jpeg',
      byteLength: 1,
      width: 2,
      height: 2,
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      previewBuffer: new Uint8Array([1]).buffer,
      previewMimeType: 'image/jpeg',
    })

    const count = TEST_BUDGET + 1
    for (let index = 0; index < count; index += 1) {
      const assetId = `asset-${String(index)}`
      retainAssetSource(assetId, jpeg(`${assetId}.jpg`))
      requestTier(assetId, 320)
    }

    for (let step = 0; step < count + 5; step += 1) {
      await Promise.resolve()
      const queued = callbacks.splice(0)
      for (const callback of queued) {
        callback(0)
      }
    }

    expect(getTierUrl('asset-0', 320)).toBeUndefined()
    expect(getTierUrl(`asset-${String(count - 1)}`, 320)).toBe(
      `blob:tier-${String(count)}`,
    )
    expect(revoke).toHaveBeenCalled()
    expect(created).toBe(count)
  })

  it('never throws out a tier a reader holds for ones nobody does; lets it go once it is let go', async () => {
    setTierCacheByteBudgetForTests(2)
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    let created = 0
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      created += 1
      return `blob:held-${String(created)}`
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    mockWorkerSuccess({
      ok: true,
      name: 'a.jpg',
      mimeType: 'image/jpeg',
      byteLength: 1,
      width: 2,
      height: 2,
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      previewBuffer: new Uint8Array([1]).buffer,
      previewMimeType: 'image/jpeg',
    })
    const settle = async () => {
      for (let step = 0; step < 12; step += 1) {
        await Promise.resolve()
        for (const callback of callbacks.splice(0)) {
          callback(0)
        }
      }
    }
    retainAssetSource('held', jpeg('held.jpg'))
    const release = subscribeTier('held', 1280, () => undefined)
    requestTier('held', 1280)
    await settle()
    expect(getTierUrl('held', 1280)).toBe('blob:held-1')
    for (let index = 0; index < 4; index += 1) {
      const assetId = `free-${String(index)}`
      retainAssetSource(assetId, jpeg(`${assetId}.jpg`))
      requestTier(assetId, 1280)
      await settle()
    }
    // the held one is the oldest, yet it stays; the free ones past the budget left
    expect(getTierUrl('held', 1280)).toBe('blob:held-1')
    expect(getTierUrl('free-0', 1280)).toBeUndefined()
    expect(getTierUrl('free-3', 1280)).toBe('blob:held-5')
    expect(getTierCacheBytesForTests().urls).toBe(2)
    // let go under a smaller budget: the cache trims after the task, with nothing new stored
    setTierCacheByteBudgetForTests(1)
    release()
    expect(getTierUrl('held', 1280)).toBe('blob:held-1')
    await Promise.resolve()
    expect(getTierUrl('held', 1280)).toBeUndefined()
    expect(getTierCacheBytesForTests().urls).toBe(1)
  })

  it('a tier of a book left is not held by a reader of an equal photo id in the open one', async () => {
    setTierCacheByteBudgetForTests(2)
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    let created = 0
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      created += 1
      return `blob:scope-${String(created)}`
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    mockWorkerSuccess({
      ok: true,
      name: 'a.jpg',
      mimeType: 'image/jpeg',
      byteLength: 1,
      width: 2,
      height: 2,
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      previewBuffer: new Uint8Array([1]).buffer,
      previewMimeType: 'image/jpeg',
    })
    const settle = async () => {
      for (let step = 0; step < 12; step += 1) {
        await Promise.resolve()
        for (const callback of callbacks.splice(0)) {
          callback(0)
        }
      }
    }
    let scope = 'book-a'
    bindAssetScope(() => scope)
    noteAssetScope()
    const release = subscribeTier('x', 1280, () => undefined)
    retainAssetSource('x', jpeg('x.jpg'))
    requestTier('x', 1280)
    await settle()
    expect(getTierUrl('x', 1280)).toBe('blob:scope-1')
    scope = 'book-b'
    noteAssetScope()
    await settle()
    for (const id of ['y', 'z']) {
      retainAssetSource(id, jpeg(`${id}.jpg`))
      requestTier(id, 1280)
      await settle()
    }
    // book a's `x` went for book b's free ones, though a reader of `x` listens
    scope = 'book-a'
    noteAssetScope()
    expect(getTierUrl('x', 1280)).toBeUndefined()
    release()
  })

  it('does not enqueue a second job for the same asset and tier', async () => {
    let posts = 0
    class CountingWorker {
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

      postMessage(data: { id: string }): void {
        posts += 1
        queueMicrotask(() => {
          const event = {
            data: {
              id: data.id,
              ok: true,
              name: 'a.jpg',
              mimeType: 'image/jpeg',
              byteLength: 1,
              width: 1,
              height: 1,
              correctedWidth: 1,
              correctedHeight: 1,
              orientation: 1,
              previewBuffer: new Uint8Array([1]).buffer,
              previewMimeType: 'image/jpeg',
            },
          } as MessageEvent
          for (const listener of this.listeners.get('message') ?? []) {
            listener(event)
          }
        })
      }

      terminate(): void {
        this.listeners.clear()
      }
    }
    vi.stubGlobal('Worker', CountingWorker)
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    retainAssetSource('a', jpeg('a.jpg'))
    requestTier('a', 640)
    requestTier('a', 640)
    await Promise.resolve()
    expect(posts).toBe(1)
  })

  it('another book’s scope aborts the left book’s jobs and wakes the readers after the task', async () => {
    const posted: unknown[] = []
    class SilentWorker {
      addEventListener(): void {
        return undefined
      }
      removeEventListener(): void {
        return undefined
      }
      postMessage(data: unknown): void {
        posted.push(data)
      }
      terminate(): void {
        return undefined
      }
    }
    vi.stubGlobal('Worker', SilentWorker)
    let book = 'book-a'
    bindAssetScope(() => book)
    const heard = vi.fn()
    subscribeTier('x', 640, heard)
    retainAssetSource('x', jpeg('a.jpg'))
    requestTier('x', 640)
    await Promise.resolve()
    const jobs = (): number =>
      posted.filter((data) => (data as { type?: string }).type !== 'cancel')
        .length
    expect(jobs()).toBe(1)

    // B's reader notes the switch itself: A's job stops, B's starts.
    book = 'book-b'
    retainAssetSource('x', jpeg('b.jpg'))
    requestTier('x', 640)
    expect(heard).not.toHaveBeenCalled()
    await Promise.resolve()
    expect(heard).toHaveBeenCalledTimes(1)
    expect(jobs()).toBe(2)

    // Back to A: its job was aborted, so a request starts it again.
    book = 'book-a'
    noteAssetScope()
    requestTier('x', 640)
    await Promise.resolve()
    expect(jobs()).toBe(3)
    bindAssetScope(() => '')
  })

  it('publishes a tier requested again after the last subscriber cancels', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:again')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    mockWorkerSuccess({
      ok: true,
      name: 'a.jpg',
      mimeType: 'image/jpeg',
      byteLength: 1,
      width: 2,
      height: 2,
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      previewBuffer: new Uint8Array([1]).buffer,
      previewMimeType: 'image/jpeg',
    })
    retainAssetSource('a', jpeg('a.jpg'))
    const unsubscribe = subscribeTier('a', 320, () => undefined)
    requestTier('a', 320)
    unsubscribe()
    requestTier('a', 320)

    for (let step = 0; step < 4; step += 1) {
      await Promise.resolve()
      const queued = callbacks.splice(0)
      for (const callback of queued) {
        callback(0)
      }
    }

    expect(getTierUrl('a', 320)).toBe('blob:again')
  })

  it('still finishes an import after a tier request is cancelled', async () => {
    let release: (() => void) | undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    class GatedWorker {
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

      postMessage(data: { id: string; file: File }): void {
        void gate.then(() => {
          const event = {
            data: {
              id: data.id,
              ok: true,
              name: data.file.name,
              mimeType: 'image/jpeg',
              byteLength: 1,
              width: 1,
              height: 1,
              correctedWidth: 1,
              correctedHeight: 1,
              orientation: 1,
              previewBuffer: new Uint8Array([1]).buffer,
              previewMimeType: 'image/jpeg',
            },
          } as MessageEvent
          for (const listener of this.listeners.get('message') ?? []) {
            listener(event)
          }
        })
      }

      terminate(): void {
        this.listeners.clear()
      }
    }
    Object.defineProperty(navigator, 'hardwareConcurrency', {
      configurable: true,
      value: 1,
    })
    vi.stubGlobal('Worker', GatedWorker)
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    const imported = jpeg('imported.jpg')
    retainAssetSource('imp', imported)
    retainAssetSource('tier-asset', jpeg('tier.jpg'))
    const batch = runImportBatch([{ assetId: 'imp', file: imported }], {
      // Visible so JPEG is not lazy-deferred while we cancel a peer tier job.
      priority: 'visible',
    })
    await Promise.resolve()
    requestTier('tier-asset', 320)
    cancelTier('tier-asset', 320)
    release?.()
    const { results, errors } = await batch
    expect(errors).toHaveLength(0)
    expect(results.map((result) => result.assetId)).toEqual(['imp'])
    expect(getTierUrl('tier-asset', 320)).toBeUndefined()
  })

  it('sends cover when the session file asks for it', async () => {
    let cover = false
    class CoverWorker {
      private listeners = new Map<string, Set<(event: MessageEvent) => void>>()

      addEventListener(
        type: string,
        listener: (event: MessageEvent) => void,
      ): void {
        const set = this.listeners.get(type) ?? new Set()
        set.add(listener)
        this.listeners.set(type, set)
      }

      removeEventListener(): void {
        // no-op
      }

      postMessage(data: { id: string; cover?: boolean }): void {
        cover = data.cover === true
        queueMicrotask(() => {
          const event = {
            data: {
              id: data.id,
              ok: false,
              error: 'stop',
            },
          } as MessageEvent
          for (const listener of this.listeners.get('message') ?? []) {
            listener(event)
          }
        })
      }

      terminate(): void {
        this.listeners.clear()
      }
    }
    vi.stubGlobal('Worker', CoverWorker)
    retainAssetSource('a', jpeg('a.jpg'), { cover: true })
    requestTier('a', 320)
    await Promise.resolve()
    expect(cover).toBe(true)
    expect(getTierUrl('a', 320)).toBeUndefined()
  })

  it('a tier job dropped as its photo leaves view is not run again when it comes back (book-pictures-stay)', async () => {
    // two cores: one decode worker, so the tier job waits behind the photo it decodes; nothing is answered
    Object.defineProperty(navigator, 'hardwareConcurrency', {
      configurable: true,
      value: 2,
    })
    const posted: { name: string; maxEdge: number | undefined }[] = []
    class HeldWorker {
      addEventListener(): void {
        // never answers: the jobs stay where they are
      }
      removeEventListener(): void {
        // nothing was listened to
      }
      postMessage(data: { file: File; maxEdge?: number }): void {
        posted.push({ name: data.file.name, maxEdge: data.maxEdge })
      }
      terminate(): void {
        // nothing runs
      }
    }
    vi.stubGlobal('Worker', HeldWorker)
    try {
      setVisibleAssetIds(['busy', 'sharp'])
      retainAssetSource('sharp', jpeg('sharp.jpg'))
      void processAsset({
        assetId: 'busy',
        file: jpeg('busy.jpg'),
        priority: 'visible',
      }).catch(() => undefined)
      requestTier('sharp', WORKING_PREVIEW_EDGE)
      await vi.waitFor(() => {
        expect(getQueuedDecodeAssetIds()).toContain('sharp')
      })
      // the cell scrolls away: its queued job is dropped, and the tier's readers own any next ask
      setVisibleAssetIds(['busy'])
      expect(getQueuedDecodeAssetIds()).not.toContain('sharp')
      expect(getPendingRetryAssetIdsForTests()).toEqual([])
      // back in view with no reader asking: no 1280 encode runs for nobody
      setVisibleAssetIds(['busy', 'sharp'])
      await Promise.resolve()
      expect(getQueuedDecodeAssetIds()).not.toContain('sharp')
      expect(posted.map((p) => p.name)).toEqual(['busy.jpg'])
    } finally {
      Reflect.deleteProperty(navigator, 'hardwareConcurrency')
    }
  })

  it('reset notifies subscribers and aborts an in-flight tier', () => {
    vi.stubGlobal(
      'Worker',
      class {
        addEventListener(): void {
          // hang
        }
        removeEventListener(): void {
          // no-op
        }
        postMessage(): void {
          // no-op
        }
        terminate(): void {
          // no-op
        }
      },
    )
    retainAssetSource('a', jpeg('a.jpg'))
    const listener = vi.fn()
    subscribeTier('a', 320, listener)
    requestTier('a', 320)
    resetTierCache()
    expect(listener).toHaveBeenCalled()
    expect(getTierUrl('a', 320)).toBeUndefined()
  })

  it('putCachedTierForHash no-ops on empty hash', async () => {
    const cache = createMemoryDerivedCache()
    const put = vi.spyOn(cache, 'put')
    setDerivedCacheForTests(cache)
    await putCachedTierForHash('a', '')
    expect(put).not.toHaveBeenCalled()
  })

  it('putCachedTierForHash writes last encoded tier after hash arrives', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:late-hash')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const cache = createMemoryDerivedCache()
    setDerivedCacheForTests(cache)
    mockWorkerSuccess({
      ok: true,
      name: 'a.jpg',
      mimeType: 'image/jpeg',
      byteLength: 1,
      width: 2,
      height: 2,
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      previewBuffer: new Uint8Array([6]).buffer,
      previewMimeType: 'image/jpeg',
    })
    retainAssetSource('a', jpeg('a.jpg'))

    requestTier('a', 320)
    for (let step = 0; step < 10; step += 1) {
      await Promise.resolve()
      const queued = callbacks.splice(0)
      for (const callback of queued) {
        callback(0)
      }
    }
    expect(getTierUrl('a', 320)).toBe('blob:late-hash')

    await putCachedTierForHash('a', SAMPLE_HASH)
    const stored = await cache.get(SAMPLE_HASH, 'tier-320')
    expect(stored.ok).toBe(true)
    assert.equal(stored.ok, true)
    expect(new Uint8Array(stored.value.bytes)).toEqual(new Uint8Array([6]))
  })

  it('keeps tier buffers up to the byte budget and re-produces an evicted one', async () => {
    setTierCacheByteBudgetForTests(TEST_BUDGET)
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:reproduced')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const cache = createMemoryDerivedCache()
    setDerivedCacheForTests(cache)
    const hashFor = (index: number): string =>
      index.toString(16).padStart(64, '0')
    const preset = tierPresetId(WORKING_PREVIEW_EDGE)
    const count = TEST_BUDGET + 2
    for (let index = 0; index < count; index += 1) {
      await seedWorkingPreview(
        `asset-${String(index)}`,
        new Uint8Array([index]).buffer,
        'image/jpeg',
      )
    }

    let retained = 0
    for (let index = 0; index < count; index += 1) {
      await putCachedTierForHash(`asset-${String(index)}`, hashFor(index))
      if ((await cache.get(hashFor(index), preset)).ok) {
        retained += 1
      }
    }
    expect(retained).toBe(TEST_BUDGET)
    expect(getTierCacheBytesForTests().kept).toBe(TEST_BUDGET)
    expect((await cache.get(hashFor(0), preset)).ok).toBe(false)
    expect((await cache.get(hashFor(1), preset)).ok).toBe(false)
    expect((await cache.get(hashFor(count - 1), preset)).ok).toBe(true)

    mockWorkerSuccess({
      ok: true,
      name: 'asset-0.jpg',
      mimeType: 'image/jpeg',
      byteLength: 1,
      width: 2,
      height: 2,
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      previewBuffer: new Uint8Array([7]).buffer,
      previewMimeType: 'image/jpeg',
      workingBuffer: new Uint8Array([9]).buffer,
      workingMimeType: 'image/webp',
    })
    retainAssetSource('asset-0', jpeg('asset-0.jpg'))
    requestTier('asset-0', WORKING_PREVIEW_EDGE)
    for (let step = 0; step < 10; step += 1) {
      await Promise.resolve()
      for (const callback of callbacks.splice(0)) {
        callback(0)
      }
    }
    expect(getTierUrl('asset-0', WORKING_PREVIEW_EDGE)).toBe('blob:reproduced')

    await putCachedTierForHash('asset-0', hashFor(0))
    const stored = await cache.get(hashFor(0), preset)
    assert.equal(stored.ok, true)
    expect(stored.value.mimeType).toBe('image/webp')
    expect(new Uint8Array(stored.value.bytes)).toEqual(new Uint8Array([9]))
    // The re-produced tier is the newest entry; the oldest survivor left.
    await putCachedTierForHash('asset-2', hashFor(2) + 'x')
    expect((await cache.get(hashFor(2) + 'x', preset)).ok).toBe(false)
  })

  it('falls back to thumb preset when File is gone and tier miss', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:thumb-fallback')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const cache = createMemoryDerivedCache()
    setDerivedCacheForTests(cache)
    await cache.put(SAMPLE_HASH, 'thumb', {
      bytes: new Uint8Array([4, 5]).buffer,
      mimeType: 'image/jpeg',
    })
    const worker = vi.fn()
    vi.stubGlobal('Worker', worker)

    requestTier('missing-file', 320, SAMPLE_HASH)
    for (let step = 0; step < 5; step += 1) {
      await Promise.resolve()
      const queued = callbacks.splice(0)
      for (const callback of queued) {
        callback(0)
      }
    }

    expect(getTierUrl('missing-file', 320)).toBe('blob:thumb-fallback')
    expect(worker).not.toHaveBeenCalled()
  })

  it('hydrates a hashed tier from DerivedCache without encoding', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:hydrated')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const cache = createMemoryDerivedCache()
    setDerivedCacheForTests(cache)
    await cache.put(SAMPLE_HASH, 'tier-320', {
      bytes: new Uint8Array([9]).buffer,
      mimeType: 'image/jpeg',
    })
    const worker = vi.fn()
    vi.stubGlobal('Worker', worker)

    requestTier('a', 320, SAMPLE_HASH)
    await Promise.resolve()
    await Promise.resolve()
    callbacks[0]?.(0)

    expect(getTierUrl('a', 320)).toBe('blob:hydrated')
    expect(worker).not.toHaveBeenCalled()
  })

  it('puts encoded tiers into DerivedCache when hashed', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:encoded')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const cache = createMemoryDerivedCache()
    setDerivedCacheForTests(cache)
    mockWorkerSuccess({
      ok: true,
      name: 'a.jpg',
      mimeType: 'image/jpeg',
      byteLength: 1,
      width: 2,
      height: 2,
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      previewBuffer: new Uint8Array([7]).buffer,
      previewMimeType: 'image/jpeg',
    })
    retainAssetSource('a', jpeg('a.jpg'))

    requestTier('a', 320, SAMPLE_HASH)
    for (let step = 0; step < 10; step += 1) {
      await Promise.resolve()
      const queued = callbacks.splice(0)
      for (const callback of queued) {
        callback(0)
      }
    }

    expect(getTierUrl('a', 320)).toBe('blob:encoded')
    const stored = await cache.get(SAMPLE_HASH, 'tier-320')
    expect(stored.ok).toBe(true)
    assert.equal(stored.ok, true)
    expect(new Uint8Array(stored.value.bytes)).toEqual(new Uint8Array([7]))
  })

  it('does not put into DerivedCache when unhashed', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:plain')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const cache = createMemoryDerivedCache()
    const put = vi.spyOn(cache, 'put')
    setDerivedCacheForTests(cache)
    mockWorkerSuccess({
      ok: true,
      name: 'a.jpg',
      mimeType: 'image/jpeg',
      byteLength: 1,
      width: 2,
      height: 2,
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      previewBuffer: new Uint8Array([1]).buffer,
      previewMimeType: 'image/jpeg',
    })
    retainAssetSource('a', jpeg('a.jpg'))

    requestTier('a', 320)
    for (let step = 0; step < 10; step += 1) {
      await Promise.resolve()
      const queued = callbacks.splice(0)
      for (const callback of queued) {
        callback(0)
      }
    }

    expect(getTierUrl('a', 320)).toBe('blob:plain')
    expect(put).not.toHaveBeenCalled()
  })

  it('selectTierEncodeBuffers prefers working fields only for dualTiers', () => {
    const previewBuffer = new Uint8Array([1]).buffer
    const workingBuffer = new Uint8Array([2]).buffer
    expect(
      selectTierEncodeBuffers(false, {
        previewBuffer,
        previewMimeType: 'image/jpeg',
        workingBuffer,
        workingMimeType: 'image/webp',
      }),
    ).toEqual({ buffer: previewBuffer, mimeType: 'image/jpeg' })
    expect(
      selectTierEncodeBuffers(true, {
        previewBuffer,
        previewMimeType: 'image/jpeg',
        workingBuffer,
        workingMimeType: 'image/webp',
      }),
    ).toEqual({ buffer: workingBuffer, mimeType: 'image/webp' })
    expect(
      selectTierEncodeBuffers(true, {
        previewBuffer,
        previewMimeType: 'image/jpeg',
      }),
    ).toEqual({ buffer: previewBuffer, mimeType: 'image/jpeg' })
  })

  it('shouldSeedThumbFromDual requires dualTiers, non-empty thumb, and cacheKey', () => {
    const preview = new Uint8Array([1]).buffer
    const empty = new ArrayBuffer(0)
    expect(
      shouldSeedThumbFromDual(true, { previewBuffer: preview }, SAMPLE_HASH),
    ).toBe(true)
    expect(
      dualThumbCacheKey(true, { previewBuffer: preview }, SAMPLE_HASH),
    ).toBe(SAMPLE_HASH)
    expect(
      shouldSeedThumbFromDual(false, { previewBuffer: preview }, SAMPLE_HASH),
    ).toBe(false)
    expect(
      shouldSeedThumbFromDual(true, { previewBuffer: empty }, SAMPLE_HASH),
    ).toBe(false)
    expect(
      dualThumbCacheKey(true, { previewBuffer: empty }, SAMPLE_HASH),
    ).toBeUndefined()
    expect(
      shouldSeedThumbFromDual(true, { previewBuffer: preview }, undefined),
    ).toBe(false)
    expect(shouldSeedThumbFromDual(true, { previewBuffer: preview }, '')).toBe(
      false,
    )
  })

  it('does not seed thumb from dual encode when previewBuffer is empty', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:empty-thumb')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const cache = createMemoryDerivedCache()
    setDerivedCacheForTests(cache)
    class EmptyThumbWorker {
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

      postMessage(data: { id: string }): void {
        queueMicrotask(() => {
          const event = {
            data: {
              id: data.id,
              ok: true,
              name: 'e.jpg',
              mimeType: 'image/jpeg',
              byteLength: 1,
              width: 2,
              height: 2,
              correctedWidth: 2,
              correctedHeight: 2,
              orientation: 1,
              previewBuffer: new ArrayBuffer(0),
              previewMimeType: 'image/webp',
              workingBuffer: new Uint8Array([8]).buffer,
              workingMimeType: 'image/webp',
            },
          } as MessageEvent
          for (const listener of this.listeners.get('message') ?? []) {
            listener(event)
          }
        })
      }

      terminate(): void {
        this.listeners.clear()
      }
    }
    vi.stubGlobal('Worker', EmptyThumbWorker)
    retainAssetSource('empty-thumb', jpeg('e.jpg'))
    const told = vi.fn()
    setThumbStoredListener(told)
    requestTier('empty-thumb', WORKING_PREVIEW_EDGE, SAMPLE_HASH)
    for (let step = 0; step < 20; step += 1) {
      await Promise.resolve()
      const queued = callbacks.splice(0)
      for (const callback of queued) {
        callback(0)
      }
    }
    const thumb = await cache.get(SAMPLE_HASH, 'thumb')
    expect(thumb.ok).toBe(false)
    // no thumb stored: the thumb cache hears nothing
    expect(told).not.toHaveBeenCalled()
    setThumbStoredListener(undefined)
    const working = await cache.get(
      SAMPLE_HASH,
      tierPresetId(WORKING_PREVIEW_EDGE),
    )
    expect(working.ok).toBe(true)
  })

  it('seedWorkingPreview stores WebP under the working preset', async () => {
    const cache = createMemoryDerivedCache()
    const put = vi.spyOn(cache, 'put')
    setDerivedCacheForTests(cache)
    const bytes = new Uint8Array([1, 2, 3]).buffer

    await seedWorkingPreview('a1', bytes, 'image/webp', SAMPLE_HASH)

    const got = await cache.get(SAMPLE_HASH, tierPresetId(WORKING_PREVIEW_EDGE))
    expect(got.ok).toBe(true)
    assert.equal(got.ok, true)
    expect(got.value.mimeType).toBe('image/webp')
    expect(new Uint8Array(got.value.bytes)).toEqual(new Uint8Array([1, 2, 3]))
    const putArgs = put.mock.calls[0]
    expect(putArgs?.[2]?.bytes).not.toBe(bytes)
    expect(putArgs?.[2]?.mimeType).toBe('image/webp')
    // Retained copy — mutating the source must not change the cache row.
    new Uint8Array(bytes)[0] = 99
    const again = await cache.get(
      SAMPLE_HASH,
      tierPresetId(WORKING_PREVIEW_EDGE),
    )
    assert.equal(again.ok, true)
    expect(new Uint8Array(again.value.bytes)[0]).toBe(1)
  })

  it('seedWorkingPreview keeps an independent lastTier buffer without a cacheKey', async () => {
    const cache = createMemoryDerivedCache()
    setDerivedCacheForTests(cache)
    const bytes = new Uint8Array([4, 5, 6]).buffer
    await seedWorkingPreview('solo', bytes, 'image/webp')
    new Uint8Array(bytes)[0] = 99
    await putCachedTierForHash('solo', SAMPLE_HASH)
    const got = await cache.get(SAMPLE_HASH, tierPresetId(WORKING_PREVIEW_EDGE))
    expect(got.ok).toBe(true)
    assert.equal(got.ok, true)
    expect(new Uint8Array(got.value.bytes)).toEqual(new Uint8Array([4, 5, 6]))
    expect(got.value.mimeType).toBe('image/webp')
  })

  it('seedWorkingPreview skips DerivedCache when cacheKey is missing or empty', async () => {
    const cache = createMemoryDerivedCache()
    const put = vi.spyOn(cache, 'put')
    setDerivedCacheForTests(cache)
    const bytes = new Uint8Array([4, 5]).buffer

    await expect(
      seedWorkingPreview('no-key', bytes, 'image/webp'),
    ).resolves.toBeUndefined()
    await expect(
      seedWorkingPreview('empty-key', bytes, 'image/webp', ''),
    ).resolves.toBeUndefined()
    expect(put).not.toHaveBeenCalled()
  })

  it('hydrates a legacy JPEG working-preview row without re-encode', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:legacy-jpeg')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const cache = createMemoryDerivedCache()
    setDerivedCacheForTests(cache)
    await cache.put(SAMPLE_HASH, tierPresetId(WORKING_PREVIEW_EDGE), {
      bytes: new Uint8Array([9, 8, 7]).buffer,
      mimeType: 'image/jpeg',
    })
    const worker = vi.fn()
    vi.stubGlobal('Worker', worker)

    requestTier('legacy', WORKING_PREVIEW_EDGE, SAMPLE_HASH)
    for (let step = 0; step < 10; step += 1) {
      await Promise.resolve()
      const queued = callbacks.splice(0)
      for (const callback of queued) {
        callback(0)
      }
    }

    expect(getTierUrl('legacy', WORKING_PREVIEW_EDGE)).toBe('blob:legacy-jpeg')
    expect(worker).not.toHaveBeenCalled()
  })

  it('encodes working preview with dualTiers and seeds thumb+working cache rows', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:working')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const cache = createMemoryDerivedCache()
    setDerivedCacheForTests(cache)
    const posts: { dualTiers?: boolean; maxEdge: number }[] = []
    class DualWorker {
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
        dualTiers?: boolean
        maxEdge: number
      }): void {
        const entry: { dualTiers?: boolean; maxEdge: number } = {
          maxEdge: data.maxEdge,
        }
        if (data.dualTiers !== undefined) {
          entry.dualTiers = data.dualTiers
        }
        posts.push(entry)
        queueMicrotask(() => {
          const event = {
            data: {
              id: data.id,
              ok: true,
              name: 'w.jpg',
              mimeType: 'image/jpeg',
              byteLength: 2,
              width: 4,
              height: 4,
              correctedWidth: 4,
              correctedHeight: 4,
              orientation: 1,
              previewBuffer: new Uint8Array([10]).buffer,
              previewMimeType: 'image/webp',
              workingBuffer: new Uint8Array([20, 21]).buffer,
              workingMimeType: 'image/webp',
            },
          } as MessageEvent
          for (const listener of this.listeners.get('message') ?? []) {
            listener(event)
          }
        })
      }

      terminate(): void {
        this.listeners.clear()
      }
    }
    vi.stubGlobal('Worker', DualWorker)
    retainAssetSource('work', jpeg('w.jpg'))
    // the thumb cache hears of the thumb as its write starts (book-pictures-stay)
    const told: { assetId: string; key: string; stored: boolean }[] = []
    setThumbStoredListener((assetId, key) => {
      void cache.has(key, 'thumb').then((stored) => {
        told.push({ assetId, key, stored })
      })
    })

    requestTier('work', WORKING_PREVIEW_EDGE, SAMPLE_HASH)
    for (let step = 0; step < 20; step += 1) {
      await Promise.resolve()
      const queued = callbacks.splice(0)
      for (const callback of queued) {
        callback(0)
      }
    }

    expect(posts[0]?.dualTiers).toBe(true)
    expect(posts[0]?.maxEdge).toBe(WORKING_PREVIEW_EDGE)
    expect(getTierUrl('work', WORKING_PREVIEW_EDGE)).toBe('blob:working')
    expect(told).toEqual([{ assetId: 'work', key: SAMPLE_HASH, stored: false }])
    setThumbStoredListener(undefined)
    const thumb = await cache.get(SAMPLE_HASH, 'thumb')
    expect(thumb.ok).toBe(true)
    assert.equal(thumb.ok, true)
    expect(new Uint8Array(thumb.value.bytes)).toEqual(new Uint8Array([10]))
    const working = await cache.get(
      SAMPLE_HASH,
      tierPresetId(WORKING_PREVIEW_EDGE),
    )
    expect(working.ok).toBe(true)
    assert.equal(working.ok, true)
    expect(new Uint8Array(working.value.bytes)).toEqual(
      new Uint8Array([20, 21]),
    )
    expect(working.value.mimeType).toBe('image/webp')
  })

  it('does not set dualTiers when requesting a non-working tier edge', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:320')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const posts: { dualTiers?: boolean; maxEdge: number }[] = []
    class CaptureWorker {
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
        dualTiers?: boolean
        maxEdge: number
      }): void {
        const entry: { dualTiers?: boolean; maxEdge: number } = {
          maxEdge: data.maxEdge,
        }
        if (data.dualTiers !== undefined) {
          entry.dualTiers = data.dualTiers
        }
        posts.push(entry)
        queueMicrotask(() => {
          const event = {
            data: {
              id: data.id,
              ok: true,
              name: 't.jpg',
              mimeType: 'image/jpeg',
              byteLength: 1,
              width: 2,
              height: 2,
              correctedWidth: 2,
              correctedHeight: 2,
              orientation: 1,
              previewBuffer: new Uint8Array([1]).buffer,
              previewMimeType: 'image/jpeg',
            },
          } as MessageEvent
          for (const listener of this.listeners.get('message') ?? []) {
            listener(event)
          }
        })
      }

      terminate(): void {
        this.listeners.clear()
      }
    }
    vi.stubGlobal('Worker', CaptureWorker)
    retainAssetSource('t320', jpeg('t.jpg'))
    requestTier('t320', 320)
    for (let step = 0; step < 10; step += 1) {
      await Promise.resolve()
      const queued = callbacks.splice(0)
      for (const callback of queued) {
        callback(0)
      }
    }
    expect(posts[0]?.maxEdge).toBe(320)
    expect(posts[0]?.dualTiers).toBeUndefined()
  })

  it('falls back to previewBuffer when dualTiers response omits workingBuffer', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    let blobType = ''
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      blobType = (blob as Blob).type
      return 'blob:fallback'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    mockWorkerSuccess({
      ok: true,
      name: 'f.jpg',
      mimeType: 'image/jpeg',
      byteLength: 1,
      width: 2,
      height: 2,
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      previewBuffer: new Uint8Array([7]).buffer,
      previewMimeType: 'image/jpeg',
    })
    retainAssetSource('fb', jpeg('f.jpg'))

    requestTier('fb', WORKING_PREVIEW_EDGE)
    for (let step = 0; step < 10; step += 1) {
      await Promise.resolve()
      const queued = callbacks.splice(0)
      for (const callback of queued) {
        callback(0)
      }
    }

    expect(getTierUrl('fb', WORKING_PREVIEW_EDGE)).toBe('blob:fallback')
    expect(blobType).toBe('image/jpeg')
  })

  it('keeps one URL for a tier requested again before its frame publishes it', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback): number =>
      callbacks.push(cb),
    )
    let created = 0
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      created += 1
      return `blob:once-${String(created)}`
    })
    const revoke = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => undefined)
    mockWorkerSuccess({
      ok: true,
      name: 'a.jpg',
      mimeType: 'image/jpeg',
      byteLength: 1,
      width: 2,
      height: 2,
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      previewBuffer: new Uint8Array([1]).buffer,
      previewMimeType: 'image/jpeg',
    })
    retainAssetSource('a', jpeg('a.jpg'))
    requestTier('a', 320)
    await vi.waitFor(() => {
      expect(callbacks).toHaveLength(1)
    })
    // Encoded and waiting for its frame: neither cached nor in flight.
    requestTier('a', 320)
    retainAssetSource('b', jpeg('b.jpg'))
    requestTier('b', 320)
    await vi.waitFor(() => {
      for (const callback of callbacks.splice(0)) {
        callback(0)
      }
      expect(getTierUrl('b', 320)).toBe('blob:once-2')
    })

    expect(getTierUrl('a', 320)).toBe('blob:once-1')
    expect(created).toBe(2)
    expect(revoke).not.toHaveBeenCalled()
  })

  it('ranks the 2560 step below working-preview jobs', () => {
    expect(tierJobPriority(WORKING_PREVIEW_EDGE)).toBe('zoom')
    expect(tierJobPriority(HIDPI_PREVIEW_EDGE)).toBe('prefetch')
  })
})
