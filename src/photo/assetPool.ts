import {
  backoffConcurrency,
  decodeLaneFor,
  decodeWorkerCount,
  type BackoffSignals,
  type DecodeJobPriority,
  type DecodeLane,
} from './decodeQueuePolicy'
import {
  isDecodeScrollQuiet,
  resetDecodeScrollQuietForTests,
} from './decodeScrollQuiet'
import {
  applyDecodePressureSignals,
  assetsLeavingNow,
  buildNowAssetIds,
  canStartAnotherSlot,
  combineDecodeAbortSignals,
  countBusySlots,
  dualTiersDefaultForImport,
  ensureActiveAbortController,
  keepsInFlightOnLeaveNow,
  pendingRetryFromJob,
  queueHasBackgroundLane,
  relabelQueueLanes,
  scheduleWhenNowEmpty,
  shouldScheduleBackgroundDrain,
  takeNextDecodeJob,
  takeScrollWarmJob,
} from './decodeScheduler'

export { noteDecodeScrollActivity } from './decodeScrollQuiet'
import { createDecodeWorker } from './createDecodeWorker'
import { isKnownHeicFile } from './heic'
import { isJpegLikeFile } from './mime'
import { PendingJobIndex } from './pendingJobIndex'
import { THUMB_MAX_EDGE } from './photoEdges'
import type { PhotoWorkerRequest, PhotoWorkerResponse } from './processPhoto'

export type { DecodeJobPriority } from './decodeQueuePolicy'
export {
  DECODE_POOL_CAP,
  DECODE_POOL_CAP_IDLE,
  DECODE_POOL_CAP_IMPORT,
  decodeWorkerCount,
} from './decodeQueuePolicy'

export interface AssetProcessResult {
  assetId: string
  name: string
  mimeType: string
  byteLength: number
  width: number
  height: number
  correctedWidth: number
  correctedHeight: number
  orientation: number
  previewBuffer: ArrayBuffer
  previewMimeType: string
  workingBuffer?: ArrayBuffer
  workingMimeType?: string
  /** Original body from the worker — reuse for library seed (no second read). */
  sourceBuffer?: ArrayBuffer
}

/**
 * A decode that failed for a passing reason — the worker could not read the
 * file body, the worker itself died, or it did not answer within
 * DECODE_JOB_TIMEOUT_MS — not because the bytes are bad.
 * Import keeps the photo and retries it instead of discarding it.
 */
export class PhotoReadError extends Error {
  override name = 'PhotoReadError'
}

export type ImportErrorReason = 'unsupported-type' | 'heic' | 'decode-failed'

export interface ImportFileError {
  id: string
  name: string
  message: string
  reason: ImportErrorReason
  assetId?: string
}

export function createImportFileError(input: {
  name: string
  message: string
  reason: ImportErrorReason
  assetId?: string
}): ImportFileError {
  const id = crypto.randomUUID()
  if (input.assetId === undefined) {
    return {
      id,
      name: input.name,
      message: input.message,
      reason: input.reason,
    }
  }
  return {
    id,
    name: input.name,
    message: input.message,
    reason: input.reason,
    assetId: input.assetId,
  }
}

export interface ImportBatchState {
  total: number
  completed: number
  errors: readonly ImportFileError[]
  running: boolean
}

export interface ProcessAssetOptions {
  assetId: string
  file: File
  priority?: DecodeJobPriority
  signal?: AbortSignal
  maxEdge?: number
  cover?: boolean
  /** Decode once → thumb320 + working 1280 WebP. */
  dualTiers?: boolean
  /** Worker returns the original body (`sourceBuffer`) for memory-root seed. */
  returnSource?: boolean
  /**
   * Caller re-requests after an abort (e.g. on tile remount): register no
   * pool retry, whose result would have no owner.
   */
  noPoolRetry?: boolean
  /**
   * Owner of the pool retry's result: a leave-now abort rejects this call,
   * and the retry run on re-entry delivers here instead.
   */
  onRetryResult?: (result: AssetProcessResult) => void
  /**
   * Background thumb warm job: skips the off-now JPEG/HEIC defer; one may
   * start while the filmstrip scrolls (other background work waits).
   */
  backgroundWarm?: boolean
}

interface DecodeQueueItem {
  requestId: string
  assetId: string
  file: File
  priority: DecodeJobPriority
  lane: DecodeLane
  maxEdge: number
  cover: boolean
  dualTiers: boolean
  returnSource: boolean
  noPoolRetry: boolean
  onRetryResult?: (result: AssetProcessResult) => void
  backgroundWarm: boolean
  signal?: AbortSignal
  /** In-flight thumb whose asset left now: ignores the abort and publishes. */
  keptThroughLeaveNow?: boolean
  resolve: (result: AssetProcessResult) => void
  reject: (error: Error) => void
}

interface WorkerSlot {
  worker: Worker
  busy: boolean
}

