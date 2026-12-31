import {
  addSpread,
  ensureDefaultParent,
  applyBookOp,
  bookDpiThresholds,
  CURRENT_SCHEMA_VERSION,
  defaultCover,
  defaultEndpapers,
  dropDeadAssetRefs,
  bookHasAnyPlacement,
  PARENT_SPREAD_INDEX,
  parentAsSpread,
  placementCountByAsset,
  refreshPrintProfile,
  resolveParentFrames,
  resolveSpread,
  spreadParent,
  type Asset,
  type Book,
  type BookOp,
  type Frame,
  type ParentSpread,
  type PrintProfile,
  type ResolvedSpread,
  type Spread,
} from '../core'
import { cacheKeyFromRecord, tryCacheKeyFromAsset } from '../assets/cacheKey'
import { markEdit } from '../lib/gesturePace'
import { setBookUsedAssetIds, setDecodeImportActive } from '../photo/assetPool'
import type { ExifOrientation } from '../photo/types'
import {
  canRedo,
  canUndo,
  clearsHistory,
  coalesceKey,
  dropStep,
  EMPTY_HISTORY,
  isUndoableOp,
  opLabel,
  recordStep,
  redoLabel,
  redoStep,
  snapshotOf,
  undoLabel,
  undoStep,
  type History,
  type HistoryMove,
} from './bookHistory'
import { setEditorStatus, unplacedFromSpreadStatus } from './editorStatus'
import { parseCapturedAtMs } from './galleryView'
import {
  filmstripScrollQuietRemainingMs,
  isFilmstripScrollQuiet,
} from './filmstripScrollQuiet'

export interface AssetSessionMeta {
  name: string
  correctedWidth: number
  correctedHeight: number
  orientation: ExifOrientation
  aspect: number
}

export interface BookStoreState {
  book: Book
  sessionMeta: ReadonlyMap<string, AssetSessionMeta>
  /** Synthetic or cached preview URLs keyed by asset id. Not part of the document. */
  previewUrls: ReadonlyMap<string, string>
  importRunning: boolean
  /** Reserved filmstrip scroll width in items (avoids per-chunk spacer layout). */
  importExpectedCount: number
}

export interface SpreadPaintSnapshot {
  resolved: ResolvedSpread
  previewUrlFor: (assetId: string) => string | undefined
}

export type BookStoreInit = Omit<BookStoreState, 'previewUrls'> & {
  previewUrls?: BookStoreState['previewUrls']
}

/** Gallery ids per flush at the smallest batch ({@link flushScale} 1). */
const GALLERY_FLUSH_CHUNK = 4
/**
 * Meta-only (aspect) updates per flush at the smallest batch. Unbounded meta
 * used to rebuild the whole filmstrip prefix in one frame when decode results
 * land during scroll-during-import.
 */
const META_FLUSH_CHUNK = 1
/**
 * Time one flush may take, measured from its start until the synchronous
 * subscribers (and the React render they queue as a microtask) finished.
 * Below it the next batch doubles; above twice it the batch halves.
 */
const FLUSH_FRAME_BUDGET_MS = 5
/** Largest batch: 256 gallery ids or 64 meta updates per frame. */
const FLUSH_SCALE_MAX = 64

function createSessionBook(): Book {
  const empty: Book = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: 'session-book',
    cover: defaultCover(''),
    endpapers: defaultEndpapers(),
    settings: {
      bleedMm: 3,
      safeMarginMm: 5,
      endpapers: { enabled: true, same: true },
      trim: { widthMm: 300, heightMm: 300 },
    },
    layoutGrid: {
      columns: 2,
      rows: 2,
      columnGutterMm: 5,
      rowGutterMm: 5,
      margins: { top: 15, bottom: 15, inside: 15, outside: 15 },
    },
    guides: [],
    frameStyles: {},
    assets: {},
    gallery: [],
    spreads: [],
  }
  return ensureDefaultParent(
    ['spread-1', 'spread-2', 'spread-3'].reduce<Book>(
      (book, id) => addSpread(book, { id }),
      empty,
    ),
  )
}

type Listener = () => void

let state: BookStoreState = {
  book: createSessionBook(),
  sessionMeta: new Map(),
  previewUrls: new Map(),
  importRunning: false,
  importExpectedCount: 0,
}

const listeners = new Set<Listener>()
const spreadListeners = new Map<string, Set<Listener>>()

/** Only `notifyAffectedSpreads` drops entries: every state transition runs it. */
const paintCache = new Map<string, SpreadPaintSnapshot>()
/** Spreads one publish repaints above which `isBulkRepaint` holds. */
const BULK_REPAINT_SPREADS = 8
let bulkRepaint = false
let assetSeq = 0
let flushScheduled = false
let flushWatchdogTimer: ReturnType<typeof setTimeout> | undefined
/** Bumped per `scheduleFlush` pair; only the latest pair's callbacks flush. */
let flushGeneration = 0
/** Separate from rAF flush scheduling so scroll-quiet waits do not race it. */
let quietFlushTimer: ReturnType<typeof setTimeout> | undefined
let pendingGalleryIds: string[] = []
let pendingMeta = new Map<string, AssetSessionMeta>()
/** Batch multiplier for the next flush; adapts to the measured flush cost. */
let flushScale = 1
let pendingAssetRecords = new Map<string, Asset>()
/** Patches that arrived before enqueueGalleryAssets (hash-before-flush race). */
let pendingAssetPatches = new Map<string, Partial<Asset>>()
/**
 * Patches of records already in `book.assets`, waiting while an import runs:
 * one copy of the map per frame instead of one per photo (8,333 copies of
 * an 8,333-record map took 34–45 s). Readers merge them in
 * ({@link getAssetRecord}); see {@link applyWaitingAssetPatches}.
 */
const waitingAssetPatches = new Map<string, Partial<Asset>>()
/** Ids removed after a failed decode — late hash patches must not resurrect them. */
const droppedImportIds = new Set<string>()

const galleryListeners = new Set<Listener>()
/** Told of every publish at once, a read's portions too ({@link emitPool}). */
const poolListeners = new Set<Listener>()

const DEFAULT_ASPECT = 1
let galleryAspectsSnapshot: readonly number[] = Object.freeze([])
let galleryAspectsFor: readonly string[] | null = null
let galleryAspectsMeta: ReadonlyMap<string, AssetSessionMeta> | null = null
let galleryNamesSnapshot: readonly string[] = Object.freeze([])
let galleryNamesFor: readonly string[] | null = null
let galleryNamesMeta: ReadonlyMap<string, AssetSessionMeta> | null = null

function invalidateGalleryAspectsCache(): void {
  galleryAspectsFor = null
  galleryAspectsMeta = null
  galleryNamesFor = null
  galleryNamesMeta = null
}

function sessionMetaEqual(a: AssetSessionMeta, b: AssetSessionMeta): boolean {
  return (
    a.name === b.name &&
    a.correctedWidth === b.correctedWidth &&
    a.correctedHeight === b.correctedHeight &&
    a.orientation === b.orientation &&
    a.aspect === b.aspect
  )
}

/** True when every key in `patch` already matches `existing` by `Object.is`. */
function assetPatchNoOp(
  existing: Partial<Asset>,
  patch: Partial<Asset>,
): boolean {
  for (const key of Object.keys(patch) as (keyof Asset)[]) {
    if (!Object.is(existing[key], patch[key])) {
      return false
    }
  }
  return true
}

function emit(): void {
  clearTimeout(poolCatchUpTimer)
  poolCatchUpTimer = undefined
  tellPool()
  tellOthers()
}

/**
 * The pool's subscribers (the tray) have not heard of a publish the others
 * have: a save's settled patches while a folder is read at its own pace. They
 * hear at the read's next beat.
 */
let poolOwed = false

