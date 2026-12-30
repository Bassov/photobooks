import { type Book, placementCountByAsset } from '../core'
import { getDerivedCache } from '../assets/derivedCache/instance'
import { THUMB_PRESET_ID } from '../assets/derivedCache/presets'
import {
  isObjectUrlReferenced,
  revokeObjectUrlWhenUnused,
} from '../lib/objectUrlRevoke'
import {
  assetScope,
  bindAssetScope,
  getAssetSource,
  noteAssetScope,
  scopedAssetKey,
  subscribeAssetScope,
  subscribeAssetSourceRetains,
} from '../photo/assetSources'
import { noteDecodeScrollActivity } from '../photo/decodeScrollQuiet'
import type {
  DerivedCacheEntry,
  DerivedCacheResult,
} from '../assets/derivedCache/types'
import {
  getAssetCacheKey,
  getBookStoreSnapshot,
  getGalleryIdsSnapshot,
  subscribeAssetRemovals,
  subscribeBookStore,
} from './bookStore'
import {
  filmstripScrollQuietRemainingMs,
  isFilmstripScrollQuiet,
  noteFilmstripScrollActivity,
} from './filmstripScrollQuiet'
import { trackHashJob } from './pendingHashes'
import { restoreAspectFromPreview } from './previewAspect'
import { yieldForPaint } from './relink/yieldForPaint'
import { decodeThumbOnCacheMiss } from './thumbMissDecode'
import { setThumbStoredListener } from '../photo/tierCache'

/**
 * Hot thumb bytes kept this session; LRU past the budget (mounted stay). The open book's own photos (pages, cover,
 * endpapers) go last: the tray's thousands never push them out. Their bound is this budget too: a book of 120 pages
 * with 6 photos each is 720 thumbs of at most ~60 KB (320 px), ≤ 43 MB, a third of it.
 */
const DEFAULT_BYTE_BUDGET = 128 * 1024 * 1024
/** Per-frame publish budget so bulk import + scroll stays within LoAF. */
const FLUSH_MAX_NOTIFIES = 8
const FLUSH_MAX_MS = 3
/** Matches bookStore gallery flush: progress if rAF freezes (background tab). */
const FLUSH_RAF_WATCHDOG_MS = 32
/** Parallel DerivedCache reads on mount. */
const HYDRATE_CONCURRENCY = 4
/** DerivedCache reads the restore bulk pass keeps in flight. */
const BULK_HYDRATE_CONCURRENCY = 24

/** A made URL nobody watches is released after this long (a tile mounts and subscribes well within it). */
const URL_RELEASE_MS = 1000

/** One hot thumb: the bytes, and the object URL while something reads it. */
interface ThumbEntry {
  blob: Blob
  /** `''` until the first `getThumbUrl`; back to `''` when the release sweep frees it. */
  url: string
  byteLength: number
  assetId: string
  /** The book (asset scope) the bytes belong to. */
  scope: string
}

/**
 * Keyed by `scopedAssetKey` (open book + photo id): two books can hold equal photo ids, and a book opened again
 * finds its own thumbs still hot. Map order is LRU order: oldest first (set / mount re-inserts).
 */
const entries = new Map<string, ThumbEntry>()
let totalBytes = 0
let byteBudget = DEFAULT_BYTE_BUDGET
/** Entries that hold a made URL (scoped keys). */
const liveUrls = new Map<string, ThumbEntry>()
/** Entries holding a URL that may be unwatched now: the next sweep frees each that nothing holds. */
const releaseCandidates = new Map<string, ThumbEntry>()
let releaseTimer: ReturnType<typeof setTimeout> | undefined

/** The photos the open book places, read once per book snapshot. */
let bookPhotos: { book: Book; ids: ReadonlySet<string> } | undefined

function bookPhotoIds(): ReadonlySet<string> {
  const { book } = getBookStoreSnapshot()
  if (bookPhotos?.book !== book) {
    bookPhotos = { book, ids: new Set(placementCountByAsset(book).keys()) }
  }
  return bookPhotos.ids
}

/**
 * A thumb of the open book's pages, cover or endpapers: its bytes go last past the budget and its URL stays made
 * while the book is open, so a cell drawn again shows the picture the browser already decoded, in its first frame.
 */
function heldByBook(entry: ThumbEntry, scope: string): boolean {
  return entry.scope === scope && bookPhotoIds().has(entry.assetId)
}

const assetListeners = new Map<string, Set<() => void>>()
const publishListeners = new Set<() => void>()
let publishGeneration = 0

