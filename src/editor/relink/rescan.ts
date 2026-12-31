import type { Asset } from '../../core'
import {
  createMemoryAssetSource,
  matchAssets,
  type ScannedEntry,
} from '../../assets'
import { assetScope } from '../../photo/assetSources'
import { getAssetRecord, getBookStoreSnapshot } from '../bookStore'
import { relativePathFor } from '../importBodyReads'
import {
  RELINK_ROOT_PREFIX,
  rememberRelinkFolder,
  withheldPhotoRootId,
} from '../photoRootSession'
import { registerAssetSource } from '../projectSession'
import {
  applyRelinkEntries,
  mergeMatchStatuses,
  type RelinkApplyEntry,
} from './apply'
import { isMissingAsset } from './detect'
import {
  appendScannedEntry,
  emptyRescanResult,
  locateDecision,
  progressDone,
  progressStart,
  progressTick,
  resolvePendingCount,
  scanTotal,
  stageRescanMatches,
} from './stageRescanMatches'
import {
  clearRelinkFound,
  getRelinkStatus,
  getRelinkStatuses,
  markRelinkFound,
  replaceRelinkStatuses,
  setRelinkProgress,
  type RelinkProgress,
} from './statusStore'
import { yieldForPaint } from './yieldForPaint'

export interface RescanResult {
  matched: RelinkApplyEntry[]
  sourceRootId: string
  byAssetId: ReadonlyMap<string, { entry: ScannedEntry; file: File }>
  /** The folder the files came from: Relink remembers it, so a reload finds them there. */
  directory?: FileSystemDirectoryHandle
}

let pendingMatches: RescanResult | null = null
/** The book (`assetScope()`) `pendingMatches` were matched in. */
let pendingScope = ''

function reportProgress(
  onProgress: ((state: RelinkProgress) => void) | undefined,
  state: RelinkProgress,
): void {
  setRelinkProgress(state)
  onProgress?.(state)
}

/**
 * The book's photos a rescan may relink: ones the review lists (marked missing or modified) and ones with no
 * File; a present photo with no mark is never one.
 */
function relinkCandidates(
  assets: Readonly<Record<string, Asset>>,
): Record<string, Asset> {
  const withheld = withheldPhotoRootId()
  const candidates: Record<string, Asset> = {}
  for (const [assetId, asset] of Object.entries(assets)) {
    const status = getRelinkStatus(assetId)
    if (
      status === 'missing' ||
      status === 'modified' ||
      isMissingAsset(asset, assetId, withheld)
    ) {
      candidates[assetId] = asset
    }
  }
  return candidates
}

/**
 * Rescan files: memory AssetSource + worker scan + matchAssets on path/size/mtime.
 * Stages matches for Resolve. No content-hash on the match hot path.
 */