function tellPool(): void {
  poolOwed = false
  for (const listener of poolListeners) {
    listener()
  }
}

function tellOthers(): void {
  syncBookUsedDecodeIds(state.book)
  for (const listener of listeners) {
    listener()
  }
}

/**
 * While a folder is read, how long the store's other subscribers may go
 * without hearing of the photos read meanwhile (read-leaves-the-editor-free).
 */
const POOL_CATCH_UP_MS = 500
let poolCatchUpTimer: ReturnType<typeof setTimeout> | undefined

/**
 * Publish a change of the photo pool alone (gallery, asset records, session
 * meta) that the read made: its own subscribers ({@link subscribeBookPool},
 * the tray) hear it now; the others once within {@link POOL_CATCH_UP_MS}, or
 * sooner with any other publish. Outside a read every subscriber hears it.
 */
function emitPool(): void {
  if (!state.importRunning) {
    emit()
    return
  }
  // a read's portions and patches place nothing: the used ids stay as the last `emit` synced them
  tellPool()
  poolCatchUpTimer ??= setTimeout(() => {
    poolCatchUpTimer = undefined
    emit()
  }, POOL_CATCH_UP_MS)
}

/**
 * Merge the waiting patches into `assets` (a copy the caller owns) and drop
 * them. Every path that takes a record out of the book applies or drops the
 * waiting patches first, so each one still has its record here.
 */
function mergeWaitingAssetPatches(assets: Record<string, Asset>): void {
  for (const [assetId, patch] of waitingAssetPatches) {
    assets[assetId] = { ...assets[assetId], ...patch }
  }
  waitingAssetPatches.clear()
  // the caller publishes them: a frame's emit scheduled for them has nothing left to say
  cancelScheduledEmit()
}

/** Publish the waiting patches as one new `assets` object; true when there were any (the caller emits). */
function applyWaitingAssetPatches(): boolean {
  if (waitingAssetPatches.size === 0) {
    return false
  }
  const assets = { ...state.book.assets }
  mergeWaitingAssetPatches(assets)
  const prev = state
  state = { ...state, book: { ...state.book, assets } }
  notifyAffectedSpreads(prev, state)
  return true
}

/**
 * Coalesce bookStore emits onto rAF while import is running (hash patches);
 * the same frame applies the waiting asset patches.
 */
let emitCoalesceRaf: number | null = null

function scheduleEmit(): void {
  // at the read's pace the patches go with the beat's flush: one copy of `assets` for both
  if (readPace()) {
    scheduleFlush()
    return
  }
  if (emitCoalesceRaf !== null) {
    return
  }
  emitCoalesceRaf = requestAnimationFrame(() => {
    emitCoalesceRaf = null
    applyWaitingAssetPatches()
    emitPool()
  })
}

function cancelScheduledEmit(): void {
  if (emitCoalesceRaf !== null) cancelAnimationFrame(emitCoalesceRaf)
  emitCoalesceRaf = null
}

/** Every waiting patch, scheduled for this frame or for the read's next beat: none waits after it. */
function flushScheduledEmit(): void {
  // a frame's emit is scheduled only while a patch waits for it (`mergeWaitingAssetPatches` drops it)
  if (!applyWaitingAssetPatches()) {
    return
  }
  if (!readPace()) {
    emit()
    return
  }
  // a save while a folder is read at its own pace: the book it writes holds the patches, the editor hears of them
  // now, the tray at the read's next beat. Saves come every second or two, and each publish to the tray drew its
  // strip again: a big folder's drawn tiles each count every photo (big-folder-4x-longest-task)
  clearTimeout(poolCatchUpTimer)
  poolCatchUpTimer = undefined
  poolOwed = true
  tellOthers()
  scheduleFlush()
}

/**
 * Apply the asset patches waiting for the next frame now, e.g. before a save
 * snapshots `book`: the saved book holds every patch made so far.
 */
export function settleAssetPatches(): void {
  flushScheduledEmit()
}

function emitGallery(): void {
  for (const listener of galleryListeners) {
    listener()
  }
  emit()
}

/**
 * Size the next batch from what this one cost: a large folder ramps up to
 * {@link FLUSH_SCALE_MAX} within a few frames while a heavy publish (e.g. a
 * filmstrip rebuild mid-scroll) steps back towards one chunk per frame.
 */
function adaptFlushScale(costMs: number): void {
  if (pendingGalleryIds.length === 0 && pendingMeta.size === 0) {
    flushScale = 1
  } else if (costMs > 2 * FLUSH_FRAME_BUDGET_MS) {
    flushScale = Math.max(1, flushScale / 2)
  } else if (costMs < FLUSH_FRAME_BUDGET_MS) {
    flushScale = Math.min(FLUSH_SCALE_MAX, flushScale * 2)
  }
}

/**
 * Take meta for this frame: always include entries for gallery ids being
 * flushed, then at most `META_FLUSH_CHUNK × flushScale` decode/refine updates
 * when the flush is meta-only (gallery already mounted).
 */
function takePendingMetaBatch(
  galleryIds: readonly string[],
  all: boolean,
): Map<string, AssetSessionMeta> {
  if (all) {
    const batch = pendingMeta
    pendingMeta = new Map()
    return batch
  }
  const batch = new Map<string, AssetSessionMeta>()
  for (const id of galleryIds) {
    const meta = pendingMeta.get(id)
    // enqueueGalleryAssets always pairs meta with the id; skip only if a
    // caller cleared pending meta before the gallery row flushed.
    if (meta !== undefined) {
      pendingMeta.delete(id)
      batch.set(id, meta)
    }
  }
  if (galleryIds.length > 0) {
    return batch
  }
  for (const [id, meta] of pendingMeta) {
    if (batch.size >= META_FLUSH_CHUNK * flushScale) {
      break
    }
    pendingMeta.delete(id)
    batch.set(id, meta)
  }
  return batch
}

function scheduleFlushAfterQuiet(delayMs: number): void {
  clearTimeout(quietFlushTimer)
  quietFlushTimer = setTimeout(
    () => {
      quietFlushTimer = undefined
      flushPendingGalleryAndMeta()
    },
    Math.max(0, delayMs),
  )
}

/**
 * `book` with the records of the flushed `ids` and the patches waiting for
 * this frame, in one copy of `assets` (batches grow to hundreds of ids).
 */
function withFlushedAssetRecords(book: Book, ids: readonly string[]): Book {
  let assets: Record<string, Asset> | null = null
  for (const id of ids) {
    const record = pendingAssetRecords.get(id)
    // A patch made after the enqueue (head-pass EXIF) waits here too.
    const patch = pendingAssetPatches.get(id)
    if (record === undefined && patch === undefined) {
      continue
    }
    pendingAssetRecords.delete(id)
    pendingAssetPatches.delete(id)
    assets ??= { ...book.assets }
    assets[id] = { ...assets[id], ...record, ...patch }
  }
  if (waitingAssetPatches.size > 0) {
    assets ??= { ...book.assets }
    mergeWaitingAssetPatches(assets)
  }
  return assets === null ? book : { ...book, assets }
}