/** Mounted ids whose URL changed and still need a React notify. */
const pendingNotify = new Set<string>()
let flushScheduled = false
let flushWatchdogTimer: ReturnType<typeof setTimeout> | undefined
/** Bumped per `scheduleFlush` pair; only the latest pair's callbacks flush. */
let flushGeneration = 0
/** Separate from rAF flush scheduling so scroll-quiet waits do not race it. */
let quietFlushTimer: ReturnType<typeof setTimeout> | undefined

let viewportProvider: (() => readonly string[]) | null = null

interface HydrateRequest {
  assetId: string
  cacheKey: string
  controller: AbortController
  /** A tile was mounted when it asked; unmount before the read drops it. */
  mounted: boolean
  /** A miss is made from the file (a tile asks); a warm ahead only reads what is stored (`warmThumb`). */
  makeOnMiss: boolean
}

/** Waiting DerivedCache reads (insertion order); started ones leave. */
const hydrateQueue = new Map<string, HydrateRequest>()
const hydrateRunning = new Set<HydrateRequest>()
/** Started reads (incl. miss decode) per asset; reset aborts them. */
const hydrateInflight = new Map<string, AbortController>()

/** Per asset, the cache key a read found nothing stored for: no thumb to wait on until one is made. */
const missedReads = new Map<string, string>()

/** Identity digests already written to DerivedCache this session (skip re-puts). */
const putCacheKeys = new Set<string>()

export interface ThumbBulkHydrateStats {
  state: 'idle' | 'running' | 'done'
  hydrated: number
  missed: number
  /** Wall time of the finished pass. */
  ms: number
}

function idleBulkStats(): ThumbBulkHydrateStats {
  return { state: 'idle', hydrated: 0, missed: 0, ms: 0 }
}

/** A new pass or reset bumps it; a stale pass stops at its next await. */
let bulkGeneration = 0
let bulkStats = idleBulkStats()
/** Ids the current bulk pass is reading; removal deletes so the read drops. */
let bulkInflight = new Set<string>()
/** Test seam: while set, a new bulk pass waits here before it starts. */
let bulkHold: Promise<void> | undefined
let releaseBulkHold = (): void => undefined

/** Ids whose cache miss found no session File (the folder not yet readable): asked again once it is. */
const waitingForFile = new Map<string, string>()
let unwatchRetains: (() => void) | undefined

function askAgainOnRetain(assetIds: ReadonlySet<string>): void {
  for (const assetId of assetIds) {
    const cacheKey = waitingForFile.get(assetId)
    if (cacheKey !== undefined) {
      waitingForFile.delete(assetId)
      ensureThumb(assetId, cacheKey)
    }
  }
}

function waitForFile(assetId: string, cacheKey: string): void {
  waitingForFile.set(assetId, cacheKey)
  unwatchRetains ??= subscribeAssetSourceRetains(askAgainOnRetain)
}

subscribeAssetRemovals((assetIds) => {
  for (const assetId of assetIds) {
    waitingForFile.delete(assetId)
    // A read in flight for a removed asset must not store it again.
    bulkInflight.delete(assetId)
    hydrateQueue.delete(assetId)
    hydrateInflight.get(assetId)?.abort()
    hydrateInflight.delete(assetId)
    const key = scopedAssetKey(assetId)
    const entry = entries.get(key)
    if (entry !== undefined) {
      removeEntry(key, entry)
      enqueueNotify(assetId)
    }
  }
})

/**
 * The asset scope is the open book's id; the book store tells every change (the store publishes the new book
 * before any reader of it can mount or start a bulk pass).
 */
bindAssetScope(() => getBookStoreSnapshot().book.id)
subscribeBookStore(noteAssetScope)
/** The book changed: once a photo left it, every made URL goes on the next sweep's list, which lets go of each that
 *  nothing holds now. A drag or an edit that keeps every photo lists nothing (another book opened: the scope's
 *  listener lists them). */
let heldBefore: ReadonlySet<string> = new Set()
subscribeBookStore(() => {
  const before = heldBefore
  const now = bookPhotoIds()
  heldBefore = now
  if ([...before].every((id) => now.has(id))) return
  for (const [key, entry] of liveUrls) {
    releaseCandidates.set(key, entry)
  }
  scheduleUrlRelease()
})

/**
 * Another book opened: the left book's reads stop (they would store its bytes for the new one, or take its read
 * slots), its hot thumbs stay under its own key for a return, and every mounted tile reads again after the current
 * task (never inside a render).
 */