function hardwareConcurrencyOrUndefined(): number | undefined {
  // Stryker disable next-line ConditionalExpression,EqualityOperator: navigator is always defined in app + Vitest
  return typeof navigator !== 'undefined'
    ? navigator.hardwareConcurrency
    : undefined
}

/**
 * Worker slot count — always the import ceiling so raising importActive can
 * use more slots without recreating the pool.
 */
function poolSize(): number {
  return decodeWorkerCount(hardwareConcurrencyOrUndefined(), {
    importActive: true,
  })
}

/** Effective decode concurrency for the current import/idle mode (+ backoff). */
function effectiveBaseConcurrency(): number {
  return decodeWorkerCount(hardwareConcurrencyOrUndefined(), {
    importActive: decodeImportActive,
  })
}

let decodeSlots: WorkerSlot[] = []
let queue: DecodeQueueItem[] = []
const inFlightJobs = new Set<DecodeQueueItem>()
/** thumb320 jobs in `queue` ∪ `inFlightJobs`. */
const pendingThumbJobs = new PendingJobIndex<DecodeQueueItem>()
let requestCounter = 0
let filmstripVisibleIds = new Set<string>()
/** Per painted spread → asset ids (unioned into visible preference). */
const spreadVisibleById = new Map<string, ReadonlySet<string>>()
let visibleAssetIds = new Set<string>()
/** Placed / book-used ids (HEIC may decode even when off-filmstrip). */
let bookUsedAssetIds = new Set<string>()
/** now = visible ∪ book-used (lane membership). */
let nowAssetIds = new Set<string>()
/** Polka's tray strip: the tiles in its view and just beside it (`setTrayViewAssetIds`). */
let trayViewIds = new Set<string>()
/** The ids whose queued decodes run on the now lane: now ∪ the tray's view. */
let laneAssetIds = new Set<string>()
const abortByAsset = new Map<string, AbortController>()
/** Options to re-enqueue after leave-now cancel when the asset re-enters now. */
const pendingRetryByAsset = new Map<string, ProcessAssetOptions>()
/** Ids a tile asked a thumb for (`askThumbDecode`): their JPEG/HEIC decodes no longer defer. */
const askedThumbIds = new Set<string>()
let longTaskPressure = false
let memoryPressure = false
let backgroundPumpScheduled = false

interface DeferredLazyItem {
  options: ProcessAssetOptions
  resolve: (result: AssetProcessResult) => void
  reject: (error: Error) => void
}

/**
 * JPEG / HEIC waiting for visible ∪ book-used before full-original decode.
 * Filmstrip may show EXIF thumb / grey placeholder until then.
 */
const deferredLazyByAsset = new Map<string, DeferredLazyItem>()

/** True while a gallery import is running — raises the effective decode cap. */
let decodeImportActive = false

function lazyMayDecodeNow(
  assetId: string,
  priority: DecodeJobPriority,
): boolean {
  if (visibleAssetIds.has(assetId) || bookUsedAssetIds.has(assetId)) {
    return true
  }
  return priority === 'visible' || priority === 'zoom'
}

/** JPEG or HEIC/HEIF that defer full decode until now. */
export function isLazyDecodeFile(file: File): boolean {
  return isKnownHeicFile(file) || isJpegLikeFile(file)
}

/** True when a JPEG/HEIC would be deferred (not queued yet). */
export function shouldDeferLazyDecode(
  assetId: string,
  file: File,
  priority: DecodeJobPriority = 'prefetch',
): boolean {
  return isLazyDecodeFile(file) && !lazyMayDecodeNow(assetId, priority)
}

/** HEIC-only defer check (JPEG uses shouldDeferLazyDecode). */
export function shouldDeferHeicDecode(
  assetId: string,
  file: File,
  priority: DecodeJobPriority = 'prefetch',
): boolean {
  return isKnownHeicFile(file) && !lazyMayDecodeNow(assetId, priority)
}

/** Raise/lower import-time decode concurrency (wired from setImportRunning). */
export function setDecodeImportActive(active: boolean): void {
  if (decodeImportActive === active) {
    return
  }
  decodeImportActive = active
  // Grow workers lazily via pump when work is queued (avoids Worker in flag-only tests).
  pumpNowThenBackground()
}

export function getDecodeImportActiveForTests(): boolean {
  return decodeImportActive
}

/** Effective slot limit after import-active + longtask / memory backoff. */
export function getEffectiveDecodeSlotLimit(): number {
  return effectiveSlotLimit()
}

/** Test seam: effective slot limit after import-active + backoff. */
export function getEffectiveDecodeSlotLimitForTests(): number {
  return effectiveSlotLimit()
}

function scheduleBackgroundPump(): void {
  if (backgroundPumpScheduled) {
    return
  }
  backgroundPumpScheduled = true
  scheduleWhenNowEmpty(() => {
    backgroundPumpScheduled = false
    pump({ allowBackground: true })
  })
}

