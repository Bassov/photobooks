import { holdObjectUrl } from '../lib/objectUrlRevoke'
import { subscribeAssetScope } from '../photo/assetSources'
import { restoreAspectFromImage } from './previewAspect'

const notes = new Map<string, ReadonlyMap<string, number>>()
const desired = new Map<string, number>()
const shown = new Map<string, { url: string; tier: number }>()
const queued = new Set<string>()

interface TierDisplaySnapshot {
  version: number
  urls: ReadonlyMap<string, { url: string; tier: number }>
}

let version = 0
let snapshot: TierDisplaySnapshot = { version: 0, urls: new Map() }
const listeners = new Set<() => void>()

interface SwapJob {
  assetId: string
  tier: number
  url: string
  /** The detached decode `Image` is invisible to the revoke DOM check. */
  release: () => void
}

const decodeQueue: SwapJob[] = []
let pumping = false

/** How often, and how long at most, a published swap's decoded `Image` waits for the document to draw its URL. */
const KEEP_CHECK_MS = 50
const KEEP_MAX_CHECKS = 40

interface Keeper {
  url: string
  /** Referenced only to stay alive: the decoded picture stays in the browser's memory cache while it lives. */
  image: HTMLImageElement
  release: () => void
  checks: number
}

/**
 * A published swap's decoded `Image` and URL hold, until an `<img>` in the document has drawn that URL. Dropped
 * earlier, the browser may forget the decoded file, and an `<img>` React commits (or mounts) after that starts
 * with no picture for a frame: the shown photo blinks to the ground (Chromium 161).
 */
const keepers: Keeper[] = []
let keepTimer: ReturnType<typeof setTimeout> | undefined

function keepUntilDrawn(job: SwapJob, image: HTMLImageElement): void {
  keepers.push({ url: job.url, image, release: job.release, checks: 0 })
  keepTimer ??= setTimeout(checkKeepers, KEEP_CHECK_MS)
}

function drawnInDocument(url: string): boolean {
  for (const img of document.querySelectorAll('img')) {
    if (
      img.getAttribute('src') === url &&
      img.complete &&
      img.naturalWidth > 0
    ) {
      return true
    }
  }
  return false
}

function checkKeepers(): void {
  keepTimer = undefined
  for (const keeper of keepers.splice(0)) {
    keeper.checks += 1
    if (drawnInDocument(keeper.url) || keeper.checks >= KEEP_MAX_CHECKS) {
      keeper.release()
    } else {
      keepers.push(keeper)
    }
  }
  if (keepers.length > 0) {
    keepTimer = setTimeout(checkKeepers, KEEP_CHECK_MS)
  }
}

function dropKeepers(): void {
  clearTimeout(keepTimer)
  keepTimer = undefined
  for (const keeper of keepers.splice(0)) {
    keeper.release()
  }
}
/** Replaced when another book opens; a swap decoded for the book left never shows. */
let scopeToken = {}

/**
 * `shown` is keyed by photo id, and two books can hold equal ids: on a book switch the left book's pictures go,
 * its queued swaps drop, and the readers hear it after the current task (never inside a render).
 */
subscribeAssetScope(() => {
  scopeToken = {}
  shown.clear()
  queued.clear()
  for (const job of decodeQueue.splice(0)) {
    job.release()
  }
  dropKeepers()
  queueMicrotask(emit)
})

export function getTierDisplaySnapshot(): TierDisplaySnapshot {
  return snapshot
}

