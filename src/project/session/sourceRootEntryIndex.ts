import type { ScannedEntry } from '../../assets'
import type { StorageFailure, StorageResult } from '../types'
import { createSourceRootEntryIndexIdb, type SessionIdb } from './idb'

/** Current folder-manifest schema version stored in IDB. */
export const FOLDER_MANIFEST_VERSION = 1

/** One folder entry: identity for cache keys + optional display dims. */
export interface FolderManifestEntry {
  byteSize: number
  mtimeMs: number
  width?: number
  height?: number
  orientation?: number
  /** Import decode failed for this size+mtime; kept out of the gallery. */
  decodeFailed?: true
}

/**
 * Persisted per-source-root folder manifest (path → size/mtime + optional dims).
 * Formerly “entry index”; name kept for call-site stability.
 */
export interface SourceRootEntryIndex {
  version: number
  entries: Record<string, FolderManifestEntry>
}

export interface EntryIndexDiff {
  newPaths: readonly string[]
  changedPaths: readonly string[]
  unchangedPaths: readonly string[]
  removedPaths: readonly string[]
}

export interface SourceRootEntryIndexOptions {
  entryIndexIdb?: SessionIdb
}

/** Yield cadence when merging/writing large manifests (entries per turn). */
const MANIFEST_PERSIST_CHUNK = 256

function failure(code: StorageFailure['code']): StorageFailure {
  return { ok: false, code }
}

function success<T>(value: T): StorageResult<T> {
  return { ok: true, value }
}

function resolveIdb(options?: SourceRootEntryIndexOptions): SessionIdb {
  return options?.entryIndexIdb ?? createSourceRootEntryIndexIdb()
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function parseOrientation(value: unknown): number | undefined {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 8
  ) {
    return undefined
  }
  return value
}

function parseEntry(meta: unknown): FolderManifestEntry | null {
  if (typeof meta !== 'object' || meta === null) {
    return null
  }
  const row = meta as {
    byteSize?: unknown
    mtimeMs?: unknown
    width?: unknown
    height?: unknown
    orientation?: unknown
    decodeFailed?: unknown
  }
  if (!isFiniteNumber(row.byteSize) || !isFiniteNumber(row.mtimeMs)) {
    return null
  }
  const entry: FolderManifestEntry = {
    byteSize: row.byteSize,
    mtimeMs: row.mtimeMs,
  }
  if (isPositiveInt(row.width) && isPositiveInt(row.height)) {
    entry.width = row.width
    entry.height = row.height
  }
  const orientation = parseOrientation(row.orientation)
  if (orientation !== undefined) {
    entry.orientation = orientation
  }
  if (row.decodeFailed === true) {
    entry.decodeFailed = true
  }
  return entry
}

/**
 * Parse stored IDB value. Corrupt or unsupported version → null (rebuild).
 * Legacy `{ entries }` without `version` is accepted as v1.
 */
export function parseFolderManifest(
  value: unknown,
): SourceRootEntryIndex | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }
  const record = value as { version?: unknown; entries?: unknown }
  if (
    record.version !== undefined &&
    record.version !== FOLDER_MANIFEST_VERSION
  ) {
    return null
  }
  if (typeof record.entries !== 'object' || record.entries === null) {
    return null
  }
  const entries: SourceRootEntryIndex['entries'] = {}
  for (const [path, meta] of Object.entries(
    record.entries as Record<string, unknown>,
  )) {
    if (path === '') {
      continue
    }
    const entry = parseEntry(meta)
    if (entry === null) {
      continue
    }
    entries[path] = entry
  }
  return { version: FOLDER_MANIFEST_VERSION, entries }
}

/** Build a persistable manifest from a cheap scan (metadata only). */
export function entryIndexFromScanned(
  scanned: readonly ScannedEntry[],
  previous?: SourceRootEntryIndex | null,
): SourceRootEntryIndex {
  const prev = previous?.entries ?? {}
  const entries: SourceRootEntryIndex['entries'] = {}
  for (const entry of scanned) {
    const prior = prev[entry.relativePath]
    const next: FolderManifestEntry = {
      byteSize: entry.byteSize,
      mtimeMs: entry.mtimeMs,
    }
    if (prior?.byteSize === entry.byteSize && prior.mtimeMs === entry.mtimeMs) {
      copyUnchangedFacts(prior, next)
    }
    entries[entry.relativePath] = next
  }
  return { version: FOLDER_MANIFEST_VERSION, entries }
}