subscribeAssetScope(() => {
  stopBookWork()
  // The left book's URLs are watched by none of its tiles now.
  for (const key of liveUrls.keys()) {
    listForRelease(key)
  }
  queueMicrotask(notifyAllTiles)
})

/**
 * Stop the reads, the bulk pass and the queued notifies of the book left (or of every book, on reset). The test
 * hold (`holdThumbBulkHydrateForTests`) stays: a held pass of the left book returns stale once released, and the
 * new book's pass waits on the same hold. Only the reset lets it go.
 */
function stopBookWork(): void {
  bulkGeneration += 1
  bulkStats = idleBulkStats()
  bulkInflight = new Set()
  pendingNotify.clear()
  for (const controller of hydrateInflight.values()) {
    controller.abort()
  }
  hydrateQueue.clear()
  hydrateRunning.clear()
  hydrateInflight.clear()
  waitingForFile.clear()
}

function notifyAllTiles(): void {
  publishGeneration += 1
  for (const set of assetListeners.values()) {
    for (const listener of set) {
      listener()
    }
  }
  for (const listener of publishListeners) {
    listener()
  }
}

function viewportIds(): ReadonlySet<string> {
  return new Set(viewportProvider?.() ?? [])
}

function notifyAsset(assetId: string): void {
  publishGeneration += 1
  const set = assetListeners.get(assetId)
  if (set) {
    for (const listener of set) {
      listener()
    }
  }
  for (const listener of publishListeners) {
    listener()
  }
}

function removeEntry(key: string, entry: ThumbEntry): void {
  entries.delete(key)
  totalBytes -= entry.byteLength
  releaseUrl(key, entry)
}

/** Free the entry's URL, if it has one; the bytes stay. */
function releaseUrl(key: string, entry: ThumbEntry): void {
  liveUrls.delete(key)
  releaseCandidates.delete(key)
  if (entry.url === '') {
    return
  }
  // A mounted img may still show it until its notify lands.
  revokeObjectUrlWhenUnused(entry.url)
  entry.url = ''
}

function scheduleUrlRelease(): void {
  if (releaseTimer !== undefined || releaseCandidates.size === 0) {
    return
  }
  releaseTimer = setTimeout(sweepUrls, URL_RELEASE_MS)
}

/**
 * Free each candidate URL that no tile watches (or of a book not open) and no element shows; a shown one (a
 * reader without a subscription: the making, a carry ghost) waits for the next sweep. Runs from a timer, never
 * inside a render, so a snapshot read twice in one render reads the same URL.
 */
function sweepUrls(): void {
  releaseTimer = undefined
  const scope = assetScope()
  for (const [key, entry] of releaseCandidates) {
    if (
      (entry.scope === scope && assetListeners.has(entry.assetId)) ||
      heldByBook(entry, scope)
    ) {
      // watched again (its last unsubscribe lists it anew), or the open book's (a book change lists it anew)
      releaseCandidates.delete(key)
    } else if (!isObjectUrlReferenced(entry.url)) {
      releaseUrl(key, entry)
    }
  }
  scheduleUrlRelease()
}

/**
 * Oldest first, past the budget: first the thumbs the open book does not place, then (only if its own photos alone
 * pass the budget) the book's. Mounted tiles keep theirs; they are re-touched on the next mount. A left book has
 * none mounted and holds none.
 */
function evictOverBudget(): void {
  const scope = assetScope()
  const mounted = (entry: ThumbEntry): boolean =>
    entry.scope === scope && assetListeners.has(entry.assetId)
  for (const spareBook of [true, false]) {
    for (const [key, entry] of entries) {
      if (totalBytes <= byteBudget) {
        return
      }
      if (!mounted(entry) && !(spareBook && heldByBook(entry, scope))) {
        removeEntry(key, entry)
      }
    }
  }
}

/** Keep the bytes; the object URL waits for its first read. Replace releases the old one. */
function storeThumb(assetId: string, blob: Blob): void {
  const key = scopedAssetKey(assetId)
  const prior = entries.get(key)
  if (prior !== undefined) {
    removeEntry(key, prior)
  }
  missedReads.delete(assetId)
  entries.set(key, {
    blob,
    url: '',
    byteLength: blob.size,
    assetId,
    scope: assetScope(),
  })
  totalBytes += blob.size
  evictOverBudget()
  enqueueNotify(assetId)
}