/** Drain now-lane immediately; schedule background if any remain. */
function pumpNowThenBackground(): void {
  pump({ allowBackground: false })
  if (queueHasBackgroundLane(queue)) {
    scheduleBackgroundPump()
  }
}

function enqueueDecodeJob(item: DecodeQueueItem): void {
  queue.push(item)
  if (item.maxEdge === THUMB_MAX_EDGE) {
    pendingThumbJobs.add(item)
  }
  if (item.lane === 'now') {
    pump({ allowBackground: false })
    return
  }
  // Background drains via postTask/idle/setTimeout so a sync now-enqueue wins.
  scheduleBackgroundPump()
}

/** Re-run an aborted job when its asset re-enters now (unless caller-owned). */
function registerPoolRetry(job: DecodeQueueItem): void {
  if (!job.noPoolRetry) {
    pendingRetryByAsset.set(job.assetId, {
      ...pendingRetryFromJob(job),
      returnSource: job.returnSource,
      ...(job.onRetryResult ? { onRetryResult: job.onRetryResult } : {}),
    })
  }
}

/**
 * A decode of the same tier makes an ownerless parked retry moot; a
 * working-preview job must not drop a parked thumb retry (the tile would
 * never get its thumb). An owned retry waits for re-entry: its rejected
 * owner hears only from the retry.
 */
function clearRetryForTier(assetId: string, maxEdge: number): void {
  const retry = pendingRetryByAsset.get(assetId)
  if (
    retry &&
    retry.onRetryResult === undefined &&
    (retry.maxEdge ?? THUMB_MAX_EDGE) === maxEdge
  ) {
    pendingRetryByAsset.delete(assetId)
  }
}

/**
 * Retry seed of a call rejected before it queued: never its (aborted) signal,
 * or the retry would reject at once again; the pool controller still aborts.
 * An asset already in now (its signal went stale on an earlier leave) runs
 * the retry at once: no now-set change may follow once the strip stops.
 */
function registerRetryFromOptions(options: ProcessAssetOptions): void {
  if (options.noPoolRetry === true) {
    return
  }
  const seed: ProcessAssetOptions = { ...options, priority: 'visible' }
  delete seed.signal
  pendingRetryByAsset.set(options.assetId, seed)
  if (nowAssetIds.has(options.assetId)) {
    runParkedRetry(options.assetId)
  }
}

function abortAssetJobs(assetId: string, registerRetry: boolean): void {
  const queued = queue.filter((job) => job.assetId === assetId)
  queue = queue.filter((job) => job.assetId !== assetId)
  for (const job of queued) {
    pendingThumbJobs.delete(job)
    if (registerRetry) {
      registerPoolRetry(job)
    }
    job.reject(new DOMException('Aborted', 'AbortError'))
  }
  for (const job of inFlightJobs) {
    if (job.assetId === assetId && keepsInFlightOnLeaveNow(job)) {
      job.keptThroughLeaveNow = true
    }
  }
  let controller = abortByAsset.get(assetId)
  if (controller === undefined) {
    controller = new AbortController()
    abortByAsset.set(assetId, controller)
  }
  if (!controller.signal.aborted) {
    controller.abort()
  }
}

function applyNowSetTransition(previous: ReadonlySet<string>): void {
  const next = buildNowAssetIds(visibleAssetIds, bookUsedAssetIds)
  nowAssetIds = next
  for (const assetId of assetsLeavingNow(previous, next, bookUsedAssetIds)) {
    abortAssetJobs(assetId, true)
  }
  for (const assetId of next) {
    runParkedRetry(assetId)
  }
  rebuildLaneAssetIds()
}

/** Lane membership after a change of now or of the tray's view; queued jobs relabelled. */
function rebuildLaneAssetIds(): void {
  laneAssetIds = buildNowAssetIds(nowAssetIds, trayViewIds)
  relabelQueueLanes(queue, laneAssetIds)
}

function runParkedRetry(assetId: string): void {
  const retry = pendingRetryByAsset.get(assetId)
  if (retry === undefined) {
    return
  }
  pendingRetryByAsset.delete(assetId)
  // The aborted call was rejected: its owner gets the retry's result.
  void processAsset({
    ...retry,
    priority: 'visible',
  })
    .then(retry.onRetryResult)
    .catch(() => {
      // Retry failures surface via import/onError paths when applicable.
    })
}

function promoteDeferredLazy(): void {
  if (deferredLazyByAsset.size === 0) {
    return
  }
  const ready: DeferredLazyItem[] = []
  for (const [assetId, deferred] of deferredLazyByAsset) {
    const priority = deferred.options.priority ?? 'prefetch'
    if (lazyMayDecodeNow(assetId, priority)) {
      deferredLazyByAsset.delete(assetId)
      ready.push(deferred)
    }
  }
  for (const deferred of ready) {
    enqueueDeferredLazy(deferred, 'visible', false)
  }
}