/**
 * Diff a prior manifest against a fresh cheap scan.
 * Callers MUST still always walk; this never substitutes for scanRoot.
 */
export function diffEntryIndex(
  previous: SourceRootEntryIndex | null,
  scanned: readonly ScannedEntry[],
): EntryIndexDiff {
  const prev = previous?.entries ?? {}
  const newPaths: string[] = []
  const changedPaths: string[] = []
  const unchangedPaths: string[] = []
  const seen = new Set<string>()

  for (const entry of scanned) {
    seen.add(entry.relativePath)
    const prior = prev[entry.relativePath]
    if (prior === undefined) {
      newPaths.push(entry.relativePath)
      continue
    }
    if (prior.byteSize !== entry.byteSize || prior.mtimeMs !== entry.mtimeMs) {
      changedPaths.push(entry.relativePath)
      continue
    }
    unchangedPaths.push(entry.relativePath)
  }

  const removedPaths = Object.keys(prev).filter((path) => !seen.has(path))
  return { newPaths, changedPaths, unchangedPaths, removedPaths }
}

/**
 * The stored record with patches not yet written applied on top, so a
 * reader never waits for (or misses) a deferred write.
 */
export async function getSourceRootEntryIndex(
  sourceRootId: string,
  options?: SourceRootEntryIndexOptions,
): Promise<StorageResult<SourceRootEntryIndex>> {
  const got = await readStoredManifest(sourceRootId, options)
  const pending = existingQueue(sourceRootId, options)?.pending
  if (pending === undefined || pending.size === 0) {
    return got
  }
  // Missing record → the one the deferred write will seed.
  const entries = got.ok ? got.value.entries : {}
  mergePatches(entries, [...pending.values()])
  return success({ version: FOLDER_MANIFEST_VERSION, entries })
}

async function readStoredManifest(
  sourceRootId: string,
  options?: SourceRootEntryIndexOptions,
): Promise<StorageResult<SourceRootEntryIndex>> {
  if (sourceRootId === '') {
    return failure('not-found')
  }
  try {
    const stored = await resolveIdb(options).get(sourceRootId)
    if (!stored.present) {
      return failure('not-found')
    }
    const parsed = parseFolderManifest(stored.value)
    if (parsed === null) {
      return failure('not-found')
    }
    return success(parsed)
  } catch {
    return failure('not-found')
  }
}

export async function putSourceRootEntryIndex(
  sourceRootId: string,
  index: SourceRootEntryIndex,
  options?: SourceRootEntryIndexOptions,
): Promise<StorageResult<void>> {
  if (sourceRootId === '') {
    return failure('not-found')
  }
  try {
    const payload: SourceRootEntryIndex = {
      version: FOLDER_MANIFEST_VERSION,
      entries: index.entries,
    }
    await resolveIdb(options).set(sourceRootId, payload)
    return success(undefined)
  } catch {
    return failure('not-found')
  }
}

/**
 * Forget a folder's record. Its unwritten patches are dropped (so a
 * deferred write cannot seed it again) and the delete waits for any
 * write in flight.
 */
export function clearSourceRootEntryIndex(
  sourceRootId: string,
  options?: SourceRootEntryIndexOptions,
): Promise<StorageResult<void>> {
  const queue = existingQueue(sourceRootId, options)
  if (queue === undefined) {
    return deleteStoredManifest(sourceRootId, options)
  }
  const { waiters } = takePending(queue)
  for (const resolve of waiters) {
    resolve(success(undefined))
  }
  return runSerialized(queue, () => deleteStoredManifest(sourceRootId, options))
}

async function deleteStoredManifest(
  sourceRootId: string,
  options?: SourceRootEntryIndexOptions,
): Promise<StorageResult<void>> {
  if (sourceRootId === '') {
    return failure('not-found')
  }
  try {
    const idb = resolveIdb(options)
    const stored = await idb.get(sourceRootId)
    if (!stored.present) {
      return failure('not-found')
    }
    await idb.del(sourceRootId)
    return success(undefined)
  } catch {
    return failure('not-found')
  }
}

export type YieldFn = () => Promise<void>

/**
 * Merge scan + prior dims into a manifest, yielding every
 * MANIFEST_PERSIST_CHUNK entries so large folders stay interruptible.
 */