function enqueueNotify(assetId: string): void {
  // Unmounted ids read the URL on mount; only mounted tiles need a notify.
  if (!assetListeners.has(assetId)) {
    return
  }
  pendingNotify.add(assetId)
  scheduleFlush()
}

function scheduleFlushAfterQuiet(delayMs: number): void {
  clearTimeout(quietFlushTimer)
  quietFlushTimer = setTimeout(
    () => {
      quietFlushTimer = undefined
      flushPending()
    },
    Math.max(0, delayMs),
  )
}

/**
 * Notify mounted tiles, scrollport first, within FLUSH_MAX_NOTIFIES /
 * FLUSH_MAX_MS. While the scroll-quiet window is open only scrollport ids
 * publish; the rest wait for quiet.
 */
function flushPending(): void {
  const started = performance.now()
  const quiet = isFilmstripScrollQuiet()
  const viewport = viewportIds()
  let published = 0
  // At least one notify per frame so a slow frame still makes progress.
  const withinBudget = (): boolean =>
    published === 0 ||
    (published < FLUSH_MAX_NOTIFIES &&
      performance.now() - started < FLUSH_MAX_MS)
  const publish = (assetId: string): void => {
    pendingNotify.delete(assetId)
    notifyAsset(assetId)
    published += 1
  }
  for (const assetId of pendingNotify) {
    if (!assetListeners.has(assetId)) {
      // Unmounted since the bytes arrived: bytes stay cached.
      pendingNotify.delete(assetId)
    } else if (viewport.has(assetId) && withinBudget()) {
      publish(assetId)
    }
  }
  if (!quiet) {
    for (const assetId of pendingNotify) {
      if (!withinBudget()) {
        break
      }
      publish(assetId)
    }
  }
  if (pendingNotify.size === 0) {
    return
  }
  const viewportLeft = [...pendingNotify].some((id) => viewport.has(id))
  if (quiet && !viewportLeft) {
    scheduleFlushAfterQuiet(filmstripScrollQuietRemainingMs())
    return
  }
  scheduleFlush()
}

function scheduleFlush(): void {
  if (flushScheduled) {
    return
  }
  flushScheduled = true
  flushGeneration += 1
  const generation = flushGeneration
  const run = (): void => {
    // The rAF left behind by a watchdog flush must not run the next pair's
    // batch in the same frame as that pair's own rAF.
    if (!flushScheduled || generation !== flushGeneration) {
      return
    }
    flushScheduled = false
    clearTimeout(flushWatchdogTimer)
    flushWatchdogTimer = undefined
    flushPending()
  }
  // Prefer rAF for LoAF pacing; watchdog still fires if rAF is frozen after
  // the page was backgrounded (parallel Playwright). Immediate publish was
  // used previously because rAF-only queues stalled without a watchdog.
  requestAnimationFrame(run)
  flushWatchdogTimer = setTimeout(run, FLUSH_RAF_WATCHDOG_MS)
}

/**
 * Call from filmstrip scroll so off-screen thumb publishes wait for a quiet
 * frame — avoids stacking React notifies on scroll-during-import LoAF windows.
 * In-flight flushes re-check quiet in `flushPending`; no reschedule needed.
 */
export function noteFilmstripScroll(): void {
  noteFilmstripScrollActivity()
  // Pause background decode drains for the same quiet window (scroll LoAF).
  noteDecodeScrollActivity()
}

/**
 * Filmstrip registers the asset ids inside its scrollport (read lazily at
 * flush / hydrate pick time). Returns the unregister function.
 */
export function setThumbViewportProvider(
  provider: () => readonly string[],
): () => void {
  viewportProvider = provider
  return () => {
    if (viewportProvider === provider) {
      viewportProvider = null
    }
  }
}

export function subscribeThumb(
  assetId: string,
  listener: () => void,
): () => void {
  const set = assetListeners.get(assetId) ?? new Set()
  set.add(listener)
  assetListeners.set(assetId, set)
  return () => {
    set.delete(listener)
    if (set.size === 0) {
      assetListeners.delete(assetId)
      // Released later, not now: a re-subscribe in the same commit keeps it.
      listForRelease(scopedAssetKey(assetId))
    }
  }
}

/** An entry whose URL may be unwatched now goes on the next sweep's list; one with no URL has nothing to free. */
function listForRelease(key: string): void {
  const entry = liveUrls.get(key)
  if (entry !== undefined) {
    releaseCandidates.set(key, entry)
    scheduleUrlRelease()
  }
}

