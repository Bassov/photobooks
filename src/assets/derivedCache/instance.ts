import { createMemoryDerivedCache } from './memory'
import { createOpfsDerivedCache } from './opfs'
import type { DerivedCache } from './types'
import { createDerivedCacheWorker } from './createDerivedCacheWorker'
import { connectWorkerDerivedCache } from './workerCache'

let override: DerivedCache | undefined
let cached: DerivedCache | undefined
let cachedPromise: Promise<DerivedCache> | undefined

export function setDerivedCacheForTests(cache: DerivedCache | undefined): void {
  override = cache
  cached = undefined
  cachedPromise = undefined
}

/**
 * The OPFS cache in its worker (`workerCache.ts`: its reads' Blink objects are finalized off the main thread's GC
 * pause). No worker or no OPFS here: the caller opens it on this thread, then in memory.
 */
async function openWorkerCache(): Promise<DerivedCache> {
  if (
    typeof Worker !== 'function' ||
    // `storage` is missing outside a secure context (no `navigator` at all throws here: the same fallback)
    typeof (navigator.storage as StorageManager | undefined)?.getDirectory !==
      'function'
  ) {
    throw new Error('no worker OPFS')
  }
  const worker = createDerivedCacheWorker()
  try {
    return await connectWorkerDerivedCache(worker)
  } catch (error) {
    worker.terminate()
    throw error
  }
}

export async function getDerivedCache(): Promise<DerivedCache> {
  if (override !== undefined) {
    return override
  }
  if (cached !== undefined) {
    return cached
  }
  cachedPromise ??= openWorkerCache()
    .catch(() => createOpfsDerivedCache())
    .then((cache) => {
      cached = cache
      return cache
    })
    .catch(() => {
      const memory = createMemoryDerivedCache()
      cached = memory
      return memory
    })
  return cachedPromise
}