async function buildManifestFromScannedChunked(
  scanned: readonly ScannedEntry[],
  previous: SourceRootEntryIndex | null,
  yieldFn: YieldFn,
): Promise<SourceRootEntryIndex> {
  const prev = previous?.entries ?? {}
  const entries: SourceRootEntryIndex['entries'] = {}
  let index = 0
  for (const entry of scanned) {
    if (index > 0 && index % MANIFEST_PERSIST_CHUNK === 0) {
      await yieldFn()
    }
    index += 1
    const prior = prev[entry.relativePath]
    const next: FolderManifestEntry = {
      byteSize: entry.byteSize,
      mtimeMs: entry.mtimeMs,
    }
    if (prior?.byteSize === entry.byteSize && prior.mtimeMs === entry.mtimeMs) {
      copyUnchangedFacts(prior, next)
    }
    entries[entry.relativePath] = next
  }
  return { version: FOLDER_MANIFEST_VERSION, entries }
}

/** Same size+mtime: keep the decode-failed flag and complete dims. */
function copyUnchangedFacts(
  prior: FolderManifestEntry,
  next: FolderManifestEntry,
): void {
  if (prior.decodeFailed === true) {
    next.decodeFailed = true
  }
  const width = prior.width
  const height = prior.height
  if (width === undefined || height === undefined) {
    return
  }
  next.width = width
  next.height = height
  const orientation = prior.orientation
  if (orientation === undefined) {
    return
  }
  next.orientation = orientation
}

/** One decoded-dims patch for a folder-manifest entry. */
export interface ManifestDimensionsPatch {
  relativePath: string
  byteSize: number
  mtimeMs: number
  width: number
  height: number
  orientation: number
}

/** Identity of a folder-manifest entry whose import decode failed. */
export interface ManifestEntryIdentity {
  relativePath: string
  byteSize: number
  mtimeMs: number
}

type ManifestEntryPatch =
  ManifestDimensionsPatch | (ManifestEntryIdentity & { decodeFailed: true })

/**
 * Patches wait this long (ms) before one read-merge-write of the whole
 * record, so a big read copies it every few seconds, not per batch.
 */
export const PATCH_FLUSH_INTERVAL_MS = 3_000
/** Upper bound (ms) a due flush may then wait for the main thread. */
const PATCH_FLUSH_IDLE_TIMEOUT_MS = 500

/**
 * Per-root write queue: decode patches coalesce in `pending` (latest per
 * path) and every read-merge-write (flush or walk persist) runs on `tail`,
 * so at most one is in flight and none reads a stale manifest.
 */
interface RootWriteQueue {
  sourceRootId: string
  options: SourceRootEntryIndexOptions | undefined
  pending: Map<string, ManifestEntryPatch>
  waiters: ((result: StorageResult<void>) => void)[]
  tail: Promise<void>
  cancelTimer: (() => void) | null
  /** The pending flush runs on the next idle (a decode-failed mark waits). */
  timerPrompt: boolean
}

/** Queues keyed by IDB handle (default IDB shares one key), then root id. */
const DEFAULT_IDB_KEY = {}
const writeQueues = new WeakMap<object, Map<string, RootWriteQueue>>()
/** Every queue of every IDB (page hide writes them all). */
const allQueues = new Set<RootWriteQueue>()

function idbKeyOf(options: SourceRootEntryIndexOptions | undefined): object {
  return options?.entryIndexIdb ?? DEFAULT_IDB_KEY
}

function existingQueue(
  sourceRootId: string,
  options: SourceRootEntryIndexOptions | undefined,
): RootWriteQueue | undefined {
  return writeQueues.get(idbKeyOf(options))?.get(sourceRootId)
}

function rootWriteQueue(
  sourceRootId: string,
  options: SourceRootEntryIndexOptions | undefined,
): RootWriteQueue {
  const idbKey = idbKeyOf(options)
  let roots = writeQueues.get(idbKey)
  if (roots === undefined) {
    roots = new Map()
    writeQueues.set(idbKey, roots)
  }
  let queue = roots.get(sourceRootId)
  if (queue === undefined) {
    queue = {
      sourceRootId,
      options,
      pending: new Map(),
      waiters: [],
      tail: Promise.resolve(),
      cancelTimer: null,
      timerPrompt: false,
    }
    roots.set(sourceRootId, queue)
    allQueues.add(queue)
  }
  return queue
}