/** Subscribe to any thumb publish/reset (stable useSyncExternalStore subscribe). */
export function subscribeThumbPublishes(listener: () => void): () => void {
  publishListeners.add(listener)
  return () => {
    publishListeners.delete(listener)
  }
}

export function getThumbPublishGeneration(): number {
  return publishGeneration
}

/**
 * O(1) snapshot read: the URL is made on the first read of the entry and stays the same until the release sweep
 * frees it (no tile watches it and no element shows it) or the entry goes.
 */
export function getThumbUrl(assetId: string): string | undefined {
  const key = scopedAssetKey(assetId)
  const entry = entries.get(key)
  if (entry === undefined) {
    return undefined
  }
  if (entry.url === '') {
    entry.url = URL.createObjectURL(entry.blob)
    liveUrls.set(key, entry)
    // read before its tile subscribes, or by a reader that never does: the sweep frees it if nothing holds it then
    listForRelease(key)
  }
  return entry.url
}

/** True when this session holds the open book's thumb bytes for the asset. */
export function hasThumbData(assetId: string): boolean {
  return entries.has(scopedAssetKey(assetId))
}

export function setThumbUrl(
  assetId: string,
  buffer: ArrayBuffer,
  mimeType: string,
  cacheKey?: string,
): void {
  // Blob copies the bytes, so callers can reuse/detach the source buffer.
  const blob = new Blob([buffer], { type: mimeType })
  storeThumb(assetId, blob)
  if (cacheKey !== undefined && cacheKey.length > 0) {
    // Encode-after-identity path: put must be awaited by Save
    // (awaitPendingHashes), otherwise reload hydrates gray placeholders.
    void trackHashJob(putThumbForKey(cacheKey, blob))
  }
}

async function putThumbForKey(cacheKey: string, blob: Blob): Promise<void> {
  if (putCacheKeys.has(cacheKey)) {
    return
  }
  putCacheKeys.add(cacheKey)
  const [cache, bytes] = await Promise.all([
    getDerivedCache(),
    blob.arrayBuffer(),
  ])
  await cache.put(cacheKey, THUMB_PRESET_ID, {
    bytes,
    mimeType: blob.type,
  })
}

/** Put the hot thumb into DerivedCache once the identity cache key is known. */
export async function putCachedThumbForHash(
  assetId: string,
  cacheKey: string,
): Promise<void> {
  if (cacheKey.length === 0) {
    return
  }
  // Only the open book's thumb: a left book's bytes under an equal id never go under this book's key.
  const entry = entries.get(scopedAssetKey(assetId))
  if (entry === undefined) {
    return
  }
  await putThumbForKey(cacheKey, entry.blob)
}

/** Next queued read: scrollport first, else oldest; drops unmounted tiles. */
function nextHydrateRequest(): HydrateRequest | undefined {
  const viewport = viewportIds()
  let oldest: HydrateRequest | undefined
  for (const request of hydrateQueue.values()) {
    if (request.mounted && !assetListeners.has(request.assetId)) {
      hydrateQueue.delete(request.assetId)
      continue
    }
    if (viewport.has(request.assetId)) {
      oldest = request
      break
    }
    oldest ??= request
  }
  if (oldest !== undefined) {
    hydrateQueue.delete(oldest.assetId)
  }
  return oldest
}

function pumpHydrate(): void {
  while (hydrateRunning.size < HYDRATE_CONCURRENCY) {
    const request = nextHydrateRequest()
    if (request === undefined) {
      return
    }
    hydrateRunning.add(request)
    hydrateInflight.set(request.assetId, request.controller)
    void runHydrate(request)
  }
}

function releaseHydrateSlot(request: HydrateRequest): void {
  if (hydrateRunning.delete(request)) {
    pumpHydrate()
  }
}

/** DerivedCache read; true on a miss that still needs a decode. */
async function readCachedThumb(request: HydrateRequest): Promise<boolean> {
  const { assetId, cacheKey, controller } = request
  // Reset clears `hydrateInflight`, so a stale read no longer owns the id.
  const stale = (): boolean => hydrateInflight.get(assetId) !== controller
  const cache = await getDerivedCache()
  if (stale()) {
    return false
  }
  const got = await cache.get(cacheKey, THUMB_PRESET_ID)
  if (stale()) {
    return false
  }
  if (!got.ok) {
    // a thumb made while the read ran (in memory, its put started) is not a miss
    if (!entries.has(scopedAssetKey(assetId)) && !putCacheKeys.has(cacheKey)) {
      missedReads.set(assetId, cacheKey)
    }
    return true
  }
  if (!entries.has(scopedAssetKey(assetId))) {
    storeCachedThumb(assetId, got.value)
  }
  return false
}

