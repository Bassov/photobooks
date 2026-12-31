import { describe, expect, it, vi } from 'vitest'

import { createMemoryDerivedCache } from './memory'
import type { DerivedCacheWorkerRequest } from './workerCache'

const HASH = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

const memory = createMemoryDerivedCache()
const opened = vi.fn(() => Promise.resolve(memory))
vi.mock('./opfs', () => ({ createOpfsDerivedCache: () => opened() }))

describe('derivedCache.worker', () => {
  it('answers each request on one OPFS cache, a read’s bytes transferred', async () => {
    const posted = vi.fn()
    const scope = globalThis as unknown as {
      onmessage: ((event: { data: DerivedCacheWorkerRequest }) => void) | null
      postMessage: typeof posted
    }
    const before = scope.postMessage
    scope.postMessage = posted
    try {
      await import('./derivedCache.worker')
      await memory.put(HASH, 'thumb', {
        bytes: new Uint8Array([7]).buffer,
        mimeType: 'image/jpeg',
      })
      scope.onmessage?.({ data: { id: 1, op: 'open' } })
      scope.onmessage?.({
        data: { id: 2, op: 'get', assetHash: HASH, presetId: 'thumb' },
      })
      await vi.waitFor(() => {
        expect(posted).toHaveBeenCalledTimes(2)
      })
      expect(posted.mock.calls[0]).toEqual([
        { id: 1, ok: true, value: true },
        { transfer: [] },
      ])
      const [reply, options] = posted.mock.calls[1] as [
        { id: number; ok: boolean },
        { transfer: ArrayBuffer[] },
      ]
      expect(reply).toMatchObject({ id: 2, ok: true })
      expect(options.transfer).toHaveLength(1)
      expect(opened).toHaveBeenCalledOnce()
    } finally {
      scope.postMessage = before
      scope.onmessage = null
    }
  })
})