function enqueueDeferredLazy(
  deferred: DeferredLazyItem,
  priority: DecodeJobPriority,
  backgroundWarm: boolean,
): void {
  const signal =
    deferred.options.signal ??
    abortByAsset.get(deferred.options.assetId)?.signal
  if (signal?.aborted) {
    registerRetryFromOptions(deferred.options)
    deferred.reject(new DOMException('Aborted', 'AbortError'))
    return
  }
  const requestId = `asset-${String((requestCounter += 1))}`
  const item: DecodeQueueItem = {
    requestId,
    assetId: deferred.options.assetId,
    file: deferred.options.file,
    priority,
    lane: decodeLaneFor(priority, deferred.options.assetId, laneAssetIds),
    maxEdge: deferred.options.maxEdge ?? THUMB_MAX_EDGE,
    cover: deferred.options.cover === true,
    dualTiers: deferred.options.dualTiers === true,
    returnSource: deferred.options.returnSource === true,
    noPoolRetry: deferred.options.noPoolRetry === true,
    ...(deferred.options.onRetryResult
      ? { onRetryResult: deferred.options.onRetryResult }
      : {}),
    backgroundWarm,
    resolve: deferred.resolve,
    reject: deferred.reject,
  }
  if (signal) {
    item.signal = signal
  }
  enqueueDecodeJob(item)
}

/** True while an import-deferred JPEG/HEIC decode waits for now. */
export function hasDeferredLazyDecode(assetId: string): boolean {
  return deferredLazyByAsset.has(assetId)
}

/**
 * A tile asks for this thumb, and the ask stands: a deferred JPEG/HEIC decode runs now (prefetch lane) and no
 * later one defers. Its owner (the import) keeps the result and hears a failure, so a file that cannot be read
 * is listed as not added however the tile and the import race.
 */
export function askThumbDecode(assetId: string): void {
  askedThumbIds.add(assetId)
  const deferred = deferredLazyByAsset.get(assetId)
  if (deferred === undefined) {
    return
  }
  deferredLazyByAsset.delete(assetId)
  enqueueDeferredLazy(deferred, 'prefetch', false)
}

/**
 * Polka's tray registers the tiles in its strip's view and just beside it: their decodes, queued or still
 * deferred, run first (now lane), so a stopped strip paints its tiles before the folder's other hundreds. Unlike
 * the old filmstrip's window (`setFilmstripVisibleAssetIds`), a tile that leaves the view is never aborted: its
 * decode goes back to its own lane, still queued, and its owner (the import) still hears its result or failure.
 * A tile in view asks its thumb as a mounted tile's cache miss does (`askThumbDecode`).
 */
export function setTrayViewAssetIds(assetIds: readonly string[]): void {
  trayViewIds = new Set(assetIds)
  rebuildLaneAssetIds()
  for (const assetId of trayViewIds) {
    askThumbDecode(assetId)
  }
  pumpNowThenBackground()
}

/**
 * The deferred decode's owner wants it now: a tile asked its thumb (`askThumbDecode`), it is on screen, or a frame
 * holds it. A failure the warm lane met then goes to the owner, since nobody would ask for the decode again.
 */
function ownerWantsDecodeNow(deferred: DeferredLazyItem): boolean {
  const { assetId, priority } = deferred.options
  return (
    askedThumbIds.has(assetId) ||
    lazyMayDecodeNow(assetId, priority ?? 'prefetch')
  )
}

/**
 * Background warm lane: move an import-deferred JPEG/HEIC onto the
 * background lane. The original owner still receives the result; the
 * returned promise settles with it. Undefined when nothing is deferred.
 * `keepOwnerOnFailure`: a failed decode (not an abort) of a photo nobody
 * wants now goes back to waiting for now instead of rejecting the owner, so
 * the owner hears of it only as it would have without the lane (Polka: the
 * lane never makes an import drop an unplaced photo it could not read). When
 * the owner wants it now (`ownerWantsDecodeNow`, also when asked while the
 * lane was reading) the owner hears the failure, whoever read the file first.
 */
export function promoteDeferredLazyToWarm(
  assetId: string,
  keepOwnerOnFailure = false,
): Promise<AssetProcessResult> | undefined {
  const deferred = deferredLazyByAsset.get(assetId)
  if (deferred === undefined) {
    return undefined
  }
  deferredLazyByAsset.delete(assetId)
  const promise = new Promise<AssetProcessResult>((resolve, reject) => {
    enqueueDeferredLazy(
      {
        options: deferred.options,
        resolve: (result) => {
          deferred.resolve(result)
          resolve(result)
        },
        reject: (error) => {
          const aborted =
            error instanceof DOMException && error.name === 'AbortError'
          if (
            keepOwnerOnFailure &&
            !aborted &&
            !deferredLazyByAsset.has(assetId) &&
            !ownerWantsDecodeNow(deferred)
          ) {
            deferredLazyByAsset.set(assetId, deferred)
          } else {
            deferred.reject(error)
          }
          reject(error)
        },
      },
      'background',
      true,
    )
  })
  void promise.catch(() => undefined)
  return promise
}