/**
 * A thumb of `assetId` is being stored under `cacheKey` by another writer (the dual-tier encode of `tierCache`): it
 * counts as put this session, and a read that found none under the key no longer marks the photo as one with no
 * thumb, so its cells stop holding the sharp picture their thumb covers (book-pictures-stay).
 */
export function noteThumbStored(assetId: string, cacheKey: string): void {
  if (cacheKey.length === 0) return
  putCacheKeys.add(cacheKey)
  if (missedReads.get(assetId) === cacheKey) {
    missedReads.delete(assetId)
    enqueueNotify(assetId)
  }
}
setThumbStoredListener(noteThumbStored)

/**
 * True when no thumb of `assetId` is known: none in memory, and none stored (no cache key yet, or a read of this
 * key found none and this session put none under it). A thumb only in DerivedCache, or one whose read still runs, is
 * known (book-pictures-stay). A later read that finds one stored ends the miss.
 */
export function isThumbAbsent(assetId: string, cacheKey?: string): boolean {
  if (entries.has(scopedAssetKey(assetId))) return false
  if (cacheKey === undefined || cacheKey.length === 0) return true
  return missedReads.get(assetId) === cacheKey && !putCacheKeys.has(cacheKey)
}

/** Hot-store DerivedCache bytes; aspect from them when dims are unknown. */
function storeCachedThumb(assetId: string, entry: DerivedCacheEntry): void {
  const { bytes, mimeType } = entry
  restoreAspectFromPreview(assetId, bytes, mimeType)
  storeThumb(assetId, new Blob([bytes], { type: mimeType }))
}

async function runHydrate(request: HydrateRequest): Promise<void> {
  const { assetId, cacheKey, controller } = request
  try {
    const missed = await readCachedThumb(request)
    // The miss decode has its own queue; free the read slot first.
    releaseHydrateSlot(request)
    // a watcher of the asset learns it has no stored thumb (`isThumbAbsent`)
    if (missed) enqueueNotify(assetId)
    if (missed && request.makeOnMiss) {
      // Reset aborts `controller`, so a non-null result is still current.
      const decoded = await decodeThumbOnCacheMiss(assetId, controller.signal)
      if (decoded !== null) {
        setThumbUrl(assetId, decoded.buffer, decoded.mimeType, cacheKey)
      } else if (
        hydrateInflight.get(assetId) === controller &&
        getAssetSource(assetId) === undefined
      ) {
        // no File to read yet (restore, `Allow access`): its retain asks again
        waitForFile(assetId, cacheKey)
      }
    }
  } finally {
    releaseHydrateSlot(request)
    if (hydrateInflight.get(assetId) === controller) {
      hydrateInflight.delete(assetId)
    }
  }
}

/** Tile mount: touch a hot entry, else queue a DerivedCache read (a miss is made from the file). */
export function ensureThumb(assetId: string, cacheKey?: string): void {
  queueThumb(assetId, cacheKey, true)
}

/**
 * A warm ahead (the whole book's cells, book-pictures-stay): touch a hot entry, else queue a DerivedCache read; a
 * miss is left to the tile that asks. Made here, its decode would write the file's real size over the recorded one
 * and take the main thread for every photo of the book on a book edit (print-shop-switch gate).
 */
export function warmThumb(assetId: string, cacheKey?: string): void {
  queueThumb(assetId, cacheKey, false)
}

/** A queued or started read of `assetId`, if any. */
function pendingRead(assetId: string): HydrateRequest | undefined {
  const queued = hydrateQueue.get(assetId)
  if (queued !== undefined) return queued
  for (const request of hydrateRunning) {
    if (request.assetId === assetId) return request
  }
  return undefined
}

function queueThumb(
  assetId: string,
  cacheKey: string | undefined,
  makeOnMiss: boolean,
): void {
  const key = scopedAssetKey(assetId)
  const entry = entries.get(key)
  if (entry !== undefined) {
    entries.delete(key)
    entries.set(key, entry)
    return
  }
  if (hydrateInflight.has(assetId) || hydrateQueue.has(assetId)) {
    // a tile asks while a warm read waits or runs: its miss is made after all
    const pending = makeOnMiss ? pendingRead(assetId) : undefined
    if (pending !== undefined) pending.makeOnMiss = true
    return
  }
  if (cacheKey === undefined || cacheKey.length === 0) {
    return
  }
  hydrateQueue.set(assetId, {
    assetId,
    cacheKey,
    controller: new AbortController(),
    mounted: assetListeners.has(assetId),
    makeOnMiss,
  })
  pumpHydrate()
}