export function subscribeTierDisplay(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getDisplayedPreview(assetId: string): string | undefined {
  return shown.get(assetId)?.url
}

export function maxDesiredTier(assetId: string): number | undefined {
  return desired.get(assetId)
}

export function setSpreadTiers(
  spreadId: string,
  tiers: ReadonlyMap<string, number>,
): void {
  notes.set(spreadId, tiers)
  recomputeDesired()
}

export function clearSpreadTiers(spreadId: string): void {
  if (!notes.delete(spreadId)) {
    return
  }
  recomputeDesired()
}

export function queueTierSwap(
  assetId: string,
  tier: number,
  url: string,
): void {
  // Stryker disable next-line ConditionalExpression: pump pre/post-decode acceptsSwap is the publish gate; queue-only skip is redundant for mutants
  if (!acceptsSwap(assetId, tier)) {
    return
  }
  if (shown.get(assetId)?.url === url) {
    return
  }
  const key = swapKey(assetId, tier, url)
  if (queued.has(key)) {
    return
  }
  queued.add(key)
  decodeQueue.push({ assetId, tier, url, release: holdObjectUrl(url) })
  if (!pumping) {
    pumping = true
    void pumpSwaps()
  }
}

/** Drop a displayed URL that is no longer live in the hot tier cache. */
export function clearStaleDisplayedPreview(
  assetId: string,
  getLiveUrl: (assetId: string, tier: number) => string | undefined,
): void {
  const current = shown.get(assetId)
  if (current === undefined) {
    return
  }
  if (getLiveUrl(assetId, current.tier) === current.url) {
    return
  }
  shown.delete(assetId)
  emit()
}

export function resetTierDisplay(): void {
  notes.clear()
  desired.clear()
  shown.clear()
  queued.clear()
  for (const job of decodeQueue.splice(0)) {
    job.release()
  }
  dropKeepers()
  pumping = false
  emit()
}

function recomputeDesired(): void {
  desired.clear()
  for (const spread of notes.values()) {
    for (const [assetId, tier] of spread) {
      const prev = desired.get(assetId)
      if (prev === undefined || tier > prev) {
        desired.set(assetId, tier)
      }
    }
  }
}

async function pumpSwaps(): Promise<void> {
  while (decodeQueue.length > 0) {
    const job = decodeQueue.shift()
    if (job === undefined) {
      break
    }
    let kept = false
    try {
      kept = await runSwap(job)
    } finally {
      // A published swap's hold goes with its keeper, once the document drew the URL.
      if (!kept) {
        job.release()
      }
    }
  }
  pumping = false
}

/** Decodes and publishes `job`; true when published (its hold then goes with a keeper). */
async function runSwap(job: SwapJob): Promise<boolean> {
  const key = swapKey(job.assetId, job.tier, job.url)
  const token = scopeToken
  // Pre-decode gate: skip work when desired already moved; post-decode
  // re-check below is the authoritative publish guard.
  // Stryker disable next-line ConditionalExpression: redundant with post-decode acceptsSwap
  if (!acceptsSwap(job.assetId, job.tier)) {
    queued.delete(key)
    return false
  }
  const image = new Image()
  image.decoding = 'async'
  image.src = job.url
  try {
    await image.decode()
  } catch {
    queued.delete(key)
    return false
  }
  queued.delete(key)
  if (token !== scopeToken || !acceptsSwap(job.assetId, job.tier)) {
    return false
  }
  // The crop box is sized for the session aspect; a placeholder would stretch.
  restoreAspectFromImage(job.assetId, image.naturalWidth, image.naturalHeight)
  shown.set(job.assetId, { url: job.url, tier: job.tier })
  keepUntilDrawn(job, image)
  emit()
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })
  return true
}

/**
 * Covering tier always; a lower tier only when it improves on what is shown
 * while the covering tier is still pending.
 */
function acceptsSwap(assetId: string, tier: number): boolean {
  const want = desired.get(assetId)
  if (want === undefined || tier > want) {
    return false
  }
  if (tier === want) {
    return true
  }
  const current = shown.get(assetId)
  return current === undefined || current.tier < tier
}

function swapKey(assetId: string, tier: number, url: string): string {
  return `${assetId}:${String(tier)}:${url}`
}

function emit(): void {
  version += 1
  snapshot = { version, urls: new Map(shown) }
  for (const listener of listeners) {
    listener()
  }
}
