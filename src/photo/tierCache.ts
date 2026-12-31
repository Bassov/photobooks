import { getDerivedCache } from '../assets/derivedCache/instance'
import { THUMB_PRESET_ID, tierPresetId } from '../assets/derivedCache/presets'
import { processAsset } from './assetPool'
import {
  assetSourceCovers,
  getAssetSource,
  noteAssetScope,
  scopedAssetKey,
  subscribeAssetScope,
} from './assetSources'
import type { DecodeJobPriority } from './decodeQueuePolicy'
import { WORKING_PREVIEW_EDGE } from './imageTiers'
import { revokeObjectUrlWhenUnused } from '../lib/objectUrlRevoke'
import { ByteLru } from './objectUrlLru'

/** The largest supported window: 2560 × 1300 css px at density 1.5. */
export const LARGEST_WINDOW = { width: 2560, height: 1300, dpr: 1.5 }

/**
 * Encoded bytes of the sharp pictures one screen of device px needs, at most: a picture asks for the ladder step
 * that covers it (up to 4 times its drawn px), and a 1280 / 2560 px JPEG or WebP of a photo is under 0.5 byte per px.
 */
const TIER_BYTES_PER_SCREEN_PX = 2

/** The bytes the sharp pictures of `screens` screens of `window` take, at most. */
export function screenTierBytes(
  window: { width: number; height: number; dpr: number },
  screens: number,
): number {
  const devicePx = window.width * window.dpr * (window.height * window.dpr)
  return screens * devicePx * TIER_BYTES_PER_SCREEN_PX
}

/**
 * The sharp pictures kept, in encoded bytes: one screen of the largest window twice (≈ 30 MB). Past it the
 * least recently used one leaves, never one a mounted reader holds (what is in view stays for what is not).
 */
export const TIER_CACHE_BYTES = screenTierBytes(LARGEST_WINDOW, 2)

let byteBudget = TIER_CACHE_BYTES

const listeners = new Map<string, Set<() => void>>()

/** A tier a mounted reader listens for (the open book's, under its scope): never thrown out for one nobody does.
 *  The key is the scope's prefix and the listener's key (`tierCacheKey`, `listenerKey`). */
function heldKey(key: string): boolean {
  const prefix = scopedAssetKey('')
  return key.startsWith(prefix) && listeners.has(key.slice(prefix.length))
}

const lru = new ByteLru<string>(() => byteBudget, {
  onRelease: revokeObjectUrlWhenUnused,
  keep: heldKey,
})

interface Inflight {
  controller: AbortController
}

const inflight = new Map<string, Inflight>()

interface PendingTier {
  key: string
  /** Who hears the publish (`listenerKey`). */
  listenerKey: string
  buffer: ArrayBuffer
  mimeType: string
}

const pending: PendingTier[] = []
let flushScheduled = false

/**
 * Last encoded tier bytes per cache key for put-after-hash, bounded like the
 * URL cache: an evicted tier is re-produced by its next `requestTier`.
 */
// Buffers hold no external resource; dropping the reference frees them.
const lastTier = new ByteLru<{ buffer: ArrayBuffer; mimeType: string }>(
  () => byteBudget,
)

function keepLastTier(
  key: string,
  entry: { buffer: ArrayBuffer; mimeType: string },
): void {
  lastTier.set(key, entry, entry.buffer.byteLength)
}

/** The open book's key: equal photo ids of two books never share a picture. */
function tierCacheKey(assetId: string, tier: number): string {
  return `${scopedAssetKey(assetId)}:${String(tier)}`
}

/** Listeners hear by photo id: a mounted reader stays subscribed across a book switch. */
function listenerKey(assetId: string, tier: number): string {
  return `${assetId}:${String(tier)}`
}

/**
 * Another book opened: its pictures live under its own keys, so the left book's jobs are aborted (they would take
 * decode slots) and every mounted reader reads again, after the current task (never inside a render).
 */
subscribeAssetScope(() => {
  for (const job of inflight.values()) {
    job.controller.abort()
  }
  inflight.clear()
  queueMicrotask(notifyAll)
})

function notifyAll(): void {
  for (const set of listeners.values()) {
    for (const listener of set) {
      listener()
    }
  }
}

export function getTierUrl(assetId: string, tier: number): string | undefined {
  return lru.get(tierCacheKey(assetId, tier))
}

export function subscribeTier(
  assetId: string,
  tier: number,
  listener: () => void,
): () => void {
  const key = listenerKey(assetId, tier)
  const set = listeners.get(key) ?? new Set()
  set.add(listener)
  listeners.set(key, set)
  return () => {
    set.delete(listener)
    if (set.size === 0) {
      listeners.delete(key)
      cancelTier(assetId, tier)
      // let go: past the budget the cache trims after the current task (a reader mounted in the same commit keeps it)
      queueMicrotask(() => {
        lru.trim()
      })
    }
  }
}