function flushPendingGalleryAndMeta(): void {
  // Meta-only publishes rebuild filmstrip aspects/prefix; defer them while the
  // strip is scrolling so decode ticks do not LoAF scroll-during-import.
  // Gallery row flushes still proceed (list-first placeholders).
  if (
    pendingGalleryIds.length === 0 &&
    pendingMeta.size > 0 &&
    isFilmstripScrollQuiet()
  ) {
    scheduleFlushAfterQuiet(filmstripScrollQuietRemainingMs())
    return
  }
  const started = performance.now()
  // at the read's pace a beat takes all that waits: one copy of the gallery, `assets` and the meta per beat
  const all = readPace()
  const ids = pendingGalleryIds.splice(
    0,
    all ? pendingGalleryIds.length : GALLERY_FLUSH_CHUNK * flushScale,
  )
  const metaBatch = takePendingMetaBatch(ids, all)
  // the photos, their records and every patch still waiting (for a frame, or for the read's beat: `scheduleEmit`)
  // land in one copy of `assets`; a flush that changes nothing publishes nothing (below)
  const book = withFlushedAssetRecords(
    applyBookOp(state.book, { type: 'addToGallery', assetIds: ids }),
    ids,
  )
  const galleryChanged = book.gallery !== state.book.gallery
  let sessionMeta = state.sessionMeta
  const metaUpdates: [string, AssetSessionMeta][] = []
  for (const [id, meta] of metaBatch) {
    const prevMeta = sessionMeta.get(id)
    if (prevMeta !== undefined && sessionMetaEqual(prevMeta, meta)) {
      continue
    }
    metaUpdates.push([id, meta])
  }
  const metaChanged = metaUpdates.length > 0
  if (metaChanged) {
    const nextMeta = new Map(sessionMeta)
    for (const [id, meta] of metaUpdates) {
      nextMeta.set(id, meta)
    }
    sessionMeta = nextMeta
  }
  if (!galleryChanged && !metaChanged && book === state.book) {
    // the tray hears of a settle it was not told of (`flushScheduledEmit`)
    if (poolOwed) {
      tellPool()
    }
    if (pendingGalleryIds.length > 0 || pendingMeta.size > 0) {
      scheduleFlush()
    }
    return
  }
  const prev = state
  state = {
    book,
    sessionMeta,
    previewUrls: state.previewUrls,
    importRunning: state.importRunning,
    importExpectedCount: state.importExpectedCount,
  }
  // Gallery / sessionMeta identity changes already bust aspect/name snapshots.
  notifyAffectedSpreads(prev, state)
  if (galleryChanged) {
    for (const listener of galleryListeners) {
      listener()
    }
  }
  emitPool()
  // Subscribers queue their React render as a microtask during emit; this
  // one runs after it, so the cost covers the render this publish caused.
  queueMicrotask(() => {
    adaptFlushScale(performance.now() - started)
  })
  if (pendingGalleryIds.length > 0 || pendingMeta.size > 0) {
    scheduleFlush()
  }
}

/** Watchdog if rAF is frozen (background tab under parallel Playwright). */
const FLUSH_RAF_WATCHDOG_MS = 32

function scheduleFlush(): void {
  if (flushScheduled) {
    return
  }
  flushScheduled = true
  flushGeneration += 1
  const generation = flushGeneration
  const run = (): void => {
    // A callback of an older pair is stale: without this check the rAF left
    // behind by a watchdog flush runs the next pair's batch in the same frame
    // as that pair's own rAF, and long frames pile several flushes into one.
    if (!flushScheduled || generation !== flushGeneration) {
      return
    }
    flushScheduled = false
    if (flushWatchdogTimer !== undefined) {
      clearTimeout(flushWatchdogTimer)
      flushWatchdogTimer = undefined
    }
    flushPendingGalleryAndMeta()
  }
  // Prefer rAF for LoAF pacing when the tab is visible. A short setTimeout
  // watchdog still fires if rAF is frozen after the page was backgrounded.
  // Clear the watchdog in `run` so a stale timer cannot flush a later batch
  // early after rAF already ran and scheduleFlush armed a new pair; the
  // generation check does the same for a stale rAF after the watchdog ran.
  // At the read's pace the beat's timer alone runs it.
  if (readPace()) {
    flushWatchdogTimer = setTimeout(run, readBeatMs())
    return
  }
  requestAnimationFrame(run)
  flushWatchdogTimer = setTimeout(run, FLUSH_RAF_WATCHDOG_MS)
}

/** Photos in the gallery before a running read goes to its own pace: the first screen of tiles and more. */
const READ_FIRST_SCREEN = 100
/** The read's beat, ms: its portions, sizes and patches publish together this often, not each frame. Once a second:
 *  each beat renders the whole tray again, and at a quarter second those renders were the 4x CPU read's longest
 *  tasks (big-folder-slow-computer). */
const READ_BEAT_MS = 1000
/** The beat of a big gallery, ms, from its count of photos on: a beat's render of the tray, and the rest of the
 *  editor's after it, grow with the photos (each drawn tile counts every key of the strip's collection), so a big
 *  folder's read publishes less often as it grows (big-folder-4x-longest-task). */
const READ_LONG_BEATS: readonly { from: number; ms: number }[] = [
  { from: 5000, ms: 3000 },
  { from: 2000, ms: 2000 },
]

/** The beat now: longer once the gallery is big. */
function readBeatMs(): number {
  const count = state.book.gallery.length
  return READ_LONG_BEATS.find((beat) => count >= beat.from)?.ms ?? READ_BEAT_MS
}

/**
 * A running read past its first screen of photos publishes at its own pace
 * (read-leaves-the-editor-free): each publish copies the gallery, `assets`
 * and the session meta, so publishing per frame (thousands of copies of an
 * 8,333-photo map) filled the heap and its collections held the main thread
 * hundreds of ms at 4x. Callers that need the rows at once still flush them
 * ({@link awaitPendingGalleryFlush}).
 */
function readPace(): boolean {
  return state.importRunning && state.book.gallery.length >= READ_FIRST_SCREEN
}