function rebuildVisibleAssetIds(): void {
  const previousNow = nowAssetIds
  const next = new Set(filmstripVisibleIds)
  for (const ids of spreadVisibleById.values()) {
    for (const id of ids) {
      next.add(id)
    }
  }
  visibleAssetIds = next
  applyNowSetTransition(previousNow)
  promoteDeferredLazy()
  pumpNowThenBackground()
}

/** Snapshot of deferred lazy (JPEG/HEIC) asset ids (tests / metrics). */
export function getDeferredLazyAssetIds(): readonly string[] {
  return [...deferredLazyByAsset.keys()]
}

/** Alias for HEIC-focused tests; same map as getDeferredLazyAssetIds. */
export function getDeferredHeicAssetIds(): readonly string[] {
  return getDeferredLazyAssetIds()
}

/** Test seam: abort the import decode controller for one gallery asset. */
export function abortDecodeForTests(assetId: string): void {
  abortByAsset.get(assetId)?.abort()
}

/** Snapshot of decode-queue asset ids (tests / metrics). */
export function getQueuedDecodeAssetIds(): readonly string[] {
  return queue.map((job) => job.assetId)
}

function ensureSlots(): void {
  if (decodeSlots.length === 0) {
    const size = poolSize()
    for (let i = 0; i < size; i += 1) {
      decodeSlots.push({
        worker: createDecodeWorker(),
        busy: false,
      })
    }
  }
}

function effectiveSlotLimit(): number {
  return backoffConcurrency(effectiveBaseConcurrency(), {
    longTaskPressure,
    memoryPressure,
  })
}

function warmJobInFlight(): boolean {
  for (const job of inFlightJobs) {
    if (job.backgroundWarm) {
      return true
    }
  }
  return false
}

function pump(options: { allowBackground?: boolean } = {}): void {
  // Background lane stays idle while the filmstrip scroll quiet window is
  // open, except one background-warm thumb job at a time.
  const backgroundRequested = options.allowBackground === true
  const scrollQuiet = isDecodeScrollQuiet()
  const allowBackground = backgroundRequested && !scrollQuiet
  let warmSlotFree = backgroundRequested && scrollQuiet && !warmJobInFlight()
  if (queue.length === 0) {
    return
  }
  ensureSlots()
  const limit = effectiveSlotLimit()
  let active = countBusySlots(decodeSlots)
  for (const slot of decodeSlots) {
    if (!canStartAnotherSlot(active, limit)) {
      break
    }
    if (slot.busy) {
      continue
    }
    let job = takeNextDecodeJob(
      queue,
      allowBackground,
      laneAssetIds,
      (aborted) => {
        pendingThumbJobs.delete(aborted)
        registerPoolRetry(aborted)
        aborted.reject(new DOMException('Aborted', 'AbortError'))
      },
    )
    if (!job && warmSlotFree) {
      warmSlotFree = false
      job = takeScrollWarmJob(queue)
    }
    if (!job) {
      if (
        shouldScheduleBackgroundDrain(
          allowBackground,
          queueHasBackgroundLane(queue),
        )
      ) {
        scheduleBackgroundPump()
      }
      break
    }
    slot.busy = true
    active += 1
    runDecodeOnSlot(slot, job)
  }
}

/** A decode that has not answered by then counts as a dead worker. */
export const DECODE_JOB_TIMEOUT_MS = 60_000

/**
 * Swap a failed slot worker (crash, script gone after a redeploy, unreadable
 * or missing reply) for a fresh one, as the derivatives pool does. A slot
 * dropped by resetAssetPool is left alone.
 */
function replaceSlotWorker(slot: WorkerSlot): void {
  slot.worker.terminate()
  if (decodeSlots.includes(slot)) {
    slot.worker = createDecodeWorker()
  }
}

