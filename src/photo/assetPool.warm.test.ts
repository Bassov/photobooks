import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  askThumbDecode,
  getDeferredLazyAssetIds,
  getQueuedDecodeAssetIds,
  hasDeferredLazyDecode,
  noteDecodeScrollActivity,
  processAsset,
  promoteDeferredLazyToWarm,
  resetAssetPool,
  setBookUsedAssetIds,
  setDecodeBackgroundIdleForTests,
  setTrayViewAssetIds,
  setVisibleAssetIds,
  warmAssetPool,
} from './assetPool'
import { resetDecodeScrollQuietForTests } from './decodeScrollQuiet'
import type { PhotoWorkerRequest } from './processPhoto'

/** Fake decode worker: replies only when the test calls `reply(id)`. */
class ManualWorker {
  static instances: ManualWorker[] = []
  readonly posted: PhotoWorkerRequest[] = []
  private readonly listeners = new Set<(event: MessageEvent) => void>()

  constructor() {
    ManualWorker.instances.push(this)
  }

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
    this.posted.push(request)
  }

  reply(id: string): void {
    const event = {
      data: {
        id,
        ok: true,
        name: 'x.jpg',
        mimeType: 'image/jpeg',
        byteLength: 1,
        width: 4,
        height: 2,
        correctedWidth: 4,
        correctedHeight: 2,
        orientation: 1,
        previewBuffer: new Uint8Array([7]).buffer,
        previewMimeType: 'image/webp',
      },
    } as MessageEvent
    for (const listener of [...this.listeners]) {
      listener(event)
    }
  }

  fail(id: string): void {
    const event = { data: { id, ok: false, error: 'bad data' } } as MessageEvent
    for (const listener of [...this.listeners]) {
      listener(event)
    }
  }

  terminate(): void {
    this.listeners.clear()
  }
}

function allPosted(): PhotoWorkerRequest[] {
  return ManualWorker.instances.flatMap((worker) => worker.posted)
}

function postedNames(): string[] {
  return allPosted().map((request) => request.file.name)
}

function replyTo(name: string): void {
  for (const worker of ManualWorker.instances) {
    const request = worker.posted.find((entry) => entry.file.name === name)
    if (request !== undefined) {
      worker.reply(request.id)
      return
    }
  }
  throw new Error(`${name} was not posted`)
}

function failTo(name: string): void {
  for (const worker of ManualWorker.instances) {
    const request = worker.posted.find((entry) => entry.file.name === name)
    if (request !== undefined) {
      worker.fail(request.id)
      return
    }
  }
  throw new Error(`${name} was not posted`)
}

function jpeg(name: string): File {
  return new File([new Uint8Array([0xff, 0xd8])], name, { type: 'image/jpeg' })
}

function png(name: string): File {
  return new File([new Uint8Array([1])], name, { type: 'image/png' })
}

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