/**
 * Gallery index range of the filmstrip scrollport. None in view: -1 / -1,
 * so the outward walk starts at the gallery head.
 */
function filmstripWindow(gallery: readonly string[]): {
  lo: number
  hi: number
} {
  const viewport = viewportIds()
  const inView = (assetId: string): boolean => viewport.has(assetId)
  return { lo: gallery.findIndex(inView), hi: gallery.findLastIndex(inView) }
}

/**
 * Where the bulk walk stands: ids it passed, and the window start and scroll
 * direction at its last pick.
 */
interface BulkWalk {
  visited: Set<string>
  lo: number
  direction: -1 | 0 | 1
}

/**
 * Next `limit` bulk reads: the window first, then, while the strip scrolls,
 * everything ahead of it (the trail end was just on screen), then
 * alternating right / left outward. Every id it passes is `visited`; hot,
 * mount-read and keyless ids are skipped.
 */
function nextBulkBatch(
  walk: BulkWalk,
  limit: number,
): { assetId: string; cacheKey: string }[] {
  const batch: { assetId: string; cacheKey: string }[] = []
  const room = (): boolean => batch.length < limit
  const gallery = getGalleryIdsSnapshot()
  const { lo, hi } = filmstripWindow(gallery)
  if (!isFilmstripScrollQuiet()) {
    walk.direction = 0
  } else if (lo !== walk.lo) {
    walk.direction = lo > walk.lo ? 1 : -1
  }
  walk.lo = lo
  const { visited, direction } = walk
  const take = (index: number): void => {
    const assetId = gallery[index]
    if (assetId === undefined || visited.has(assetId)) {
      return
    }
    visited.add(assetId)
    const cacheKey = getAssetCacheKey(assetId)
    // A started mount read always stores; a queued one drops on unmount.
    if (
      cacheKey !== undefined &&
      !entries.has(scopedAssetKey(assetId)) &&
      !hydrateInflight.has(assetId)
    ) {
      batch.push({ assetId, cacheKey })
    }
  }
  for (let index = lo; index <= hi && room(); index += 1) {
    take(index)
  }
  // The window is visited by now, so walking from `lo` passes it.
  if (direction !== 0) {
    for (let step = 1; step <= gallery.length && room(); step += 1) {
      take(lo + direction * step)
    }
  }
  for (let step = 1; step <= gallery.length && room(); step += 1) {
    take(hi + step)
    if (room()) {
      take(lo - step)
    }
  }
  return batch
}

interface BulkRead {
  assetId: string
  got: DerivedCacheResult<DerivedCacheEntry>
}

/**
 * Store one finished bulk read into the hot cache. False at the byte budget:
 * the pass stops there and never evicts.
 */
function storeBulkRead(inflight: Set<string>, read: BulkRead): boolean {
  const { assetId, got } = read
  // Removed mid-read: drop the bytes.
  if (!inflight.delete(assetId)) {
    return true
  }
  if (!got.ok) {
    bulkStats.missed += 1
  } else if (!entries.has(scopedAssetKey(assetId))) {
    if (totalBytes + got.value.bytes.byteLength > byteBudget) {
      return false
    }
    storeCachedThumb(assetId, got.value)
    bulkStats.hydrated += 1
  }
  return true
}

/** Next store slice: the next frame while the strip scrolls, else the next task. */
function nextSlice(): Promise<void> {
  if (!isFilmstripScrollQuiet()) {
    return yieldForPaint()
  }
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })
}

/**
 * Restore: read every gallery thumb from DerivedCache into the hot cache in
 * the background, nearest the filmstrip window first, so tiles mounted later
 * need no placeholder. Stops at the byte budget (never evicts); misses stay
 * with the mount path. Stores run in FLUSH_MAX_MS slices, only at the start
 * of a frame while the strip scrolls. A new pass or reset cancels this one.
 */