function runSerialized<T>(
  queue: RootWriteQueue,
  op: () => Promise<T>,
): Promise<T> {
  const run = queue.tail.then(op)
  queue.tail = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

function scheduleIdle(run: () => void): () => void {
  if (typeof globalThis.requestIdleCallback === 'function') {
    const handle = globalThis.requestIdleCallback(run, {
      timeout: PATCH_FLUSH_IDLE_TIMEOUT_MS,
    })
    return () => {
      globalThis.cancelIdleCallback(handle)
    }
  }
  const handle = setTimeout(run, 0)
  return () => {
    clearTimeout(handle)
  }
}

/** Run after PATCH_FLUSH_INTERVAL_MS, then on idle (≤ 500 ms more). */
function scheduleDeferred(run: () => void): () => void {
  let cancelIdle: (() => void) | null = null
  const handle = setTimeout(() => {
    cancelIdle = scheduleIdle(run)
  }, PATCH_FLUSH_INTERVAL_MS)
  return () => {
    clearTimeout(handle)
    cancelIdle?.()
  }
}

/** Take pending patches + their waiters and cancel any timed flush. */
function takePending(queue: RootWriteQueue): {
  patches: ManifestEntryPatch[]
  waiters: ((result: StorageResult<void>) => void)[]
} {
  queue.cancelTimer?.()
  queue.cancelTimer = null
  queue.timerPrompt = false
  const patches = [...queue.pending.values()]
  const waiters = queue.waiters
  queue.pending = new Map()
  queue.waiters = []
  return { patches, waiters }
}

/** Apply patches whose size+mtime match (or whose path is new). */
function mergePatches(
  entries: SourceRootEntryIndex['entries'],
  patches: readonly ManifestEntryPatch[],
): void {
  for (const patch of patches) {
    const prior = entries[patch.relativePath]
    if (
      prior !== undefined &&
      (prior.byteSize !== patch.byteSize || prior.mtimeMs !== patch.mtimeMs)
    ) {
      continue
    }
    entries[patch.relativePath] =
      'decodeFailed' in patch
        ? {
            byteSize: patch.byteSize,
            mtimeMs: patch.mtimeMs,
            decodeFailed: patch.decodeFailed,
          }
        : {
            byteSize: patch.byteSize,
            mtimeMs: patch.mtimeMs,
            width: patch.width,
            height: patch.height,
            orientation: patch.orientation,
          }
  }
}

async function flushPatches(
  sourceRootId: string,
  queue: RootWriteQueue,
): Promise<StorageResult<void>> {
  const { patches, waiters } = takePending(queue)
  if (patches.length === 0) {
    // A walk persist or an earlier flush already wrote them.
    return { ok: true, value: undefined }
  }
  const got = await readStoredManifest(sourceRootId, queue.options)
  // Missing manifest → seed one so later scans can merge.
  const entries = got.ok ? got.value.entries : {}
  mergePatches(entries, patches)
  const result = await putSourceRootEntryIndex(
    sourceRootId,
    { version: FOLDER_MANIFEST_VERSION, entries },
    queue.options,
  )
  for (const resolve of waiters) {
    resolve(result)
  }
  return result
}

/** Queue a write of whatever is pending when it runs (none → no write). */
function requestFlush(queue: RootWriteQueue): Promise<StorageResult<void>> {
  return runSerialized(queue, () => flushPatches(queue.sourceRootId, queue))
}

/**
 * Write every unwritten patch of this IDB now (one write per root).
 * Call when the book is left; page hide already does it. The first failed
 * root write is the result (the other roots are still written).
 */
export async function flushFolderManifestPatches(
  options?: SourceRootEntryIndexOptions,
): Promise<StorageResult<void>> {
  const roots = writeQueues.get(idbKeyOf(options))
  const results = await Promise.all(
    [...(roots?.values() ?? [])].map(requestFlush),
  )
  return results.find((r) => !r.ok) ?? { ok: true, value: undefined }
}

let pageHideInstalled = false

/** Hidden page: write now, the tab may be killed before the timer. */
function installPageHideFlush(): void {
  if (pageHideInstalled || typeof window === 'undefined') {
    return
  }
  pageHideInstalled = true
  const flushAll = () => {
    for (const queue of allQueues) {
      void requestFlush(queue)
    }
  }
  window.addEventListener('pagehide', flushAll)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushAll()
    }
  })
}

