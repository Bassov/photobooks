import type {
  DerivedCache,
  DerivedCacheEntry,
  DerivedCacheResult,
} from './types'

/**
 * The derived cache over a worker (perf-thumb-warm-slice-steady). The OPFS adapter makes several Blink objects per
 * read (a file handle, a `File`, the read itself) that are finalized inside the next major GC's pause of the thread
 * that made them; a thousand thumbs read back on the main thread put tens of ms of that pause into a scroll frame.
 * In a worker they are the worker's garbage. Bytes come back transferred, so a read costs the main thread one
 * message.
 */

type KeyedOp = 'get' | 'has' | 'delete'

export type DerivedCacheWorkerRequest =
  | { id: number; op: 'open' | 'clear' }
  | { id: number; op: KeyedOp; assetHash: string; presetId: string }
  | {
      id: number
      op: 'put'
      assetHash: string
      presetId: string
      entry: DerivedCacheEntry
    }

/** A request before its id (each member of the union on its own). */
type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never

export type DerivedCacheWorkerResponse =
  | { id: number; ok: true; value: unknown }
  | { id: number; ok: false; error: string }

/** What the worker answers with and the buffers it hands over (a read's bytes). */
export interface ServedResponse {
  response: DerivedCacheWorkerResponse
  transfer: Transferable[]
}

/** The worker side: one request on `open()`'s cache. `open` answers once the cache is there, or with its error. */
export async function serveDerivedCacheRequest(
  open: () => Promise<DerivedCache>,
  request: DerivedCacheWorkerRequest,
): Promise<ServedResponse> {
  const { id } = request
  try {
    const cache = await open()
    const value = await run(cache, request)
    const transfer: Transferable[] =
      request.op === 'get' &&
      (value as DerivedCacheResult<DerivedCacheEntry>).ok
        ? [(value as { value: DerivedCacheEntry }).value.bytes]
        : []
    return { response: { id, ok: true, value }, transfer }
  } catch (error) {
    return {
      response: {
        id,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      transfer: [],
    }
  }
}

function run(
  cache: DerivedCache,
  request: DerivedCacheWorkerRequest,
): Promise<unknown> {
  switch (request.op) {
    case 'open':
      return Promise.resolve(true)
    case 'clear':
      return cache.clear()
    case 'put':
      return cache.put(request.assetHash, request.presetId, request.entry)
    case 'get':
      return cache.get(request.assetHash, request.presetId)
    case 'has':
      return cache.has(request.assetHash, request.presetId)
    case 'delete':
      return cache.delete(request.assetHash, request.presetId)
  }
}

/** The main-thread end of the worker: a `Worker`, or a test's stand-in. */
export interface DerivedCachePort {
  postMessage: (message: DerivedCacheWorkerRequest) => void
  addEventListener: (
    type: 'message' | 'error' | 'messageerror',
    listener: (event: MessageEvent<DerivedCacheWorkerResponse>) => void,
  ) => void
}

const LOST: DerivedCacheResult<never> = { ok: false, code: 'corrupted' }

/**
 * The main-thread derived cache on `port`. Resolves once the worker's cache is open; rejects if it cannot open (no
 * OPFS there), so the caller falls back. A worker lost later answers as a failed store does: a miss
 * (`corrupted`), `false` for `has`.
 */
export async function connectWorkerDerivedCache(
  port: DerivedCachePort,
): Promise<DerivedCache> {
  let nextId = 0
  let lost: Error | undefined
  const pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >()
  port.addEventListener('message', (event) => {
    const reply = event.data
    const waiting = pending.get(reply.id)
    if (!waiting) return
    pending.delete(reply.id)
    if (reply.ok) waiting.resolve(reply.value)
    else waiting.reject(new Error(reply.error))
  })
  // a reply that cannot be read leaves its caller waiting for good: the worker counts as lost then too
  const lose = () => {
    lost = new Error('derived-cache worker failed')
    for (const waiting of pending.values()) waiting.reject(lost)
    pending.clear()
  }
  port.addEventListener('error', lose)
  port.addEventListener('messageerror', lose)
  const call = <T>(
    message: WithoutId<DerivedCacheWorkerRequest>,
  ): Promise<T> => {
    if (lost) return Promise.reject(lost)
    const id = nextId++
    return new Promise<T>((resolve, reject) => {
      pending.set(id, { resolve: resolve as (value: unknown) => void, reject })
      try {
        port.postMessage({ ...message, id })
      } catch (error) {
        // not cloneable: this request only
        pending.delete(id)
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    })
  }
  await call<true>({ op: 'open' })
  const orLost = <T>(promise: Promise<T>, fallback: T): Promise<T> =>
    promise.catch(() => fallback)
  return {
    get: (assetHash, presetId) =>
      orLost(call({ op: 'get', assetHash, presetId }), LOST),
    has: (assetHash, presetId) =>
      orLost(call({ op: 'has', assetHash, presetId }), false),
    // cloned, not transferred: the caller keeps its bytes (a thumb published from them)
    put: (assetHash, presetId, entry) =>
      orLost(call({ op: 'put', assetHash, presetId, entry }), LOST),
    delete: (assetHash, presetId) =>
      orLost(call({ op: 'delete', assetHash, presetId }), LOST),
    clear: () => orLost(call({ op: 'clear' }), LOST),
  }
}