export async function hydrateGalleryThumbs(): Promise<void> {
  bulkGeneration += 1
  const generation = bulkGeneration
  const current = (): boolean => generation === bulkGeneration
  if (bulkHold !== undefined) {
    await bulkHold
    if (!current()) {
      return
    }
  }
  const inflight = new Set<string>()
  bulkInflight = inflight
  bulkStats = { ...idleBulkStats(), state: 'running' }
  const started = performance.now()
  const ready: BulkRead[] = []
  let reading = 0
  // Set by a failed read (in `fill`) or the end of the pass.
  let stopped = false as boolean
  // Resolves the loop's wait for a finished read.
  let wake = (): void => undefined
  try {
    const cache = await getDerivedCache()
    const walk: BulkWalk = {
      visited: new Set(),
      lo: filmstripWindow(getGalleryIdsSnapshot()).lo,
      direction: 0,
    }
    // No batch barrier: each finished read starts the next one, so reads
    // stay in flight while the stores wait for their slice.
    const fill = (): void => {
      if (stopped || !current() || ready.length >= BULK_HYDRATE_CONCURRENCY) {
        return
      }
      const picks = nextBulkBatch(walk, BULK_HYDRATE_CONCURRENCY - reading)
      for (const { assetId, cacheKey } of picks) {
        inflight.add(assetId)
        reading += 1
        void cache.get(cacheKey, THUMB_PRESET_ID).then(
          (got) => {
            reading -= 1
            ready.push({ assetId, got })
            fill()
            wake()
          },
          () => {
            // DerivedCache unavailable: misses stay with the mount path.
            stopped = true
            wake()
          },
        )
      }
    }
    fill()
    let slice = performance.now()
    for (;;) {
      if (!current()) {
        return
      }
      const read = stopped ? undefined : ready.shift()
      if (read === undefined) {
        if (stopped || reading === 0) {
          break
        }
        // A stale `wake` resolves a settled promise: a no-op.
        await new Promise<void>((resolve) => {
          wake = resolve
        })
        // While the strip scrolls, stores run only at the start of a frame.
        if (isFilmstripScrollQuiet()) {
          await nextSlice()
        }
        slice = performance.now()
        continue
      }
      if (!storeBulkRead(inflight, read)) {
        break
      }
      fill()
      if (performance.now() - slice >= FLUSH_MAX_MS) {
        await nextSlice()
        slice = performance.now()
      }
    }
  } catch {
    // DerivedCache unavailable: misses stay with the mount path.
  } finally {
    stopped = true
    // Ids left by the byte-budget stop or a failed read; nothing reads them now.
    inflight.clear()
    if (current()) {
      bulkStats.state = 'done'
      bulkStats.ms = performance.now() - started
    }
  }
}

/** Test seam: progress of the last restore bulk pass. */
export function getThumbBulkHydrateStatsForTests(): ThumbBulkHydrateStats {
  return { ...bulkStats }
}

/**
 * Test seam: bulk passes started from now wait (state stays as it was)
 * until `releaseThumbBulkHydrateForTests`, so an e2e can start the pass
 * once the filmstrip is on screen.
 */
export function holdThumbBulkHydrateForTests(): void {
  bulkHold = new Promise((resolve) => {
    releaseBulkHold = resolve
  })
}

/** Test seam: start the passes held by `holdThumbBulkHydrateForTests`. */
export function releaseThumbBulkHydrateForTests(): void {
  bulkHold = undefined
  releaseBulkHold()
}

/** Test seam: shrink the byte budget (undefined restores the default). */
export function setThumbCacheByteBudgetForTests(bytes?: number): void {
  byteBudget = bytes ?? DEFAULT_BYTE_BUDGET
  evictOverBudget()
}

/** Test seam: hot entries, their made URLs, their bytes, and queued notifies / reads. */
export function getThumbCacheStatsForTests(): {
  entries: number
  urls: number
  bytes: number
  pending: number
} {
  return {
    entries: entries.size,
    urls: liveUrls.size,
    bytes: totalBytes,
    pending: pendingNotify.size + hydrateQueue.size + hydrateInflight.size,
  }
}

export function resetThumbCache(): void {
  stopBookWork()
  // A held pass is stale now: let it return.
  releaseThumbBulkHydrateForTests()
  putCacheKeys.clear()
  missedReads.clear()
  flushScheduled = false
  clearTimeout(flushWatchdogTimer)
  flushWatchdogTimer = undefined
  clearTimeout(quietFlushTimer)
  quietFlushTimer = undefined
  clearTimeout(releaseTimer)
  releaseTimer = undefined
  unwatchRetains?.()
  unwatchRetains = undefined
  for (const [key, entry] of entries) {
    removeEntry(key, entry)
  }
  notifyAllTiles()
}