describe('assetPool background warm jobs', () => {
  beforeEach(() => {
    ManualWorker.instances = []
    // Four cores → three decode workers.
    Object.defineProperty(navigator, 'hardwareConcurrency', {
      configurable: true,
      value: 4,
    })
    vi.stubGlobal('Worker', ManualWorker)
    warmAssetPool()
    setVisibleAssetIds([])
  })

  afterEach(() => {
    resetAssetPool()
    resetDecodeScrollQuietForTests()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('queues an off-now JPEG warm job on the background lane instead of deferring it', () => {
    void processAsset({ assetId: 'lazy', file: jpeg('lazy.jpg') })
    void processAsset({
      assetId: 'warm',
      file: jpeg('warm.jpg'),
      priority: 'background',
      backgroundWarm: true,
      noPoolRetry: true,
    })

    expect(getDeferredLazyAssetIds()).toEqual(['lazy'])
    expect(getQueuedDecodeAssetIds()).toEqual(['warm'])
    expect(postedNames()).toEqual([])

    setDecodeBackgroundIdleForTests(true)
    expect(postedNames()).toEqual(['warm.jpg'])
  })

  it('promotes an import-deferred JPEG and settles both owners with its result', async () => {
    const owner = processAsset({ assetId: 'deferred', file: jpeg('d.jpg') })
    expect(hasDeferredLazyDecode('deferred')).toBe(true)

    const promoted = promoteDeferredLazyToWarm('deferred')

    expect(promoted).toBeInstanceOf(Promise)
    expect(hasDeferredLazyDecode('deferred')).toBe(false)
    expect(getQueuedDecodeAssetIds()).toEqual(['deferred'])
    expect(promoteDeferredLazyToWarm('deferred')).toBeUndefined()
    setDecodeBackgroundIdleForTests(true)
    replyTo('d.jpg')
    const [fromOwner, fromWarm] = await Promise.all([owner, promoted])
    expect(fromOwner.assetId).toBe('deferred')
    expect(fromWarm).toBe(fromOwner)
  })

  it('a failed promoted decode rejects the owner too, by default', async () => {
    const owner = processAsset({ assetId: 'bad', file: jpeg('bad.jpg') })
    const promoted = promoteDeferredLazyToWarm('bad')
    setDecodeBackgroundIdleForTests(true)
    failTo('bad.jpg')
    await expect(promoted).rejects.toThrow()
    await expect(owner).rejects.toThrow()
    expect(hasDeferredLazyDecode('bad')).toBe(false)
  })

  it('keepOwnerOnFailure: a failed promoted decode puts the owner back to waiting for now, never rejected', async () => {
    let ownerSettled = false
    const owner = processAsset({ assetId: 'bad', file: jpeg('bad.jpg') })
    void owner.then(
      () => (ownerSettled = true),
      () => (ownerSettled = true),
    )
    const promoted = promoteDeferredLazyToWarm('bad', true)
    setDecodeBackgroundIdleForTests(true)
    failTo('bad.jpg')
    await expect(promoted).rejects.toThrow()
    await Promise.resolve()
    expect(ownerSettled).toBe(false)
    expect(hasDeferredLazyDecode('bad')).toBe(true)
    // shown later: the owner's own decode runs and the owner hears its result
    setVisibleAssetIds(['bad'])
    expect(postedNames()).toEqual(['bad.jpg', 'bad.jpg'])
    const second = need(
      ManualWorker.instances
        .flatMap((worker) =>
          worker.posted.map((request) => ({ worker, request })),
        )
        .filter(({ request }) => request.file.name === 'bad.jpg')
        .at(-1),
    )
    second.worker.fail(second.request.id)
    await expect(owner).rejects.toThrow()
  })

  it('keepOwnerOnFailure, lane first: a tile asking while the lane reads the file hears the failure through the owner', async () => {
    const owner = processAsset({ assetId: 'bad', file: jpeg('bad.jpg') })
    const promoted = promoteDeferredLazyToWarm('bad', true)
    setDecodeBackgroundIdleForTests(true)
    expect(postedNames()).toEqual(['bad.jpg'])
    // the tile in view asks while the lane holds the decode: nothing is deferred to run
    askThumbDecode('bad')
    expect(postedNames()).toEqual(['bad.jpg'])
    failTo('bad.jpg')
    await expect(promoted).rejects.toThrow()
    await expect(owner).rejects.toThrow()
    expect(hasDeferredLazyDecode('bad')).toBe(false)
  })

  it('keepOwnerOnFailure, lane first: a photo shown or placed while the lane reads it hears the failure', async () => {
    const shown = processAsset({ assetId: 'shown', file: jpeg('shown.jpg') })
    const placed = processAsset({ assetId: 'placed', file: jpeg('p.jpg') })
    const promotedShown = promoteDeferredLazyToWarm('shown', true)
    const promotedPlaced = promoteDeferredLazyToWarm('placed', true)
    setDecodeBackgroundIdleForTests(true)
    setVisibleAssetIds(['shown'])
    setBookUsedAssetIds(['placed'])
    failTo('shown.jpg')
    failTo('p.jpg')
    await expect(promotedShown).rejects.toThrow()
    await expect(promotedPlaced).rejects.toThrow()
    await expect(shown).rejects.toThrow()
    await expect(placed).rejects.toThrow()
    expect(getDeferredLazyAssetIds()).toEqual([])
  })

  it('keepOwnerOnFailure, view first: the tile reads the file, the lane finds nothing to take, the owner hears the failure', async () => {
    const owner = processAsset({ assetId: 'bad', file: jpeg('bad.jpg') })
    askThumbDecode('bad')
    expect(promoteDeferredLazyToWarm('bad', true)).toBeUndefined()
    setDecodeBackgroundIdleForTests(true)
    expect(postedNames()).toEqual(['bad.jpg'])
    failTo('bad.jpg')
    await expect(owner).rejects.toThrow()
    expect(hasDeferredLazyDecode('bad')).toBe(false)
  })

  it('keepOwnerOnFailure still rejects the owner on an abort', async () => {
    const controller = new AbortController()
    const owner = processAsset({
      assetId: 'gone',
      file: jpeg('g.jpg'),
      signal: controller.signal,
    })
    controller.abort()
    const promoted = promoteDeferredLazyToWarm('gone', true)
    await expect(promoted).rejects.toMatchObject({ name: 'AbortError' })
    await expect(owner).rejects.toMatchObject({ name: 'AbortError' })
    expect(hasDeferredLazyDecode('gone')).toBe(false)
  })

  it('promotion rejects both owners when the deferred signal is aborted', async () => {
    const controller = new AbortController()
    const owner = processAsset({
      assetId: 'gone',
      file: jpeg('g.jpg'),
      signal: controller.signal,
    })
    controller.abort()

    const promoted = promoteDeferredLazyToWarm('gone')

    await expect(promoted).rejects.toMatchObject({ name: 'AbortError' })
    await expect(owner).rejects.toMatchObject({ name: 'AbortError' })
    expect(getQueuedDecodeAssetIds()).toEqual([])
    setDecodeBackgroundIdleForTests(true)
    expect(postedNames()).toEqual([])
  })

  it('an asset that entered now is no longer promotable', () => {
    void processAsset({ assetId: 'seen', file: jpeg('s.jpg') })
    setVisibleAssetIds(['seen'])
    expect(postedNames()).toEqual(['s.jpg'])
    expect(promoteDeferredLazyToWarm('seen')).toBeUndefined()
  })

  it('starts one warm job while the filmstrip scrolls; other background work waits', async () => {
    vi.useFakeTimers()
    try {
      for (const name of ['w1', 'w2']) {
        void processAsset({
          assetId: name,
          file: jpeg(`${name}.jpg`),
          priority: 'background',
          backgroundWarm: true,
          noPoolRetry: true,
        })
      }
      void processAsset({ assetId: 'bg', file: png('bg.png') })
      noteDecodeScrollActivity(10_000)

      setDecodeBackgroundIdleForTests(true)
      expect(postedNames()).toEqual(['w1.jpg'])
      // Second warm job waits for the in-flight one even when idle fires again.
      setDecodeBackgroundIdleForTests(true)
      expect(postedNames()).toEqual(['w1.jpg'])

      replyTo('w1.jpg')
      await vi.advanceTimersByTimeAsync(0)
      expect(postedNames()).toEqual(['w1.jpg', 'w2.jpg'])
      expect(getQueuedDecodeAssetIds()).toEqual(['bg'])

      // Scroll quiet over: the idle cap takes the rest.
      resetDecodeScrollQuietForTests()
      setDecodeBackgroundIdleForTests(true)
      expect(postedNames()).toEqual(['w1.jpg', 'w2.jpg', 'bg.png'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('without warm jobs, scroll quiet keeps the background lane idle', () => {
    void processAsset({ assetId: 'bg', file: png('bg.png') })
    noteDecodeScrollActivity(10_000)
    setDecodeBackgroundIdleForTests(true)
    expect(postedNames()).toEqual([])
    expect(getQueuedDecodeAssetIds()).toEqual(['bg'])
  })
})

describe("assetPool: Polka tray's view first (setTrayViewAssetIds)", () => {
  beforeEach(() => {
    ManualWorker.instances = []
    // Four cores → three decode workers.
    Object.defineProperty(navigator, 'hardwareConcurrency', {
      configurable: true,
      value: 4,
    })
    vi.stubGlobal('Worker', ManualWorker)
    warmAssetPool()
    setVisibleAssetIds([])
  })

  afterEach(() => {
    resetAssetPool()
    resetDecodeScrollQuietForTests()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  /** Import-deferred JPEGs every tile asked for: queued on the background lane, in this order. */
  function askedImports(ids: readonly string[]) {
    const owners = ids.map((id) => {
      const owner = processAsset({ assetId: id, file: jpeg(`${id}.jpg`) })
      askThumbDecode(id)
      return owner
    })
    // the reset after each test rejects the owners still waiting
    void Promise.allSettled(owners)
    return owners
  }

  it('a tile in view is decoded before the photos queued ahead of it', () => {
    void Promise.allSettled(askedImports(['a', 'b', 'c', 'd', 'e']))
    expect(getQueuedDecodeAssetIds()).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(postedNames()).toEqual([])
    setTrayViewAssetIds(['e'])
    // now lane: no idle wait, ahead of the four older ones
    expect(postedNames()).toEqual(['e.jpg'])
    setDecodeBackgroundIdleForTests(true)
    expect(postedNames()).toEqual(['e.jpg', 'a.jpg', 'b.jpg'])
  })

  it('a tile in view whose decode is still deferred is asked and decoded now', async () => {
    const owner = processAsset({ assetId: 'v', file: jpeg('v.jpg') })
    expect(hasDeferredLazyDecode('v')).toBe(true)
    setTrayViewAssetIds(['v'])
    expect(hasDeferredLazyDecode('v')).toBe(false)
    expect(postedNames()).toEqual(['v.jpg'])
    replyTo('v.jpg')
    expect((await owner).assetId).toBe('v')
  })

  it('a tile that leaves the view while queued goes back in its line, not aborted', async () => {
    // three photos in view take the three workers; the fourth waits on the now lane
    const owners = askedImports(['a', 'b', 'c', 'x'])
    setTrayViewAssetIds(['a', 'b', 'c', 'x'])
    expect(postedNames()).toEqual(['a.jpg', 'b.jpg', 'c.jpg'])
    setTrayViewAssetIds(['a', 'b', 'c'])
    expect(getQueuedDecodeAssetIds()).toEqual(['x'])
    replyTo('a.jpg')
    // back on the background lane: a freed worker waits for idle, then takes it
    expect(postedNames()).toEqual(['a.jpg', 'b.jpg', 'c.jpg'])
    setDecodeBackgroundIdleForTests(true)
    // per worker: x went to the one a freed
    expect(postedNames().toSorted()).toEqual([
      'a.jpg',
      'b.jpg',
      'c.jpg',
      'x.jpg',
    ])
    replyTo('x.jpg')
    expect((await need(owners[3])).assetId).toBe('x')
  })

  it('a tile that leaves the view while decoded keeps its decode, and its owner hears a failure', async () => {
    const [owner] = askedImports(['bad'])
    setTrayViewAssetIds(['bad'])
    expect(postedNames()).toEqual(['bad.jpg'])
    setTrayViewAssetIds([])
    failTo('bad.jpg')
    await expect(need(owner)).rejects.toThrow()
    expect(hasDeferredLazyDecode('bad')).toBe(false)
  })
})