export function subscribeBookStore(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Subscribe to every publish, the portions of a running read included: the
 * tray shows photos as they are read, while {@link subscribeBookStore}'s
 * subscribers hear of them at most every {@link POOL_CATCH_UP_MS} during a
 * read.
 */
export function subscribeBookPool(listener: Listener): () => void {
  poolListeners.add(listener)
  return () => {
    poolListeners.delete(listener)
  }
}

/** Subscribe only to gallery identity changes (not session meta). */
export function subscribeGallery(listener: Listener): () => void {
  galleryListeners.add(listener)
  return () => {
    galleryListeners.delete(listener)
  }
}

export function getGalleryIdsSnapshot(): readonly string[] {
  return state.book.gallery
}

/** Relative path → asset id for flushed gallery plus still-pending enqueue records. */
export function getGalleryRelativePathIndex(): Map<string, string> {
  const map = new Map<string, string>()
  for (const assetId of state.book.gallery) {
    const path = getAssetRecord(assetId)?.relativePath
    if (typeof path === 'string' && path !== '') {
      map.set(path, assetId)
    }
  }
  for (const [assetId, asset] of pendingAssetRecords) {
    const path = asset.relativePath
    if (typeof path === 'string' && path !== '') {
      map.set(path, assetId)
    }
  }
  return map
}

/** A file a folder read found: where it lies and its size and date. */
export interface ScannedFileIdentity {
  sourceRootId: string | undefined
  relativePath: string
  byteSize: number
  mtimeMs: number
}

/**
 * The gallery's asset for a scanned file (with the folder it was read from
 * so far), `undefined` when the file is a new photo.
 */
export type GalleryScanMatch = (
  file: ScannedFileIdentity,
) => { assetId: string; sourceRootId: string | undefined } | undefined

interface PathCandidate {
  assetId: string
  sourceRootId: string | undefined
  byteSize: number | undefined
  mtimeMs: number | undefined
}

/**
 * Pairs scanned files with the gallery's assets (flushed and still pending).
 * A file in the asset's own folder is that asset whatever its size and date
 * (edited in place). A file at the same relative path in another folder is
 * that asset only when its size and date are the asset's too (the folder moved
 * or copied, relinked files back): another file of the same name is a new
 * photo, never the placed one's source. `remember` adds a newly minted id.
 */
export function getGalleryScanMatcher(): {
  match: GalleryScanMatch
  remember: (assetId: string, file: ScannedFileIdentity) => void
} {
  const byPath = new Map<string, PathCandidate[]>()
  const add = (
    assetId: string,
    asset:
      | {
          relativePath?: string | undefined
          sourceRootId?: string | undefined
          byteSize?: number | undefined
          mtimeMs?: number | undefined
        }
      | undefined,
  ): void => {
    const path = asset?.relativePath
    if (typeof path !== 'string' || path === '') {
      return
    }
    const candidate: PathCandidate = {
      assetId,
      sourceRootId: asset?.sourceRootId,
      byteSize: asset?.byteSize,
      mtimeMs: asset?.mtimeMs,
    }
    const list = byPath.get(path)
    if (list === undefined) {
      byPath.set(path, [candidate])
    } else {
      list.push(candidate)
    }
  }
  for (const assetId of state.book.gallery) {
    if (!pendingAssetRecords.has(assetId)) {
      add(assetId, getAssetRecord(assetId))
    }
  }
  for (const [assetId, asset] of pendingAssetRecords) {
    add(assetId, asset)
  }
  const match: GalleryScanMatch = (file) => {
    const list = byPath.get(file.relativePath)
    if (list === undefined) {
      return undefined
    }
    const sameRoot =
      file.sourceRootId === undefined
        ? undefined
        : list.find((c) => c.sourceRootId === file.sourceRootId)
    const sameFile = list.find(
      (c) => c.byteSize === file.byteSize && c.mtimeMs === file.mtimeMs,
    )
    // An old record with neither folder nor size and date: nothing to tell
    // it by but its path (never one of another folder).
    const unknown = list.find(
      (c) =>
        c.sourceRootId === undefined &&
        c.byteSize === undefined &&
        c.mtimeMs === undefined,
    )
    const found = sameRoot ?? sameFile ?? unknown
    return found === undefined
      ? undefined
      : { assetId: found.assetId, sourceRootId: found.sourceRootId }
  }
  return {
    match,
    remember: (assetId, file) => {
      add(assetId, file)
    },
  }
}

export function getSpacerCountSnapshot(): number {
  return Math.max(state.book.gallery.length, state.importExpectedCount)
}

/** Per-asset aspect for filmstrip slots; defaults to 1 when meta is missing. */
export function getAssetAspectSnapshot(assetId: string): number {
  return state.sessionMeta.get(assetId)?.aspect ?? DEFAULT_ASPECT
}

/** Decoded pixel size, else the book record's; undefined when unknown. */
export function getAssetPixelSizeSnapshot(
  assetId: string,
): { widthPx: number; heightPx: number } | undefined {
  const session = sessionPixelSize(state.sessionMeta.get(assetId))
  if (session !== undefined) {
    return session
  }
  const asset = getAssetRecord(assetId)
  return asset?.widthPx === undefined || asset.heightPx === undefined
    ? undefined
    : { widthPx: asset.widthPx, heightPx: asset.heightPx }
}

/**
 * An asset's record in the book with any patch still waiting for the next
 * frame merged in; undefined while it is only queued (or gone).
 */
export function getAssetRecord(assetId: string): Asset | undefined {
  const asset = state.book.assets[assetId]
  const waiting = waitingAssetPatches.get(assetId)
  // A patch waits only for a record in the book.
  return waiting === undefined ? asset : { ...asset, ...waiting }
}

/**
 * {@link getAssetRecord}, else the record still queued for the gallery's next
 * flush (its identity is known at enqueue; the flush waits for a frame, and
 * for the strip's scroll to go quiet). Undefined when neither holds it.
 */
export function getAssetRecordOrQueued(assetId: string): Asset | undefined {
  const record = getAssetRecord(assetId)
  if (record !== undefined) {
    return record
  }
  const queued = pendingAssetRecords.get(assetId)
  const patch = pendingAssetPatches.get(assetId)
  if (queued === undefined && patch === undefined) {
    return undefined
  }
  return { ...queued, ...patch }
}

/** Optional content hash from the book asset record; undefined when unset. */
export function getAssetContentHash(assetId: string): string | undefined {
  return (
    getAssetRecord(assetId)?.contentHash ??
    pendingAssetRecords.get(assetId)?.contentHash ??
    pendingAssetPatches.get(assetId)?.contentHash
  )
}

/**
 * DerivedCache key from durable identity (path/size/mtime/root).
 * Undefined until identity is complete — not file-byte contentHash.
 */
export function getAssetCacheKey(assetId: string): string | undefined {
  const book = getAssetRecord(assetId)
  const pending = pendingAssetRecords.get(assetId)
  const patch = pendingAssetPatches.get(assetId)
  if (book !== undefined && pending === undefined && patch === undefined) {
    return cacheKeyFromRecord(book)
  }
  return tryCacheKeyFromAsset({
    sourceRootId:
      book?.sourceRootId ?? pending?.sourceRootId ?? patch?.sourceRootId,
    relativePath:
      book?.relativePath ?? pending?.relativePath ?? patch?.relativePath,
    byteSize: book?.byteSize ?? pending?.byteSize ?? patch?.byteSize,
    mtimeMs: book?.mtimeMs ?? pending?.mtimeMs ?? patch?.mtimeMs,
  })
}

/** Merge identity fields onto an existing gallery asset record. */
export function patchAssetRecord(assetId: string, patch: Partial<Asset>): void {
  if (droppedImportIds.has(assetId)) {
    return
  }
  const existing = state.book.assets[assetId]
  if (existing === undefined) {
    const pending = pendingAssetRecords.get(assetId)
    if (pending !== undefined) {
      // Pending path never emits; always merge (LoAF no-op is the live-asset path).
      pendingAssetRecords.set(assetId, { ...pending, ...patch })
      return
    }
    // Hash can finish before enqueueGalleryAssets; keep the patch for flush.
    const early = pendingAssetPatches.get(assetId) ?? {}
    pendingAssetPatches.set(assetId, { ...early, ...patch })
    return
  }
  const waiting = waitingAssetPatches.get(assetId)
  if (assetPatchNoOp({ ...existing, ...waiting }, patch)) {
    return
  }
  waitingAssetPatches.set(assetId, { ...waiting, ...patch })
  // Library seed/hash/head pass finish thousands of assets while an import
  // runs: copy `assets` and notify once per frame (LoAF gate, 8,333 photos).
  if (state.importRunning) {
    scheduleEmit()
    return
  }
  applyWaitingAssetPatches()
  emit()
}

/** The file name on disk of an asset's path (`trip/IMG_1001.jpg` → `IMG_1001.jpg`); `''` without a path. */
export function assetPathFileName(asset: Asset | undefined): string {
  const path = asset?.relativePath ?? ''
  return path.slice(path.lastIndexOf('/') + 1)
}

/**
 * A photo's label: the session's file name; before it is known (a reloaded
 * book has no session meta until the folder is read again, a missing file
 * never gets one) the file name of the asset's path; the asset id only when
 * it has neither. The id (`asset-1-IMG_1001.jpg`) is never a file name.
 */
export function getAssetDisplayName(assetId: string): string {
  const name = state.sessionMeta.get(assetId)?.name
  if (name !== undefined && name.length > 0) {
    return name
  }
  return assetPathFileName(getAssetRecord(assetId)) || assetId
}

let placementCountsFor: Book | null = null
let placementCounts: ReadonlyMap<string, number> = new Map()
let bookUsedSyncedFor: Book | null = null

function syncBookUsedDecodeIds(book: Book): void {
  if (bookUsedSyncedFor === book) {
    return
  }
  bookUsedSyncedFor = book
  const counts = placementCountByAsset(book)
  setBookUsedAssetIds([...counts.keys()])
}

export function getPlacementCountSnapshot(assetId: string): number {
  const book = state.book
  if (placementCountsFor !== book) {
    placementCounts = placementCountByAsset(book)
    placementCountsFor = book
    syncBookUsedDecodeIds(book)
  }
  return placementCounts.get(assetId) ?? 0
}

let placedIdsFor: Book | null = null
let placedIds: ReadonlySet<string> = new Set()

/**
 * Asset ids placed on any frame. Reference-stable while the placed set is
 * unchanged, so import/meta churn does not re-derive the filmstrip view.
 */
export function getPlacedAssetIdsSnapshot(): ReadonlySet<string> {
  const book = state.book
  if (placedIdsFor === book) {
    return placedIds
  }
  placedIdsFor = book
  const next = new Set(placementCountByAsset(book).keys())
  if (
    next.size !== placedIds.size ||
    [...next].some((id) => !placedIds.has(id))
  ) {
    placedIds = next
  }
  return placedIds
}

/** Epoch ms for sort-by-capture: `capturedAt`, else file mtime, else null. */
export function getAssetTimeMs(assetId: string): number | null {
  const asset = getAssetRecord(assetId)
  if (asset === undefined) return null
  // a record is never changed in place: its time is parsed once (the tray reads every photo's time again whenever
  // a size lands while a folder is read; read-leaves-the-editor-free)
  let time = timeOfRecord.get(asset)
  if (time === undefined) {
    time =
      parseCapturedAtMs(asset.capturedAt) ??
      (typeof asset.mtimeMs === 'number' ? asset.mtimeMs : null)
    timeOfRecord.set(asset, time)
  }
  return time
}

/** Each asset record's time, as {@link getAssetTimeMs} read it. */
const timeOfRecord = new WeakMap<Asset, number | null>()

/** User-initiated gallery removal (placements cascade); file on disk untouched. */
export function removeAssetFromGallery(assetId: string): void {
  removeFailedImportAssets([assetId])
}

let hasAnyPlacementFor: Book | null = null
let hasAnyPlacement = false

/** Narrow boolean: any frame in the book has an assetId. */
export function getHasAnyPlacementSnapshot(): boolean {
  const book = state.book
  if (hasAnyPlacementFor !== book) {
    hasAnyPlacement = bookHasAnyPlacement(book)
    hasAnyPlacementFor = book
  }
  return hasAnyPlacement
}

/**
 * Gallery-ordered aspects; referentially stable while gallery identity and
 * sessionMeta map identity are unchanged.
 */
export function getGalleryAspectsSnapshot(): readonly number[] {
  const gallery = state.book.gallery
  const meta = state.sessionMeta
  if (galleryAspectsFor === gallery && galleryAspectsMeta === meta) {
    return galleryAspectsSnapshot
  }
  const next = gallery.map((id) => meta.get(id)?.aspect ?? DEFAULT_ASPECT)
  galleryAspectsSnapshot = next
  galleryAspectsFor = gallery
  galleryAspectsMeta = meta
  return galleryAspectsSnapshot
}

/**
 * Gallery-ordered thumbnail labels; referentially stable while gallery
 * identity and sessionMeta map identity are unchanged.
 */
export function getGalleryDisplayNamesSnapshot(): readonly string[] {
  const gallery = state.book.gallery
  const meta = state.sessionMeta
  if (galleryNamesFor === gallery && galleryNamesMeta === meta) {
    return galleryNamesSnapshot
  }
  galleryNamesSnapshot = gallery.map((id) => getAssetDisplayName(id))
  galleryNamesFor = gallery
  galleryNamesMeta = meta
  return galleryNamesSnapshot
}

/** The library's custom print profiles (Spec D6: before the book snapshot). */
let printProfiles: readonly PrintProfile[] = []

export function getBookPrintProfiles(): readonly PrintProfile[] {
  return printProfiles
}

/**
 * The print profiles store publishes its list here; when the book's DPI
 * gates change, every spread repaints its low-res marks.
 */
export function setBookPrintProfiles(next: readonly PrintProfile[]): void {
  if (next === printProfiles) {
    return
  }
  const before = bookDpiThresholds(state.book, printProfiles)
  printProfiles = next
  const after = bookDpiThresholds(state.book, printProfiles)
  if (before.warn === after.warn && before.min === after.min) {
    return
  }
  const ids = [...paintSources(state.book).keys()]
  bulkRepaint = ids.length > BULK_REPAINT_SPREADS
  for (const id of ids) {
    paintCache.delete(id)
    notifySpread(id)
  }
  emit()
}

export function getBookStoreSnapshot(): BookStoreState {
  return state
}

/** Photo-pool keys: import, relink and hash patches change only these. */
const PHOTO_POOL_KEYS: ReadonlySet<string> = new Set(['gallery', 'assets'])
let layoutBook: Book = state.book

function sameOutsidePhotoPool(a: Book, b: Book): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const key of keys) {
    if (
      !PHOTO_POOL_KEYS.has(key) &&
      !Object.is(a[key as keyof Book], b[key as keyof Book])
    ) {
      return false
    }
  }
  return true
}