function runDecodeOnSlot(slot: WorkerSlot, job: DecodeQueueItem): void {
  const { worker } = slot
  let settled = false
  inFlightJobs.add(job)

  // The job promise settles once (an abort rejects at once); the slot stays
  // busy until the worker answers this request id — it cannot cancel a decode.
  const settle = (fn: () => void): void => {
    if (settled) {
      return
    }
    settled = true
    inFlightJobs.delete(job)
    pendingThumbJobs.delete(job)
    fn()
  }

  const release = (): void => {
    cleanup()
    slot.busy = false
    pumpNowThenBackground()
  }

  const finish = (fn: () => void): void => {
    settle(fn)
    release()
  }

  const onAbort = (): void => {
    // A thumb kept through leave-now ignores the (shared) abort and publishes.
    if (job.keptThroughLeaveNow === true) {
      return
    }
    registerPoolRetry(job)
    settle(() => {
      job.reject(new DOMException('Aborted', 'AbortError'))
    })
  }
  job.signal?.addEventListener('abort', onAbort, { once: true })

  const onMessage = (event: MessageEvent<PhotoWorkerResponse>) => {
    if (event.data.id !== job.requestId) {
      return
    }
    // Only an abort settles before the reply; its late result is discarded.
    if (settled) {
      release()
      return
    }
    const response = event.data
    if (!response.ok) {
      finish(() => {
        job.reject(
          response.readFailed === true
            ? new PhotoReadError(response.error)
            : new Error(response.error),
        )
      })
      return
    }
    clearRetryForTier(job.assetId, job.maxEdge)
    finish(() => {
      const result: AssetProcessResult = {
        assetId: job.assetId,
        name: response.name,
        mimeType: response.mimeType,
        byteLength: response.byteLength,
        width: response.width,
        height: response.height,
        correctedWidth: response.correctedWidth,
        correctedHeight: response.correctedHeight,
        orientation: response.orientation,
        previewBuffer: response.previewBuffer,
        previewMimeType: response.previewMimeType,
      }
      assignWorkingFields(result, response)
      job.resolve(result)
    })
  }

  // The worker is gone or stuck: reject the job (if an abort has not already)
  // and give the slot a fresh worker before it takes the next job.
  const failWorker = (error: Error): void => {
    settle(() => {
      job.reject(error)
    })
    replaceSlotWorker(slot)
    release()
  }

  const onError = (event: ErrorEvent) => {
    failWorker(new PhotoReadError(event.message || 'Photo worker failed'))
  }

  const onMessageError = () => {
    failWorker(new Error('Photo worker reply could not be read'))
  }

  // A slow read (cloud placeholder, NAS over Wi-Fi) says nothing about the
  // bytes: a passing failure, so import keeps the photo and retries it.
  const timeout = setTimeout(() => {
    failWorker(new PhotoReadError('Photo worker timed out'))
  }, DECODE_JOB_TIMEOUT_MS)

  const cleanup = (): void => {
    clearTimeout(timeout)
    worker.removeEventListener('message', onMessage)
    worker.removeEventListener('error', onError)
    worker.removeEventListener('messageerror', onMessageError)
    job.signal?.removeEventListener('abort', onAbort)
  }

  worker.addEventListener('message', onMessage)
  worker.addEventListener('error', onError)
  worker.addEventListener('messageerror', onMessageError)

  const request: PhotoWorkerRequest = {
    id: job.requestId,
    file: job.file,
    maxEdge: job.maxEdge,
  }
  if (job.cover) {
    request.cover = true
  }
  if (job.dualTiers) {
    request.dualTiers = true
  }
  if (job.returnSource) {
    request.returnSource = true
  }
  worker.postMessage(request)
}

/** Eagerly construct the worker pool (one-time setup outside hot-handler measures). */
export function warmAssetPool(): void {
  ensureSlots()
}

/** Terminates workers and clears the queue (tests / teardown). */
export function resetAssetPool(): void {
  backgroundPumpScheduled = false
  for (const slot of decodeSlots) {
    slot.worker.terminate()
  }
  decodeSlots = []
  const resetError = new DOMException('Asset pool reset', 'AbortError')
  for (const job of queue) {
    job.reject(resetError)
  }
  queue = []
  for (const job of inFlightJobs) {
    job.reject(resetError)
  }
  inFlightJobs.clear()
  pendingThumbJobs.clear()
  for (const deferred of deferredLazyByAsset.values()) {
    deferred.reject(resetError)
  }
  deferredLazyByAsset.clear()
  pendingRetryByAsset.clear()
  askedThumbIds.clear()
  filmstripVisibleIds = new Set()
  spreadVisibleById.clear()
  visibleAssetIds = new Set()
  bookUsedAssetIds = new Set()
  nowAssetIds = new Set()
  trayViewIds = new Set()
  laneAssetIds = new Set()
  longTaskPressure = false
  memoryPressure = false
  decodeImportActive = false
  resetDecodeScrollQuietForTests()
  // Drop controllers without aborting — in-flight were rejected above; aborting
  // would double-reject via AbortSignal listeners as unhandled rejections.
  abortByAsset.clear()
  requestCounter = 0
}

/**
 * Test seam: historically forced idle callback; background now drains via
 * idle/postTask when the now lane is empty, so this only kicks a background pump.
 */
export function setDecodeBackgroundIdleForTests(immediate: boolean): void {
  if (immediate) {
    pump({ allowBackground: true })
  }
}

/** Adaptive backoff signals (longtask / memory). */
export function noteDecodePressure(signals: BackoffSignals): void {
  const next = applyDecodePressureSignals(
    { longTaskPressure, memoryPressure },
    signals,
  )
  longTaskPressure = next.longTaskPressure
  memoryPressure = next.memoryPressure
  pumpNowThenBackground()
}

export function getPendingRetryAssetIdsForTests(): readonly string[] {
  return [...pendingRetryByAsset.keys()]
}