let thumbStoredListener:
  ((assetId: string, cacheKey: string) => void) | undefined

/**
 * Who hears of a thumb a dual-tier encode stores (the thumb cache, book-pictures-stay): told as its write starts, so
 * a thumb read that misses meanwhile, or ran before it, does not leave the photo marked as one with no thumb (its
 * cells would ask for a sharp picture its thumb covers). `undefined` stops the telling.
 */
export function setThumbStoredListener(
  listener: ((assetId: string, cacheKey: string) => void) | undefined,
): void {
  thumbStoredListener = listener
}

/** Test seam: the byte budget from the next store on (undefined restores the default). */
export function setTierCacheByteBudgetForTests(bytes?: number): void {
  byteBudget = bytes ?? TIER_CACHE_BYTES
}

/** Test seam: bytes of the published pictures and of the kept encodes. */
export function getTierCacheBytesForTests(): { urls: number; kept: number } {
  return { urls: lru.bytes, kept: lastTier.bytes }
}

export function requestTier(
  assetId: string,
  tier: number,
  cacheKey?: string,
): void {
  // A reader of a book opened just now: the left book's jobs stop before this one starts.
  noteAssetScope()
  const key = tierCacheKey(assetId, tier)
  const heard = listenerKey(assetId, tier)
  // A finished job waits in `pending` for its frame; a second one would
  // replace (and revoke) the URL the first publishes.
  if (
    lru.has(key) ||
    inflight.has(key) ||
    pending.some((item) => item.key === key)
  ) {
    return
  }
  const controller = new AbortController()
  inflight.set(key, { controller })

  void (async () => {
    try {
      if (cacheKey !== undefined && cacheKey.length > 0) {
        const cache = await getDerivedCache()
        if (inflight.get(key)?.controller !== controller) {
          return
        }
        const got = await cache.get(cacheKey, tierPresetId(tier))
        if (inflight.get(key)?.controller !== controller) {
          return
        }
        if (got.ok) {
          const bytes = got.value.bytes.slice(0)
          keepLastTier(key, { buffer: bytes, mimeType: got.value.mimeType })
          pending.push({
            key,
            listenerKey: heard,
            buffer: bytes,
            mimeType: got.value.mimeType,
          })
          scheduleFlush()
          return
        }
      }

      const file = getAssetSource(assetId)
      if (file === undefined) {
        if (cacheKey !== undefined && cacheKey.length > 0) {
          const cache = await getDerivedCache()
          if (inflight.get(key)?.controller !== controller) {
            return
          }
          const thumb = await cache.get(cacheKey, THUMB_PRESET_ID)
          if (inflight.get(key)?.controller !== controller || !thumb.ok) {
            return
          }
          const bytes = thumb.value.bytes.slice(0)
          keepLastTier(key, { buffer: bytes, mimeType: thumb.value.mimeType })
          pending.push({
            key,
            listenerKey: heard,
            buffer: bytes,
            mimeType: thumb.value.mimeType,
          })
          scheduleFlush()
        }
        return
      }
      const cover = assetSourceCovers(assetId)
      try {
        const dualTiers = tier === WORKING_PREVIEW_EDGE
        const result = await processAsset({
          assetId,
          file,
          priority: tierJobPriority(tier),
          maxEdge: tier,
          signal: controller.signal,
          cover,
          dualTiers,
          // the tier's readers own its retry (they ask again while they hold it): a job aborted as its photo left
          // view is not parked in the pool and run again when the photo comes back (book-pictures-stay), an encode
          // whose result no one would get, for a cell its thumb may cover by then
          noPoolRetry: true,
        })
        if (inflight.get(key)?.controller !== controller) {
          return
        }
        const selected = selectTierEncodeBuffers(dualTiers, result)
        const retained = selected.buffer.slice(0)
        keepLastTier(key, {
          buffer: retained,
          mimeType: selected.mimeType,
        })
        await storeDualThumb(
          assetId,
          dualThumbCacheKey(dualTiers, result, cacheKey),
          result,
        )
        if (cacheKey !== undefined && cacheKey.length > 0) {
          const cache = await getDerivedCache()
          await cache.put(cacheKey, tierPresetId(tier), {
            bytes: retained.slice(0),
            mimeType: selected.mimeType,
          })
        }
        if (inflight.get(key)?.controller !== controller) {
          return
        }
        pending.push({
          key,
          listenerKey: heard,
          buffer: retained,
          mimeType: selected.mimeType,
        })
        scheduleFlush()
      } catch {
        // Aborted and failed tier jobs stay uncached; the caller can request again.
      }
    } finally {
      if (inflight.get(key)?.controller === controller) {
        inflight.delete(key)
      }
    }
  })()
}