/**
 * The book for readers of layout fields only (spreads, parents, settings,
 * grid, cover…). Keeps its identity across publishes that change nothing
 * but `gallery` / `assets`, so the layout inspector does not re-render on
 * every import chunk (QA-4 LoAF). Its `gallery` / `assets` may be stale:
 * readers of those use {@link getBookStoreSnapshot}.
 */
export function getLayoutBookSnapshot(): Book {
  if (!sameOutsidePhotoPool(layoutBook, state.book)) {
    layoutBook = state.book
  }
  return layoutBook
}

/**
 * Highest `<n>` of a minted `asset-<n>-…` id anywhere in `book` (assets,
 * gallery, frames, cover, endpapers, masters): frame references need no
 * asset record, so the whole document is read. Runs once per book load.
 */
function maxMintedAssetSeq(book: Book): number {
  // `"asset-<n>-` as a JSON string value or key. Built per call so per-test
  // mutant switching reaches it (a module constant is built once).
  const mintedId = /"asset-(\d+)-/g
  let max = 0
  for (const match of JSON.stringify(book).matchAll(mintedId)) {
    max = Math.max(max, Number(match[1]))
  }
  return max
}

/**
 * Mint an asset id no record or reference in the open book has: the counter
 * starts past the loaded book's highest id (see `resetBookStore`).
 */
export function mintAssetId(fileName: string): string {
  assetSeq += 1
  const safe = fileName.replace(/[^\w.-]+/g, '_').slice(0, 48)
  return `asset-${String(assetSeq)}-${safe}`
}

const assetRemovalListeners = new Set<(assetIds: readonly string[]) => void>()

/** Assets leaving the session (gallery removal, failed import); not reset. */
export function subscribeAssetRemovals(
  listener: (assetIds: readonly string[]) => void,
): () => void {
  assetRemovalListeners.add(listener)
  return () => {
    assetRemovalListeners.delete(listener)
  }
}

/**
 * Drop a failed import everywhere: still-pending queues, or flushed gallery
 * (cascading placements), plus session meta. Marks the id so a late hash
 * `patchAssetRecord` cannot recreate a record.
 */
export function removeFailedImportAsset(assetId: string): void {
  removeFailedImportAssets([assetId])
}

/**
 * Batch variant of {@link removeFailedImportAsset}: one gallery op and one
 * store emit. Used when Change photo folder clears a full prior root.
 */
