import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createMemoryDerivedCache } from './memory'
import type { DerivedCache } from './types'
import {
  serveDerivedCacheRequest,
  type DerivedCacheWorkerRequest,
  type DerivedCacheWorkerResponse,
} from './workerCache'

const HASH = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

type Listener = (event: MessageEvent<DerivedCacheWorkerResponse>) => void

/** A worker stand-in serving `open()`'s cache; `terminate` is watched. */
function fakeWorker(open: () => Promise<DerivedCache>) {
  const listeners: Listener[] = []
  return {
    terminate: vi.fn(),
    postMessage(message: DerivedCacheWorkerRequest) {
      void serveDerivedCacheRequest(open, message).then(({ response }) => {
        for (const l of listeners)
          l(new MessageEvent('message', { data: response }))
      })
    },
    addEventListener(type: string, listener: Listener) {
      if (type === 'message') listeners.push(listener)
    },
  }
}

const made: { worker: ReturnType<typeof fakeWorker> | undefined } = {
  worker: undefined,
}
let workerCache: () => Promise<DerivedCache>

vi.mock('./createDerivedCacheWorker', () => ({
  createDerivedCacheWorker: () => {
    made.worker = fakeWorker(() => workerCache())
    return made.worker
  },
}))

async function freshInstance() {
  vi.resetModules()
  return import('./instance')
}

describe('getDerivedCache', () => {
  beforeEach(() => {
    made.worker = undefined
    vi.stubGlobal('Worker', function Worker() {
      return undefined
    })
    vi.stubGlobal('navigator', {
      storage: {
        getDirectory: () => Promise.reject(new Error('no OPFS here')),
      },
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens the OPFS cache in its worker when there is one', async () => {
    const memory = createMemoryDerivedCache()
    workerCache = () => Promise.resolve(memory)
    const { getDerivedCache } = await freshInstance()
    const cache = await getDerivedCache()
    await cache.put(HASH, 'thumb', {
      bytes: new Uint8Array([4]).buffer,
      mimeType: 'image/jpeg',
    })
    expect(await memory.has(HASH, 'thumb')).toBe(true)
    expect(await getDerivedCache()).toBe(cache)
    expect(made.worker?.terminate).not.toHaveBeenCalled()
  })

  it('drops a worker that cannot open, then falls back to this thread and memory', async () => {
    workerCache = () => Promise.reject(new Error('no OPFS in the worker'))
    const { getDerivedCache } = await freshInstance()
    const cache = await getDerivedCache()
    expect(made.worker?.terminate).toHaveBeenCalledOnce()
    expect(await cache.has(HASH, 'thumb')).toBe(false)
  })

  it('makes no worker without OPFS (no secure context)', async () => {
    vi.stubGlobal('navigator', {})
    const { getDerivedCache } = await freshInstance()
    await getDerivedCache()
    expect(made.worker).toBeUndefined()
  })

  it('makes no worker without Worker', async () => {
    vi.stubGlobal('Worker', undefined)
    const { getDerivedCache } = await freshInstance()
    await getDerivedCache()
    expect(made.worker).toBeUndefined()
  })
})