/** Persist the latest cheap-scan metadata after a full walk (batched merge). */
export async function persistScannedEntryIndex(
  sourceRootId: string,
  scanned: readonly ScannedEntry[],
  options?: SourceRootEntryIndexOptions & {
    yieldFn?: YieldFn
  },
): Promise<StorageResult<void>> {
  const queue = rootWriteQueue(sourceRootId, options)
  return runSerialized(queue, async () => {
    const got = await readStoredManifest(sourceRootId, options)
    const prior = got.ok ? got.value : null
    const yieldFn = options?.yieldFn ?? (() => Promise.resolve())
    const manifest = await buildManifestFromScannedChunked(
      scanned,
      prior,
      yieldFn,
    )
    await yieldFn()
    // Patches queued before this write land in it, never under it.
    const { patches, waiters } = takePending(queue)
    mergePatches(manifest.entries, patches)
    const result = await putSourceRootEntryIndex(
      sourceRootId,
      manifest,
      options,
    )
    for (const resolve of waiters) {
      resolve(result)
    }
    return result
  })
}

/**
 * Queue display dimensions for one path when decode completes. Patches
 * coalesce per root: one read-merge-write every few seconds
 * (PATCH_FLUSH_INTERVAL_MS, then idle), at once on page hide or
 * `flushFolderManifestPatches`; reads see them at once.
 * Resolves once the write holding this patch settles; no-op merge when
 * the path's size/mtime no longer match.
 */
export function patchManifestDimensions(
  sourceRootId: string,
  entry: ManifestDimensionsPatch,
  options?: SourceRootEntryIndexOptions,
): Promise<StorageResult<void>> {
  if (sourceRootId === '' || entry.relativePath === '') {
    return Promise.resolve(failure('not-found'))
  }
  if (
    !isPositiveInt(entry.width) ||
    !isPositiveInt(entry.height) ||
    parseOrientation(entry.orientation) === undefined
  ) {
    return Promise.resolve(failure('not-found'))
  }
  return queuePatch(sourceRootId, { ...entry }, options)
}

/**
 * Remember that import decode failed for this path+size+mtime, so reload
 * keeps it out of the gallery. Same coalesced queue as dims patches, but
 * written on the next idle (no timer wait): a reload right after must
 * keep it, and a scan does not restore it. A walk
 * that sees a new size/mtime drops the flag (retry).
 */
export function patchManifestDecodeFailed(
  sourceRootId: string,
  entry: ManifestEntryIdentity,
  options?: SourceRootEntryIndexOptions,
): Promise<StorageResult<void>> {
  // An empty root id is rejected by the write itself.
  if (entry.relativePath === '') {
    return Promise.resolve(failure('not-found'))
  }
  return queuePatch(
    sourceRootId,
    {
      relativePath: entry.relativePath,
      byteSize: entry.byteSize,
      mtimeMs: entry.mtimeMs,
      decodeFailed: true,
    },
    options,
  )
}

function queuePatch(
  sourceRootId: string,
  patch: ManifestEntryPatch,
  options: SourceRootEntryIndexOptions | undefined,
): Promise<StorageResult<void>> {
  const queue = rootWriteQueue(sourceRootId, options)
  const done = new Promise<StorageResult<void>>((resolve) => {
    queue.waiters.push(resolve)
  })
  // Latest patch per path+identity: a stale patch never evicts a match.
  queue.pending.set(
    `${patch.relativePath}\0${String(patch.byteSize)}\0${String(patch.mtimeMs)}`,
    patch,
  )
  installPageHideFlush()
  const run = () => {
    queue.cancelTimer = null
    queue.timerPrompt = false
    void requestFlush(queue)
  }
  if ('decodeFailed' in patch) {
    // A scan never restores this mark (the file is not decoded again),
    // so it is written on the next idle, not after the timer.
    if (!queue.timerPrompt) {
      queue.cancelTimer?.()
      queue.cancelTimer = scheduleIdle(run)
      queue.timerPrompt = true
    }
    return done
  }
  // One timer per root: patches arriving meanwhile join its write.
  queue.cancelTimer ??= scheduleDeferred(run)
  return done
}