export function removeFailedImportAssets(assetIds: readonly string[]): void {
  const unique = [...new Set(assetIds)]
  if (unique.length === 0) {
    return
  }
  const remove = new Set(unique)
  for (const assetId of unique) {
    droppedImportIds.add(assetId)
    pendingMeta.delete(assetId)
    pendingAssetRecords.delete(assetId)
    pendingAssetPatches.delete(assetId)
  }
  pendingGalleryIds = pendingGalleryIds.filter((id) => !remove.has(id))

  const inBook = unique.some(
    (assetId) =>
      state.book.gallery.includes(assetId) || assetId in state.book.assets,
  )
  if (inBook) {
    // the app's own clean-up: the files are not the user's removals
    dispatchBookOp({
      type: 'removeManyFromGallery',
      assetIds: unique,
      keepOut: false,
    })
  }

  let metaChanged = false
  const nextMeta = new Map(state.sessionMeta)
  for (const assetId of unique) {
    if (nextMeta.delete(assetId)) {
      metaChanged = true
    }
  }
  if (metaChanged) {
    const prev = state
    state = { ...state, sessionMeta: nextMeta }
    invalidateGalleryAspectsCache()
    notifyAffectedSpreads(prev, state)
    emit()
  }
  for (const listener of assetRemovalListeners) {
    listener(unique)
  }
}

/** Queue gallery append + optional placeholder meta; flushed in chunks per animation frame. */
export function enqueueGalleryAssets(
  entries: readonly {
    assetId: string
    meta?: AssetSessionMeta
    asset?: Asset
  }[],
): void {
  for (const entry of entries) {
    droppedImportIds.delete(entry.assetId)
    pendingGalleryIds.push(entry.assetId)
    const earlyPatch = pendingAssetPatches.get(entry.assetId)
    if (earlyPatch !== undefined) {
      pendingAssetPatches.delete(entry.assetId)
    }
    if (entry.asset) {
      pendingAssetRecords.set(
        entry.assetId,
        earlyPatch === undefined
          ? entry.asset
          : { ...entry.asset, ...earlyPatch },
      )
    } else if (earlyPatch !== undefined) {
      pendingAssetRecords.set(entry.assetId, earlyPatch)
    }
    if (entry.meta) {
      pendingMeta.set(entry.assetId, entry.meta)
    } else {
      pendingMeta.set(entry.assetId, {
        name: assetPathFileName(entry.asset) || entry.assetId,
        correctedWidth: 1,
        correctedHeight: 1,
        orientation: 1,
        aspect: 1,
      })
    }
  }
  scheduleFlush()
}

/**
 * Drain pending gallery id chunks (list-first enqueue) before callers snapshot
 * `book.gallery` — e.g. folder-rescan priority planning. Yields between chunks
 * so large folders stay interruptible. Cancels any scheduled rAF/watchdog flush
 * so a deferred callback cannot race this drain.
 */
export async function awaitPendingGalleryFlush(
  yieldBetweenChunks: () => Promise<void>,
): Promise<void> {
  flushScheduled = false
  clearTimeout(flushWatchdogTimer)
  flushWatchdogTimer = undefined
  while (pendingGalleryIds.length > 0) {
    flushPendingGalleryAndMeta()
    if (pendingGalleryIds.length > 0) {
      await yieldBetweenChunks()
    }
  }
  // The cancel above also dropped the flush of meta-only writes queued for
  // ids already in the gallery (e.g. a restore's manifest dims): re-arm it,
  // or they wait for an unrelated write that may never come.
  if (pendingMeta.size > 0) {
    scheduleFlush()
  }
  // Callers snapshot `book` next (a new book's save): no patch may wait.
  settleAssetPatches()
}

export function setAssetSessionMeta(
  assetId: string,
  meta: AssetSessionMeta,
): void {
  pendingMeta.set(assetId, meta)
  scheduleFlush()
}

/** Latest session meta: a queued write wins over the flushed state. */
export function getLatestAssetSessionMeta(
  assetId: string,
): AssetSessionMeta | undefined {
  return pendingMeta.get(assetId) ?? state.sessionMeta.get(assetId)
}

export function setImportRunning(running: boolean, expectedCount = 0): void {
  if (
    state.importRunning === running &&
    state.importExpectedCount === expectedCount
  ) {
    return
  }
  const prev = state
  state = {
    ...state,
    importRunning: running,
    importExpectedCount: running ? expectedCount : 0,
  }
  setDecodeImportActive(running)
  notifyAffectedSpreads(prev, state)
  if (!running) {
    // Import ended: deliver any coalesced hash-patch emit before the gallery
    // notify so subscribers see the final asset map in the same turn.
    flushScheduledEmit()
  }
  emitGallery()
}

export interface HistoryAvailability {
  canUndo: boolean
  canRedo: boolean
  undoLabel: string | null
  redoLabel: string | null
}

let history: History = EMPTY_HISTORY
let historySnapshot: HistoryAvailability = {
  canUndo: false,
  canRedo: false,
  undoLabel: null,
  redoLabel: null,
}
const historyListeners = new Set<Listener>()
const newestStepListeners = new Set<Listener>()

/**
 * The book's newest step, as an opaque token: the pre-step snapshot, which is
 * a new object per recorded step and stays the same while ops coalesce into it.
 */
export type BookStep = object

function newestOf(of: History): BookStep | null {
  return of.past[of.past.length - 1] ?? null
}

/**
 * Custom shops saved (`refreshPrintProfile`) while the history holds steps, by
 * id. The refresh is not a step, so a snapshot that undo / redo puts back gets
 * the saved shop again; the snapshots stay as they are (they are step tokens).
 */
const savedShops = new Map<string, PrintProfile>()

function withSavedShop(book: Book): Book {
  const id = book.printProfile?.id
  const saved = id === undefined ? undefined : savedShops.get(id)
  return saved === undefined ? book : refreshPrintProfile(book, saved)
}

function setHistory(next: History): void {
  const wasNewest = newestOf(history)
  history = next
  if (next.past.length === 0 && next.future.length === 0) {
    savedShops.clear()
  }
  if (newestOf(next) !== wasNewest) {
    for (const listener of [...newestStepListeners]) listener()
  }
  const avail = {
    canUndo: canUndo(next),
    canRedo: canRedo(next),
    undoLabel: undoLabel(next),
    redoLabel: redoLabel(next),
  }
  // A null label is exactly "nothing to undo / redo", so labels cover availability.
  if (
    avail.undoLabel === historySnapshot.undoLabel &&
    avail.redoLabel === historySnapshot.redoLabel
  ) {
    return
  }
  historySnapshot = avail
  for (const listener of historyListeners) {
    listener()
  }
}

export function subscribeHistory(listener: Listener): () => void {
  historyListeners.add(listener)
  return () => {
    historyListeners.delete(listener)
  }
}

export function getHistorySnapshot(): HistoryAvailability {
  return historySnapshot
}

/** The step Undo would take back now (null: nothing to undo). */
export function newestStep(): BookStep | null {
  return newestOf(history)
}

/** Called when the newest step becomes another one (a new step, an undo, a redo, an emptied history). */
export function subscribeNewestStep(listener: Listener): () => void {
  newestStepListeners.add(listener)
  return () => {
    newestStepListeners.delete(listener)
  }
}

/**
 * Take back `step` only while it is still the newest one; false (and nothing
 * changes) once it was undone or another step came after it.
 */
export function undoStepIfNewest(step: BookStep): boolean {
  if (newestOf(history) !== step) return false
  undoBook()
  return true
}

function publishBook(book: Book): void {
  const prev = state
  state = { ...state, book }
  if (book.gallery !== prev.book.gallery) {
    invalidateGalleryAspectsCache()
  }
  notifyAffectedSpreads(prev, state)
  if (book.gallery !== prev.book.gallery) {
    emitGallery()
  } else {
    emit()
  }
}