/** The thumb a dual-tier encode made, stored under `thumbKey` (none when undefined); its listener hears it first. */
async function storeDualThumb(
  assetId: string,
  thumbKey: string | undefined,
  result: { previewBuffer: ArrayBuffer; previewMimeType: string },
): Promise<void> {
  if (thumbKey === undefined) return
  thumbStoredListener?.(assetId, thumbKey)
  const cache = await getDerivedCache()
  await cache.put(thumbKey, THUMB_PRESET_ID, {
    bytes: result.previewBuffer.slice(0),
    mimeType: result.previewMimeType,
  })
}

/** Steps above the working preview rank below visible 1280 jobs. */
export function tierJobPriority(tier: number): DecodeJobPriority {
  return tier > WORKING_PREVIEW_EDGE ? 'prefetch' : 'zoom'
}

export function cancelTier(assetId: string, tier: number): void {
  const key = tierCacheKey(assetId, tier)
  const job = inflight.get(key)
  if (job === undefined) {
    return
  }
  inflight.delete(key)
  job.controller.abort()
}

/**
 * Seed working-preview bytes from a dual-tier encode (one original decode).
 * Returns a DerivedCache put promise when `cacheKey` is set (caller may track).
 */
export function selectTierEncodeBuffers(
  dualTiers: boolean,
  result: {
    previewBuffer: ArrayBuffer
    previewMimeType: string
    workingBuffer?: ArrayBuffer
    workingMimeType?: string
  },
): { buffer: ArrayBuffer; mimeType: string } {
  if (!dualTiers) {
    return {
      buffer: result.previewBuffer,
      mimeType: result.previewMimeType,
    }
  }
  return {
    buffer: result.workingBuffer ?? result.previewBuffer,
    mimeType: result.workingMimeType ?? result.previewMimeType,
  }
}

export function shouldSeedThumbFromDual(
  dualTiers: boolean,
  result: { previewBuffer: ArrayBuffer },
  cacheKey: string | undefined,
): boolean {
  return dualThumbCacheKey(dualTiers, result, cacheKey) !== undefined
}

/** Cache key for the dual-tier thumb put, or undefined when seeding is skipped. */
export function dualThumbCacheKey(
  dualTiers: boolean,
  result: { previewBuffer: ArrayBuffer },
  cacheKey: string | undefined,
): string | undefined {
  if (!dualTiers) {
    return undefined
  }
  if (result.previewBuffer.byteLength <= 0) {
    return undefined
  }
  if (cacheKey === undefined || cacheKey.length === 0) {
    return undefined
  }
  return cacheKey
}

export function seedWorkingPreview(
  assetId: string,
  buffer: ArrayBuffer,
  mimeType: string,
  cacheKey?: string,
): Promise<void> {
  const key = tierCacheKey(assetId, WORKING_PREVIEW_EDGE)
  const retained = buffer.slice(0)
  keepLastTier(key, { buffer: retained, mimeType })
  if (cacheKey === undefined || cacheKey.length === 0) {
    return Promise.resolve()
  }
  return getDerivedCache().then(async (cache) => {
    await cache.put(cacheKey, tierPresetId(WORKING_PREVIEW_EDGE), {
      bytes: retained,
      mimeType,
    })
  })
}

/** Put last hot tier buffers for an asset into DerivedCache once identity key is known. */
export async function putCachedTierForHash(
  assetId: string,
  cacheKey: string,
): Promise<void> {
  if (cacheKey.length === 0) {
    return
  }
  // Only the open book's tiers: a left book's bytes under an equal id never go under this book's key.
  const prefix = `${scopedAssetKey(assetId)}:`
  const cache = await getDerivedCache()
  const puts: Promise<unknown>[] = []
  for (const [key, entry] of lastTier.entries()) {
    if (!key.startsWith(prefix)) {
      continue
    }
    const tierPart = key.slice(prefix.length)
    const tier = Number(tierPart)
    if (!Number.isFinite(tier)) {
      continue
    }
    puts.push(
      cache.put(cacheKey, tierPresetId(tier), {
        bytes: entry.buffer.slice(0),
        mimeType: entry.mimeType,
      }),
    )
  }
  await Promise.all(puts)
}

export function resetTierCache(): void {
  pending.length = 0
  flushScheduled = false
  lastTier.clear()
  for (const job of inflight.values()) {
    job.controller.abort()
  }
  inflight.clear()
  lru.clear()
  for (const set of listeners.values()) {
    for (const listener of set) {
      listener()
    }
  }
}

function scheduleFlush(): void {
  if (flushScheduled) {
    return
  }
  flushScheduled = true
  requestAnimationFrame(flushPending)
}

function flushPending(): void {
  flushScheduled = false
  const batch = pending.splice(0, 1)
  for (const item of batch) {
    const blob = new Blob([item.buffer], { type: item.mimeType })
    const url = URL.createObjectURL(blob)
    lru.set(item.key, url, item.buffer.byteLength)
    const set = listeners.get(item.listenerKey)
    if (set) {
      for (const listener of set) {
        listener()
      }
    }
  }
  if (pending.length > 0) {
    flushScheduled = true
    requestAnimationFrame(flushPending)
  }
}
