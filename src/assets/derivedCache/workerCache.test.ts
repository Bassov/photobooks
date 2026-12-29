import { describe, expect, it } from 'vitest'

import { runDerivedCacheContract } from '../derivedCache.contract.test-helpers'
import { createMemoryDerivedCache } from './memory'
import type { DerivedCache } from './types'
import {
  connectWorkerDerivedCache,
  serveDerivedCacheRequest,
  type DerivedCachePort,
  type DerivedCacheWorkerRequest,
  type DerivedCacheWorkerResponse,
} from './workerCache'

const HASH = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

type Listener = (event: MessageEvent<DerivedCacheWorkerResponse>) => void

/** A worker stand-in: requests and replies cross as structured clones (a reply's transfer list moves its buffers). */
function fakeWorker(open: () => Promise<DerivedCache>) {
  const listeners: Record<'message' | 'error' | 'messageerror', Listener[]> = {
    message: [],
    error: [],
    messageerror: [],
  }
  const sent: DerivedCacheWorkerRequest[] = []
  const transferred: Transferable[][] = []
  const port: DerivedCachePort = {
    postMessage(message) {
      sent.push(message)
      void serveDerivedCacheRequest(open, structuredClone(message)).then(
        ({ response, transfer }) => {
          transferred.push(transfer)
          const data = structuredClone(response, { transfer })
          for (const l of listeners.message)
            l(new MessageEvent('message', { data }))
        },
      )
    },
    addEventListener(type, listener) {
      listeners[type].push(listener)
    },
  }
  const fail = (type: 'error' | 'messageerror' = 'error') => {
    for (const l of listeners[type]) l(new MessageEvent(type))
  }
  return { port, sent, transferred, fail }
}

runDerivedCacheContract(async () => {
  const memory = createMemoryDerivedCache()
  const cache = await connectWorkerDerivedCache(
    fakeWorker(() => Promise.resolve(memory)).port,
  )
  return {
    cache,
    seedCorrupted: (assetHash, presetId) => {
      memory.seedCorrupted(assetHash, presetId)
    },
  }
})

describe('worker DerivedCache', () => {
  it('rejects when the worker cannot open its cache, so the caller falls back', async () => {
    await expect(
      connectWorkerDerivedCache(
        fakeWorker(() => Promise.reject(new Error('no OPFS'))).port,
      ),
    ).rejects.toThrow('no OPFS')
  })

  it('hands a read’s bytes over (transferred), keeps a put’s bytes with the caller (cloned)', async () => {
    const memory = createMemoryDerivedCache()
    const worker = fakeWorker(() => Promise.resolve(memory))
    const cache = await connectWorkerDerivedCache(worker.port)
    const bytes = new Uint8Array([1, 2, 3]).buffer
    await cache.put(HASH, 'thumb', { bytes, mimeType: 'image/jpeg' })
    expect(bytes.byteLength).toBe(3)
    const got = await cache.get(HASH, 'thumb')
    expect(got.ok && [...new Uint8Array(got.value.bytes)]).toEqual([1, 2, 3])
    expect(worker.transferred.at(-1)).toHaveLength(1)
    expect(worker.sent.map((m) => m.op)).toEqual(['open', 'put', 'get'])
  })

  it('answers as a failed store once the worker is lost: a miss, has false', async () => {
    const worker = fakeWorker(() => new Promise<never>(() => undefined))
    const opening = connectWorkerDerivedCache(worker.port)
    worker.fail()
    await expect(opening).rejects.toThrow('derived-cache worker failed')

    const live = fakeWorker(() => Promise.resolve(createMemoryDerivedCache()))
    const cache = await connectWorkerDerivedCache(live.port)
    live.fail()
    expect(await cache.get(HASH, 'thumb')).toEqual({
      ok: false,
      code: 'corrupted',
    })
    expect(await cache.has(HASH, 'thumb')).toBe(false)
    expect(
      await cache.put(HASH, 'thumb', {
        bytes: new ArrayBuffer(1),
        mimeType: 'image/jpeg',
      }),
    ).toEqual({ ok: false, code: 'corrupted' })
    expect(await cache.delete(HASH, 'thumb')).toEqual({
      ok: false,
      code: 'corrupted',
    })
    expect(await cache.clear()).toEqual({ ok: false, code: 'corrupted' })
    // a lost worker is not asked again
    expect(live.sent.map((m) => m.op)).toEqual(['open'])
  })

  it('settles each request by its own reply, once; a stray reply is let be', async () => {
    const listeners: ((
      event: MessageEvent<DerivedCacheWorkerResponse>,
    ) => void)[] = []
    const sent: DerivedCacheWorkerRequest[] = []
    const reply = (data: DerivedCacheWorkerResponse) => {
      for (const l of listeners) l(new MessageEvent('message', { data }))
    }
    const connecting = connectWorkerDerivedCache({
      postMessage: (message) => sent.push(message),
      addEventListener: (type, listener) => {
        if (type === 'message') listeners.push(listener)
      },
    })
    reply({ id: 99, ok: true, value: 'stray' })
    reply({ id: 0, ok: true, value: true })
    const cache = await connecting
    const first = cache.has(HASH, 'thumb')
    const second = cache.has(HASH, 'thumb')
    expect(sent.map((m) => m.id)).toEqual([0, 1, 2])
    reply({ id: 2, ok: true, value: true })
    reply({ id: 1, ok: true, value: false })
    // a second reply to a settled request changes nothing
    reply({ id: 2, ok: true, value: false })
    expect(await Promise.all([first, second])).toEqual([false, true])
  })

  it('counts an unreadable reply as a lost worker', async () => {
    const live = fakeWorker(() => Promise.resolve(createMemoryDerivedCache()))
    const cache = await connectWorkerDerivedCache(live.port)
    live.fail('messageerror')
    expect(await cache.has(HASH, 'thumb')).toBe(false)
    expect(live.sent.map((m) => m.op)).toEqual(['open'])
  })

  it('fails only the request that cannot be sent', async () => {
    const live = fakeWorker(() => Promise.resolve(createMemoryDerivedCache()))
    const cache = await connectWorkerDerivedCache(live.port)
    const uncloneable = {
      bytes: new ArrayBuffer(1),
      mimeType: 'image/jpeg',
      extra: () => undefined,
    }
    expect(await cache.put(HASH, 'thumb', uncloneable)).toEqual({
      ok: false,
      code: 'corrupted',
    })
    expect(await cache.has(HASH, 'thumb')).toBe(false)
    expect(live.sent.map((m) => m.op)).toEqual(['open', 'put', 'has'])
  })

  it('names the worker-side error of a request', async () => {
    const broken: DerivedCache = {
      ...createMemoryDerivedCache(),
      get: () => Promise.reject(new Error('read failed')),
    }
    const served = await serveDerivedCacheRequest(
      () => Promise.resolve(broken),
      {
        id: 7,
        op: 'get',
        assetHash: HASH,
        presetId: 'thumb',
      },
    )
    expect(served).toEqual({
      response: { id: 7, ok: false, error: 'read failed' },
      transfer: [],
    })
  })
})