function moveHistory(move: HistoryMove | null): void {
  if (move === null) {
    return
  }
  // an undo or a redo goes before a running read's next step
  markEdit()
  // The restored book starts from the patched assets (emit below).
  applyWaitingAssetPatches()
  const book: Book = {
    ...state.book,
    spreads: move.snapshot.spreads,
    layoutGrid: move.snapshot.layoutGrid,
    cover: move.snapshot.cover,
    settings: move.snapshot.settings,
    endpapers: move.snapshot.endpapers,
    frameStyles: move.snapshot.frameStyles,
  }
  if (move.snapshot.title === undefined) {
    delete book.title
  } else {
    book.title = move.snapshot.title
  }
  // Parents are immutable, so restoring the array restores items and grids.
  if (move.snapshot.parents === undefined) {
    delete book.parents
  } else {
    book.parents = move.snapshot.parents
  }
  if (move.snapshot.defaultParentId === undefined) {
    delete book.defaultParentId
  } else {
    book.defaultParentId = move.snapshot.defaultParentId
  }
  if (move.snapshot.pageNumbering === undefined) {
    delete book.pageNumbering
  } else {
    book.pageNumbering = move.snapshot.pageNumbering
  }
  if (move.snapshot.printProfile === undefined) {
    delete book.printProfile
  } else {
    book.printProfile = move.snapshot.printProfile
  }
  setHistory(move.history)
  // Snapshots keep no gallery: a photo removed since the step was recorded
  // comes back as an empty frame, cover panel or endpaper (one book scan).
  publishBook(withSavedShop(dropDeadAssetRefs(book).book))
}

/** Step back one layout/title edit. No-op when there is nothing to undo. */
export function undoBook(): void {
  moveHistory(undoStep(history, snapshotOf(state.book)))
}

/** Step forward one undone edit. No-op when there is nothing to redo. */
export function redoBook(): void {
  moveHistory(redoStep(history, snapshotOf(state.book)))
}

/**
 * Take back the newest step if it still carries `key` (an empty new text
 * frame): the book returns to its snapshot and nothing lands in redo.
 */
export function discardStep(key: string): boolean {
  const move = dropStep(history, key)
  moveHistory(move)
  return move !== null
}

/**
 * `historyKey` replaces the op's own coalesce key: ops sharing it, with
 * nothing recorded in between, are one step (an edit session). `label` names
 * a new step (default: the op's own label).
 */
export function dispatchBookOp(
  op: BookOp,
  historyKey?: string,
  label?: string,
): void {
  if (
    op.type === 'refreshPrintProfile' &&
    (canUndo(history) || canRedo(history))
  ) {
    // Also while the book is on another shop: undo may bring this one back.
    savedShops.set(op.profile.id, op.profile)
  }
  // An op applies to the patched assets; its publish emits them too.
  applyWaitingAssetPatches()
  const book = applyBookOp(state.book, op)
  if (book === state.book) {
    return
  }
  const prev = state
  if (isUndoableOp(op)) {
    // the person's edit goes before a running read's next step
    markEdit()
    setHistory(
      recordStep(
        history,
        snapshotOf(prev.book),
        historyKey ?? coalesceKey(op),
        undefined,
        label ?? opLabel(op),
      ),
    )
  } else if (book.spreads !== prev.book.spreads && clearsHistory(op)) {
    // Gallery removal also unplaced frames: older snapshots would reference
    // assets that are gone.
    setHistory(EMPTY_HISTORY)
  }
  publishBook(book)
  if (op.type === 'applyTemplate') {
    const removed = removedPlacementCount(prev.book, book, op.spreadId)
    if (removed > 0) {
      setEditorStatus(unplacedFromSpreadStatus(removed))
    }
  }
}

/**
 * Apply `op` as a change nothing can undo (a new book's own fill): the book
 * is published and the history is emptied, so no older step can drop it.
 */
export function applyBookOpWithoutHistory(op: BookOp): void {
  applyWaitingAssetPatches()
  const book = applyBookOp(state.book, op)
  if (book === state.book) {
    return
  }
  setHistory(EMPTY_HISTORY)
  publishBook(book)
}

function removedPlacementCount(
  before: Book,
  after: Book,
  spreadId: string,
): number {
  const prevSpread = before.spreads.find((spread) => spread.id === spreadId)
  const nextSpread = after.spreads.find((spread) => spread.id === spreadId)
  if (prevSpread === undefined || nextSpread === undefined) {
    return 0
  }
  let removed = 0
  for (
    let index = nextSpread.frames.length;
    index < prevSpread.frames.length;
    index += 1
  ) {
    if (prevSpread.frames[index]?.assetId !== undefined) {
      removed += 1
    }
  }
  return removed
}

/** Replace the in-memory book with the painter fixture (fixture builds only). */
export function loadPainterFixture(): void {
  if (import.meta.env.DEV || import.meta.env.VITE_TEST_FIXTURES === '1') {
    void import('../testFixtures/loadPainterFixture').then((m) => {
      m.loadPainterFixture()
    })
  }
}

export function subscribeSpread(
  spreadId: string,
  listener: Listener,
): () => void {
  const existing = spreadListeners.get(spreadId)
  const set = existing ?? new Set<Listener>()
  if (existing === undefined) {
    spreadListeners.set(spreadId, set)
  }
  set.add(listener)
  return () => {
    set.delete(listener)
    if (set.size === 0) {
      spreadListeners.delete(spreadId)
    }
  }
}

/** Decoded pixel size; the 1×1 enqueue placeholder counts as unknown. */
function sessionPixelSize(
  meta: AssetSessionMeta | undefined,
): { widthPx: number; heightPx: number } | undefined {
  if (
    meta === undefined ||
    (meta.correctedWidth <= 1 && meta.correctedHeight <= 1)
  ) {
    return undefined
  }
  return { widthPx: meta.correctedWidth, heightPx: meta.correctedHeight }
}

export function getSpreadPaintSnapshot(
  spreadId: string,
): SpreadPaintSnapshot | undefined {
  const cached = paintCache.get(spreadId)
  if (cached !== undefined) {
    return cached
  }
  const urls = state.previewUrls
  const meta = state.sessionMeta
  const resolved = resolveSpread(state.book, spreadId, {
    getAspectRatio: (assetId) => meta.get(assetId)?.aspect ?? 1,
    getPixelSize: (assetId) => sessionPixelSize(meta.get(assetId)),
    printProfiles,
  })
  if (resolved === undefined) {
    return undefined
  }
  const next: SpreadPaintSnapshot = {
    resolved,
    previewUrlFor: (assetId) => urls.get(assetId),
  }
  paintCache.set(spreadId, next)
  return next
}

let spreadIdsSnapshot: readonly string[] = []
let spreadIdsFor: Book['spreads'] | null = null

/** Photo frames on the spread with no asset placed (text frames hold none). */
export function getSpreadEmptyFrameCount(spreadId: string): number {
  const spread = state.book.spreads.find((item) => item.id === spreadId)
  return (
    spread?.frames.filter(
      (frame) => frame.kind !== 'text' && frame.assetId === undefined,
    ).length ?? 0
  )
}

export function getSpreadTemplateId(spreadId: string): string | null {
  const spread = state.book.spreads.find((item) => item.id === spreadId)
  return spread?.templateId ?? null
}

export function getSpreadIdsSnapshot(): readonly string[] {
  const spreads = state.book.spreads
  if (spreadIdsFor === spreads) {
    return spreadIdsSnapshot
  }
  spreadIdsSnapshot = spreads.map((spread) => spread.id)
  spreadIdsFor = spreads
  return spreadIdsSnapshot
}

/** What an id paints from: the spread (or parent view), its parent and index. */
interface PaintSource {
  spread: Spread
  parent: ParentSpread | undefined
  index: number
}

const paintSourcesByBook = new WeakMap<Book, ReadonlyMap<string, PaintSource>>()