/**
 * Prefer these asset ids when scheduling queued thumb jobs.
 * Assets that leave the now set (and are not book-used) have their decode
 * aborted and re-enqueued when they re-enter without a completed thumb.
 *
 * Test helper: replaces the filmstrip window and clears spread-visible ids.
 */
export function setVisibleAssetIds(assetIds: readonly string[]): void {
  filmstripVisibleIds = new Set(assetIds)
  spreadVisibleById.clear()
  rebuildVisibleAssetIds()
}

/** Mounted filmstrip window ids (unioned with painted-spread assets). */
export function setFilmstripVisibleAssetIds(assetIds: readonly string[]): void {
  filmstripVisibleIds = new Set(assetIds)
  rebuildVisibleAssetIds()
}

/** Snapshot of the preferred visible asset set (filmstrip ∪ painted spreads). */
export function getVisibleAssetIds(): readonly string[] {
  return [...visibleAssetIds]
}

/** True when the asset is in now (filmstrip window ∪ painted spreads ∪ book-used). */
export function isNowAssetId(assetId: string): boolean {
  return nowAssetIds.has(assetId)
}

/**
 * True while a thumb320 decode for the asset is deferred, queued, or in
 * flight (import-owned); working/zoom tier jobs do not count.
 */
export function hasPendingThumbDecode(assetId: string): boolean {
  return deferredLazyByAsset.has(assetId) || pendingThumbJobs.has(assetId)
}

/** Painted-spread asset ids for one spread (unioned across spreads + filmstrip). */
export function setSpreadVisibleAssetIds(
  spreadId: string,
  assetIds: readonly string[],
): void {
  spreadVisibleById.delete(spreadId)
  // Stryker disable next-line ConditionalExpression,EqualityOperator: after delete, empty set vs skip is equivalent for rebuild
  if (assetIds.length > 0) {
    spreadVisibleById.set(spreadId, new Set(assetIds))
  }
  rebuildVisibleAssetIds()
}

/** True when `ids` has the same membership as `current` (order ignored). */
export function bookUsedIdsUnchanged(
  current: ReadonlySet<string>,
  ids: readonly string[],
): boolean {
  if (current.size !== ids.length) {
    return false
  }
  for (const id of ids) {
    if (!current.has(id)) {
      return false
    }
  }
  return true
}

/** Book-used (placed) asset ids — HEIC may decode even when off-filmstrip. */
export function setBookUsedAssetIds(assetIds: readonly string[]): void {
  // Gallery flushes during import change book identity without placements;
  // skip now-set transition / pump when membership is unchanged (LoAF).
  if (bookUsedIdsUnchanged(bookUsedAssetIds, assetIds)) {
    return
  }
  const previousNow = nowAssetIds
  bookUsedAssetIds = new Set(assetIds)
  applyNowSetTransition(previousNow)
  promoteDeferredLazy()
  pumpNowThenBackground()
}

/** Copy dual-tier / source-body fields only when the worker actually sent them. */
export function assignWorkingFields(
  result: AssetProcessResult,
  response: {
    workingBuffer?: ArrayBuffer
    workingMimeType?: string
    sourceBuffer?: ArrayBuffer
  },
): void {
  if (response.workingBuffer !== undefined) {
    result.workingBuffer = response.workingBuffer
  }
  if (response.workingMimeType !== undefined) {
    result.workingMimeType = response.workingMimeType
  }
  if (response.sourceBuffer !== undefined) {
    result.sourceBuffer = response.sourceBuffer
  }
}

function combinedAbortSignal(
  assetId: string,
  outer?: AbortSignal,
): AbortSignal {
  const pool = ensureActiveAbortController(abortByAsset.get(assetId))
  abortByAsset.set(assetId, pool)
  return combineDecodeAbortSignals(pool.signal, outer)
}