export async function rescanRelinkFiles(
  files: readonly File[],
  options?: {
    onProgress?: (state: RelinkProgress) => void
    sourceRootId?: string
    /** The picked folder `files` were read from (Look in another folder…). */
    directory?: FileSystemDirectoryHandle
  },
): Promise<RescanResult> {
  const onProgress = options?.onProgress
  const sourceRootId =
    options?.sourceRootId ?? `${RELINK_ROOT_PREFIX}${crypto.randomUUID()}`
  // The files are matched against the book open at the start: once another
  // is open, no status, progress or staged match of the left one reaches it.
  const scope = assetScope()
  const left = (): boolean => assetScope() !== scope
  const memory = createMemoryAssetSource()
  registerAssetSource(sourceRootId, memory)

  const pathToFile = new Map<string, File>()
  reportProgress(onProgress, progressStart(files.length))
  for (const file of files) {
    const relativePath = relativePathFor(file)
    pathToFile.set(relativePath, file)
    // Seed the File itself: size/mtime come from it, no body read for match.
    memory.seedFile(sourceRootId, relativePath, file, file.lastModified)
    await yieldForPaint()
  }

  const scanned = await memory.scanRoot(sourceRootId)
  if (left()) {
    return emptyRescanResult(sourceRootId)
  }
  if (!scanned.ok) {
    reportProgress(onProgress, progressDone(Math.max(files.length, 1)))
    const empty = emptyRescanResult(sourceRootId)
    pendingMatches = empty
    return empty
  }

  const entries: ScannedEntry[] = []
  let completed = 0
  const total = scanTotal(scanned.value.length)
  for (const entry of scanned.value) {
    appendScannedEntry(entries, entry, undefined)
    completed += 1
    reportProgress(onProgress, progressTick(total, completed))
    await yieldForPaint()
    if (left()) {
      return emptyRescanResult(sourceRootId)
    }
  }

  const book = getBookStoreSnapshot().book
  // only a photo that is missing (or marked modified) is relinked: a present one keeps its folder, even when
  // the picked folder is a copy that holds it too
  const candidates = relinkCandidates(book.assets)
  const match = matchAssets(candidates, entries, { sourceRootId })
  // a found photo stays marked until Relink applies it (apply marks it ok): only the scan's other news is merged,
  // so the count and the review over it stay while the matches wait
  mergeMatchStatuses(
    new Map([...match.statuses].filter(([, status]) => status !== 'ok')),
  )
  const staged = stageRescanMatches(match, pathToFile, entries, candidates)

  clearRelinkFound()
  markRelinkFound(staged.matched.map((item) => item.assetId))

  pendingMatches = {
    matched: staged.matched,
    sourceRootId,
    byAssetId: staged.byAssetId,
    ...(options?.directory === undefined
      ? {}
      : { directory: options.directory }),
  }
  pendingScope = scope
  reportProgress(onProgress, progressDone(total))
  return pendingMatches
}

export function getPendingRelinkMatches(): RescanResult | null {
  return pendingMatches
}

export function clearPendingRelinkMatches(): void {
  pendingMatches = null
  clearRelinkFound()
}

/** The staged matches when they were matched in the open book; a left book's never apply. */
function openBookPending(): RescanResult | null {
  return pendingScope === assetScope() ? pendingMatches : null
}

export async function resolvePendingRelink(): Promise<number> {
  const pending = openBookPending()
  const count = resolvePendingCount(pending)
  if (count === 0 || pending === null) {
    return 0
  }
  const scope = pendingScope
  await applyRelinkEntries(pending.matched, {
    sourceRootId: pending.sourceRootId,
    scope,
  })
  clearPendingRelinkMatches()
  // the relinked photos carry this root in the book: its folder is kept for the next opening
  if (pending.directory !== undefined) {
    await rememberRelinkFolder(pending.sourceRootId, pending.directory)
  }
  // another book open meanwhile: its statuses and progress stay as they are
  if (assetScope() !== scope) {
    return count
  }
  const remaining = new Map(
    [...getRelinkStatuses()].filter(([, status]) => status !== 'ok'),
  )
  replaceRelinkStatuses(remaining)
  setRelinkProgress(null)
  return count
}

/**
 * Per-row Locate: match the picked file to the asset by size+mtime (no content-hash).
 * Return codes keep historical names (`hash-mismatch` / `no-hash`) for callers.
 */
export async function locateMissingAsset(
  assetId: string,
  file: File,
): Promise<'ok' | 'hash-mismatch' | 'no-hash'> {
  const asset = getAssetRecord(assetId)
  const expectedSize = asset?.byteSize
  const expectedMtime = asset?.mtimeMs
  if (expectedSize === undefined || expectedMtime === undefined) {
    return 'no-hash'
  }
  const decision = locateDecision(
    `${String(expectedSize)}\0${String(expectedMtime)}`,
    `${String(file.size)}\0${String(file.lastModified)}`,
  )
  if (decision !== 'ok') {
    return decision
  }
  const relativePath = relativePathFor(file)
  const sourceRootId =
    openBookPending()?.sourceRootId ?? `relink-${crypto.randomUUID()}`
  const entry: ScannedEntry = {
    relativePath,
    byteSize: file.size,
    mtimeMs: file.lastModified,
  }
  // No wait since the book's asset was read: the open book is the one asked for.
  await applyRelinkEntries([{ assetId, entry, file }], {
    sourceRootId,
    scope: assetScope(),
  })
  markRelinkFound([assetId])
  return 'ok'
}