/** Every paintable id of the book, built once per book object (O(spreads)). */
function paintSources(book: Book): ReadonlyMap<string, PaintSource> {
  const cached = paintSourcesByBook.get(book)
  if (cached !== undefined) {
    return cached
  }
  const sources = new Map<string, PaintSource>()
  // A parent paints as itself on the Masters canvas and list; a spread with
  // the same id wins, as in `editableSpread`.
  for (const parent of book.parents ?? []) {
    sources.set(parent.id, {
      spread: parentAsSpread(parent),
      parent: undefined,
      index: PARENT_SPREAD_INDEX,
    })
  }
  book.spreads.forEach((spread, index) => {
    sources.set(spread.id, {
      spread,
      parent: spreadParent(book, spread),
      index,
    })
  })
  paintSourcesByBook.set(book, sources)
  return sources
}

/** Inputs every spread paints with; when all are the same object, keys match. */
function sharedPaintInputsSame(
  prev: BookStoreState,
  next: BookStoreState,
): boolean {
  return (
    prev.sessionMeta === next.sessionMeta &&
    prev.previewUrls === next.previewUrls &&
    prev.book.settings === next.book.settings &&
    prev.book.frameStyles === next.book.frameStyles &&
    prev.book.assets === next.book.assets &&
    prev.book.pageNumbering === next.book.pageNumbering &&
    prev.book.printProfile === next.book.printProfile &&
    prev.book.spreads.length === next.book.spreads.length
  )
}

/** Shared paint inputs one source reads (its own objects compare by identity). */
function paintInputKey(
  book: Book,
  { spread, parent }: PaintSource,
  sessionMeta: BookStoreState['sessionMeta'],
  previewUrls: BookStoreState['previewUrls'],
): string {
  const { trim, bleedMm, safeMarginMm } = book.settings
  let key = `${String(book.spreads.length)}:${String(trim.widthMm)}:${String(trim.heightMm)}:${String(bleedMm)}:${String(safeMarginMm)}`
  key += `:${book.settings.pageColor ?? ''}`
  // Low-res marks follow the book profile's DPI gates.
  const dpi = bookDpiThresholds(book, printProfiles)
  key += `:${String(dpi.warn)}:${String(dpi.min)}`
  // The book numbering reads only on spreads whose parent prints folios.
  if (parent?.pageNumbers !== undefined) {
    key += `:${JSON.stringify(book.pageNumbering ?? null)}`
  }
  // Parent-layer frames paint on the spread too (their photos need previews).
  const layers = [
    parent?.frames ?? [],
    spread.parentOverrides?.frames ?? [],
    spread.frames,
  ]
  for (const frames of layers) {
    key += '/'
    for (const frame of frames) {
      if (frame.frameStyleId !== undefined) {
        key += `#${JSON.stringify(book.frameStyles[frame.frameStyleId] ?? null)}`
      }
      const assetId = frame.assetId
      if (assetId === undefined) {
        key += '|'
        continue
      }
      const aspect = sessionMeta.get(assetId)?.aspect ?? 1
      const url = previewUrls.get(assetId) ?? ''
      const asset = book.assets[assetId]
      const size = sessionPixelSize(sessionMeta.get(assetId))
      key += `|${assetId}:${String(aspect)}:${url}:${String(size?.widthPx ?? asset?.widthPx)}x${String(size?.heightPx ?? asset?.heightPx)}`
    }
  }
  return key
}

/** Parent frames the spread paints (hidden and copied ids never do). */
function paintedParentFrames(book: Book, spread: Spread): Frame[] {
  return resolveParentFrames(book, spread).flatMap(({ frame, layer }) =>
    layer === 'parent' ? [frame] : [],
  )
}

/**
 * Same parent frames and page-number items painted; a parent edit on an item
 * the spread hides or copies keeps it quiet.
 */
function sameParentPaint(
  prevBook: Book,
  nextBook: Book,
  before: PaintSource,
  after: PaintSource,
): boolean {
  if (before.parent?.pageNumbers !== after.parent?.pageNumbers) {
    return false
  }
  if (before.parent?.frames === after.parent?.frames) {
    return true
  }
  const was = paintedParentFrames(prevBook, before.spread)
  const now = paintedParentFrames(nextBook, after.spread)
  return was.length === now.length && was.every((frame, i) => frame === now[i])
}

function notifySpread(spreadId: string): void {
  const set = spreadListeners.get(spreadId)
  if (set === undefined) {
    return
  }
  for (const listener of set) {
    listener()
  }
}

/**
 * Parents are immutable, so the parent object is its revision: a parent edit
 * repaints only the parent and the spreads using it. Spreads paint the parent
 * frames and folios only, so a parent guide edit (or a grid edit on a parent
 * without page numbers) leaves them quiet (the grid overlay subscribes on its
 * own).
 */
function paintChanged(
  prev: BookStoreState,
  next: BookStoreState,
  before: PaintSource | undefined,
  after: PaintSource | undefined,
  sharedSame: boolean,
): boolean {
  if (before === undefined || after === undefined) {
    return true
  }
  return (
    before.spread !== after.spread ||
    !sameParentPaint(prev.book, next.book, before, after) ||
    before.index !== after.index ||
    (!sharedSame &&
      paintInputKey(prev.book, before, prev.sessionMeta, prev.previewUrls) !==
        paintInputKey(next.book, after, next.sessionMeta, next.previewUrls))
  )
}

function notifyAffectedSpreads(
  prev: BookStoreState,
  next: BookStoreState,
): void {
  const before = paintSources(prev.book)
  const after = paintSources(next.book)
  const sharedSame = sharedPaintInputsSame(prev, next)
  const changed = [...new Set([...before.keys(), ...after.keys()])].filter(
    (id) => paintChanged(prev, next, before.get(id), after.get(id), sharedSame),
  )
  bulkRepaint = changed.length > BULK_REPAINT_SPREADS
  for (const id of changed) {
    paintCache.delete(id)
    notifySpread(id)
  }
}

/**
 * True when the last publish repainted more than `BULK_REPAINT_SPREADS`
 * spreads (a master edit re-aligning its users): views defer that repaint to
 * a yielding render so the edit's own task stays short.
 */
export function isBulkRepaint(): boolean {
  return bulkRepaint
}

/**
 * Replace the book store's state immediately. Book open / switch / close go
 * through `resetOpenBookState` (`session/openBookState.ts`), which also
 * resets the other per-book stores; call this directly only in tests.
 */
export function resetBookStore(next?: BookStoreInit): void {
  const prev = state
  state = next
    ? {
        book: next.book,
        sessionMeta: next.sessionMeta,
        previewUrls: next.previewUrls ?? new Map(),
        importRunning: next.importRunning,
        importExpectedCount: next.importExpectedCount,
      }
    : {
        book: createSessionBook(),
        sessionMeta: new Map(),
        previewUrls: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      }
  setDecodeImportActive(state.importRunning)
  setHistory(EMPTY_HISTORY)
  pendingGalleryIds = []
  pendingMeta = new Map()
  flushScale = 1
  pendingAssetRecords = new Map()
  pendingAssetPatches = new Map()
  // Patches of the book left behind never land in the next one.
  waitingAssetPatches.clear()
  droppedImportIds.clear()
  flushScheduled = false
  cancelScheduledEmit()
  clearTimeout(poolCatchUpTimer)
  poolCatchUpTimer = undefined
  clearTimeout(flushWatchdogTimer)
  flushWatchdogTimer = undefined
  clearTimeout(quietFlushTimer)
  quietFlushTimer = undefined
  placementCountsFor = null
  bookUsedSyncedFor = null
  hasAnyPlacementFor = null
  // Never lower: a minted id must not repeat one this book (or a book left
  // earlier in this page, whose Files `assetSources` may still hold) has.
  assetSeq = Math.max(assetSeq, maxMintedAssetSeq(state.book))
  paintCache.clear()
  spreadIdsFor = null
  invalidateGalleryAspectsCache()
  notifyAffectedSpreads(prev, state)
  emit()
}