export function processAsset(
  options: ProcessAssetOptions,
): Promise<AssetProcessResult> {
  ensureSlots()
  const priority = options.priority ?? 'prefetch'
  const dualTiers = options.dualTiers === true
  const promise = new Promise<AssetProcessResult>((resolve, reject) => {
    const signal = combinedAbortSignal(options.assetId, options.signal)
    if (signal.aborted) {
      registerRetryFromOptions(options)
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const backgroundWarm = options.backgroundWarm === true
    if (
      !backgroundWarm &&
      !askedThumbIds.has(options.assetId) &&
      shouldDeferLazyDecode(options.assetId, options.file, priority)
    ) {
      deferredLazyByAsset.set(options.assetId, {
        options: { ...options, priority },
        resolve,
        reject,
      })
      return
    }
    clearRetryForTier(options.assetId, options.maxEdge ?? THUMB_MAX_EDGE)
    const requestId = `asset-${String((requestCounter += 1))}`
    const item: DecodeQueueItem = {
      requestId,
      assetId: options.assetId,
      file: options.file,
      priority,
      lane: decodeLaneFor(priority, options.assetId, laneAssetIds),
      maxEdge: options.maxEdge ?? THUMB_MAX_EDGE,
      cover: options.cover === true,
      dualTiers,
      returnSource: options.returnSource === true,
      noPoolRetry: options.noPoolRetry === true,
      ...(options.onRetryResult
        ? { onRetryResult: options.onRetryResult }
        : {}),
      backgroundWarm,
      signal,
      resolve,
      reject,
    }
    enqueueDecodeJob(item)
  })
  // Orphaned fire-and-forget jobs still reject on reset/abort; keep await/catch working.
  void promise.catch(() => undefined)
  return promise
}

export type ImportBatchListener = (state: ImportBatchState) => void

function notifyImportDecodeError(
  onError: ((assetId: string, error: ImportFileError) => void) | undefined,
  assetId: string,
  importError: ImportFileError,
): void {
  // Stryker disable next-line OptionalChaining: onError is optional; ?. vs bare is equivalent when set
  onError?.(assetId, importError)
}

/**
 * Process many files with shared progress. Per-file failures do not abort the batch.
 * Caller filters MIME before enqueue when rejecting unsupported types as errors.
 */
export async function runImportBatch(
  items: readonly { assetId: string; file: File; returnSource?: boolean }[],
  options: {
    onProgress?: ImportBatchListener
    onResult?: (result: AssetProcessResult) => void
    onError?: (assetId: string, error: ImportFileError) => void
    priority?: DecodeJobPriority
    maxEdge?: number
  } = {},
): Promise<{
  results: AssetProcessResult[]
  errors: ImportFileError[]
}> {
  const total = items.length
  const errors: ImportFileError[] = []
  const results: AssetProcessResult[] = []
  let completed = 0

  const emit = (running: boolean): void => {
    options.onProgress?.({
      total,
      completed,
      errors: [...errors],
      running,
    })
  }

  emit(true)

  const START_CHUNK = 16
  const priority = options.priority ?? 'prefetch'
  const onFailure = (
    error: unknown,
    heic: boolean,
    processOptions: ProcessAssetOptions,
  ): void => {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return
    }
    if (error instanceof PhotoReadError) {
      // Not an import error: the photo stays (tile, frames, undo) and decodes
      // again when it next enters now, or on the next open.
      registerRetryFromOptions(processOptions)
      return
    }
    const importError = createImportFileError({
      name: processOptions.file.name,
      message:
        error instanceof Error ? error.message : 'Failed to import photo',
      reason: heic ? 'heic' : 'decode-failed',
      assetId: processOptions.assetId,
    })
    errors.push(importError)
    // HEIC too: a deferred decode fails after the batch returned, and only
    // onError reaches the list (the caller keeps the HEIC placeholder tile).
    notifyImportDecodeError(
      options.onError,
      processOptions.assetId,
      importError,
    )
  }
  for (let offset = 0; offset < items.length; offset += START_CHUNK) {
    const slice = items.slice(offset, offset + START_CHUNK)
    await Promise.all(
      slice.map(async (item) => {
        // The options a read-failure retry re-runs (filled below).
        let retrySeed: ProcessAssetOptions = {
          assetId: item.assetId,
          file: item.file,
        }
        try {
          if (!abortByAsset.has(item.assetId)) {
            abortByAsset.set(item.assetId, new AbortController())
          }
          const processOptions: ProcessAssetOptions = {
            assetId: item.assetId,
            file: item.file,
            priority,
            // Bulk import: thumb320 only; 1280 via requestTier when needed.
            dualTiers: dualTiersDefaultForImport(),
            // A leave-now abort rejects this call; the retry run when the
            // tile re-enters now publishes through the same result path.
            ...(options.onResult ? { onRetryResult: options.onResult } : {}),
          }
          retrySeed = processOptions
          const signal = abortByAsset.get(item.assetId)?.signal
          if (signal) {
            processOptions.signal = signal
          }
          if (options.maxEdge !== undefined) {
            processOptions.maxEdge = options.maxEdge
          }
          if (item.returnSource === true) {
            processOptions.returnSource = true
          }
          // Off-screen JPEG/HEIC: register deferred decode without blocking the batch.
          if (shouldDeferLazyDecode(item.assetId, item.file, priority)) {
            const heic = isKnownHeicFile(item.file)
            void processAsset(processOptions)
              .then((result) => {
                results.push(result)
                options.onResult?.(result)
              })
              .catch((error: unknown) => {
                onFailure(error, heic, processOptions)
              })
            return
          }
          const result = await processAsset(processOptions)
          results.push(result)
          options.onResult?.(result)
        } catch (error) {
          onFailure(error, isKnownHeicFile(item.file), retrySeed)
        } finally {
          completed += 1
          emit(true)
        }
      }),
    )
    // Yield between chunks so React/paint can run under CPU throttle.
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve()
      })
    })
  }

  emit(false)
  return { results, errors }
}
