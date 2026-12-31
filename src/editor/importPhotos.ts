import type { Asset } from '../core'
import { removedPhotoMatcher } from '../core/ops/gallery'
import { measureHandlerSync } from '../perf/measureHandler'
import {
  runImportBatch,
  type ImportBatchState,
  createImportFileError,
  type ImportFileError,
} from '../photo/assetPool'
import {
  assetScope,
  getAssetSource,
  releaseAssetSource,
  retainAssetSource,
} from '../photo/assetSources'
import { markHeicFile, upgradeRejectedWithHeicSniff } from '../photo/heic'
import { isJpegLikeFile } from '../photo/mime'
import { partitionImportFiles } from '../photo/pickPhotos'
import type { ExifOrientation } from '../photo/types'
import {
  enqueueGalleryAssets,
  getAssetCacheKey,
  getAssetRecord,
  getAssetRecordOrQueued,
  getBookStoreSnapshot,
  getGalleryScanMatcher,
  getPlacedAssetIdsSnapshot,
  mintAssetId,
  removeFailedImportAsset,
  setAssetSessionMeta,
  setImportRunning,
  subscribeAssetRemovals,
} from './bookStore'
import { getSelectedAssetId, setSelectedAssetId } from './gallerySelection'
import { unopenableHeic } from './heicHeadCheck'
import {
  buildReuseIndex,
  IMPORT_BODY_READ_CAP,
  mapWithConcurrency,
  relativePathFor,
  reuseIdentityKey,
} from './importBodyReads'
import {
  tryMarkManifestDecodeFailed,
  tryPatchManifestFromAsset,
} from './folderManifestWrite'
import { flushFolderManifestPatches } from '../project/session/sourceRootEntryIndex'
import { isLibraryBacked } from './projectSession'
import { seedWorkingPreview } from '../photo/tierCache'
import {
  isMemoryBackedRoot,
  memorySourceForRoot,
  seedAndHashEntry,
} from './seedLibraryImport'
import { trackHashJob } from './pendingHashes'
import { getMakingSnapshot } from './session/makingStore'
import { setThumbUrl } from './thumbCache'

/** `performance.measure` label for the sync import kickoff (handler p95 gate). */
const IMPORT_PHOTOS_HANDLER_LABEL = 'import-photos'

export type ImportProgress = ImportBatchState

export interface ImportPhotoOptions {
  onProgress?: (state: ImportProgress) => void
  /**
   * Fired when a decode fails (including deferred lazy JPEG/HEIC after the
   * batch return). Callers that surface import-errors MUST listen here — the
   * batch result alone can miss late failures.
   */
  onDecodeError?: (error: ImportFileError) => void
  /** When set, overrides `isLibraryBacked()` for identity registration. */
  libraryBacked?: boolean
  sourceRootId?: string
  /** Folder imports skip non-image-like files; default is explicit file pick. */
  source?: 'files' | 'folder'
  /**
   * Retained for call-site compatibility; content-hash await is no longer used
   * on the import hot path.
   */
  awaitPriorHashes?: boolean
  /**
   * When true, skip gallery enqueue (caller already list-enqueued placeholders).
   * Still resolves Files, reuses by path+size+mtime, and runs thumb decode.
   */
  listAlreadyEnqueued?: boolean
  /**
   * When false, caller owns `importRunning` for a multi-batch folder import.
   * Default true (single-call imports set and clear the flag).
   */
  manageImportRunning?: boolean
  /**
   * The indexes of a read in several calls (a folder read in portions): built
   * once and kept up to date, instead of over the whole gallery per call.
   */
  readIndex?: ImportReadIndex | undefined
}

type GalleryScanMatcher = ReturnType<typeof getGalleryScanMatcher>

/**
 * The path and duplicate indexes of one multi-call read (see
 * {@link createImportReadIndex}). `dispose` once the read ends.
 */
export interface ImportReadIndex {
  /** Gallery ids by path + size + date ({@link buildReuseIndex}). */
  pathIndex: () => ReadonlyMap<string, string>
  /** The list-first pairing ({@link getGalleryScanMatcher}). */
  listed: () => GalleryScanMatcher
  dispose: () => void
}

/** The ids `next` appends to `prev`; null when `next` dropped or reordered some of `prev`. */
function appendedGalleryIds(
  prev: readonly string[],
  next: readonly string[],
): readonly string[] | null {
  // a shorter `next` misses an id of `prev` (undefined) in this loop
  for (let i = 0; i < prev.length; i += 1) {
    if (prev[i] !== next[i]) {
      return null
    }
  }
  return next.slice(prev.length)
}

/**
 * The indexes a folder read looks its files up in, built once for the read
 * and kept up to date as photos land: ids appended to the gallery join them;
 * a removal (or a gallery that lost or reordered ids) builds them again, so
 * every lookup answers as indexes built over the gallery of that moment.
 */
export function createImportReadIndex(): ImportReadIndex {
  // The gallery both indexes answer for; null: build them again.
  let gallery: readonly string[] | null = null
  let path: Map<string, string> | null = null
  let matcher: GalleryScanMatcher | null = null
  const unsubscribe = subscribeAssetRemovals(() => {
    gallery = null
  })

  const extend = (
    appended: readonly string[],
    assets: Readonly<Record<string, Asset | undefined>>,
  ): void => {
    for (const assetId of appended) {
      const asset = assets[assetId]
      if (asset?.relativePath === undefined) {
        continue
      }
      const relativePath = asset.relativePath
      if (asset.byteSize === undefined || asset.mtimeMs === undefined) {
        // Paired by its path alone: only a fresh pairing tells it right.
        if (relativePath !== '') {
          matcher = null
        }
        continue
      }
      const key = reuseIdentityKey(relativePath, asset.byteSize, asset.mtimeMs)
      if (path?.has(key) === false) {
        path.set(key, assetId)
      }
      matcher?.remember(assetId, {
        sourceRootId: asset.sourceRootId,
        relativePath,
        byteSize: asset.byteSize,
        mtimeMs: asset.mtimeMs,
      })
    }
  }

  const sync = (): void => {
    const book = getBookStoreSnapshot().book
    if (gallery === book.gallery) {
      return
    }
    const appended =
      gallery === null ? null : appendedGalleryIds(gallery, book.gallery)
    if (appended === null) {
      path = null
      matcher = null
    } else {
      extend(appended, book.assets)
    }
    gallery = book.gallery
  }

  return {
    pathIndex: () => {
      sync()
      const book = getBookStoreSnapshot().book
      path ??= buildReuseIndex(book.gallery, book.assets)
      return path
    },
    listed: () => {
      sync()
      matcher ??= getGalleryScanMatcher()
      return matcher
    },
    dispose: unsubscribe,
  }
}

export interface ImportPhotoResult {
  imported: number
  errors: ImportFileError[]
  skipped: number
}

interface PreparedEntry {
  assetId: string
  file: File
  relativePath: string
  reused: boolean
}

export async function importPhotoFiles(
  files: readonly File[],
  options: ImportPhotoOptions = {},
): Promise<ImportPhotoResult> {
  return measureHandlerSync(IMPORT_PHOTOS_HANDLER_LABEL, () =>
    Promise.resolve().then(() => importPhotoFilesInner(files, options)),
  )
}

function enqueueNewLibraryIdentity(
  entry: PreparedEntry,
  batchRootId: string,
): void {
  enqueueGalleryAssets([
    {
      assetId: entry.assetId,
      meta: {
        name: entry.file.name,
        correctedWidth: 1,
        correctedHeight: 1,
        orientation: 1 as const,
        aspect: 1,
      },
      asset: {
        sourceRootId:
          getAssetRecord(entry.assetId)?.sourceRootId ?? batchRootId,
        relativePath: entry.relativePath,
        byteSize: entry.file.size,
        mtimeMs: entry.file.lastModified,
      },
    },
  ])
}

function applyImportResult(result: {
  assetId: string
  name: string
  correctedWidth: number
  correctedHeight: number
  orientation: number
  previewBuffer: ArrayBuffer
  previewMimeType: string
  workingBuffer?: ArrayBuffer
  workingMimeType?: string
}): void {
  const prior = getBookStoreSnapshot().sessionMeta.get(result.assetId)
  // Skip when session meta already matches decode output — including the
  // enqueue placeholder (1×1) when the file is truly 1×1. The old `> 1`
  // gate forced a meta Map + filmstrip prefix rebuild for every bulk PNG
  // fixture even though aspect stayed 1 (LoAF during scroll-during-import).
  const metaUnchanged =
    prior?.name === result.name &&
    prior.correctedWidth === result.correctedWidth &&
    prior.correctedHeight === result.correctedHeight &&
    prior.orientation === result.orientation
  // Known dims: skip bookStore meta flush + IDB manifest RMW so
  // scroll-during-import only pays for thumb publishes.
  if (!metaUnchanged) {
    setAssetSessionMeta(result.assetId, {
      name: result.name,
      correctedWidth: result.correctedWidth,
      correctedHeight: result.correctedHeight,
      orientation: result.orientation as ExifOrientation,
      aspect: result.correctedWidth / Math.max(1, result.correctedHeight),
    })
    tryPatchManifestFromAsset(getAssetRecord(result.assetId), {
      width: result.correctedWidth,
      height: result.correctedHeight,
      orientation: result.orientation,
    })
  }
  const cacheKey = getAssetCacheKey(result.assetId)
  setThumbUrl(
    result.assetId,
    result.previewBuffer,
    result.previewMimeType,
    cacheKey,
  )
  if (
    result.workingBuffer !== undefined &&
    result.workingMimeType !== undefined
  ) {
    void trackHashJob(
      seedWorkingPreview(
        result.assetId,
        result.workingBuffer,
        result.workingMimeType,
        cacheKey,
      ),
    )
  }
  // Library seed once decode lands — memory roots keep the File (no body
  // read); FSA roots only put identity-keyed caches.
  const asset = getAssetRecord(result.assetId)
  const file = getAssetSource(result.assetId)
  const sourceRootId = asset?.sourceRootId
  const relativePath = asset?.relativePath
  if (
    file !== undefined &&
    sourceRootId !== undefined &&
    relativePath !== undefined
  ) {
    const seedOptions: Parameters<typeof seedAndHashEntry>[0] = {
      assetId: result.assetId,
      file,
      relativePath,
      sourceRootId,
    }
    if (isMemoryBackedRoot(sourceRootId)) {
      seedOptions.memorySource = memorySourceForRoot(sourceRootId)
    }
    void seedAndHashEntry(seedOptions)
  }
}

function discardFailedImport(assetId: string): void {
  // The record may still wait for the gallery's next flush (a big read, a
  // scrolling strip): its identity is known already, the folder remembers it
  // now, else a reload reads the file as a photo again.
  tryMarkManifestDecodeFailed(getAssetRecordOrQueued(assetId))
  // Placed before its first decode (Fill book, a strip drag): keep it, like
  // the rescan's "keep placed" sweep. Removing would unplace it in every
  // frame and wipe undo; the frame shows it as it can. A making still under
  // way places every photo it read: the same, whether its tile's thumb ask or
  // the placing comes first.
  const making = getMakingSnapshot()
  if (
    getPlacedAssetIdsSnapshot().has(assetId) ||
    (making !== null && making.phase !== 'done')
  ) {
    return
  }
  const clearSelection = getSelectedAssetId() === assetId
  removeFailedImportAsset(assetId)
  releaseAssetSource(assetId)
  if (clearSelection) {
    setSelectedAssetId(null)
  }
}

function importDecodeBatchOptions(
  report: (state: ImportBatchState) => void,
  onDecodeError: ((error: ImportFileError) => void) | undefined,
  scope: string,
): {
  onProgress: (state: ImportBatchState) => void
  priority: 'prefetch'
  onResult: typeof applyImportResult
  onError: (assetId: string, error: ImportFileError) => void
} {
  return {
    onProgress: report,
    priority: 'prefetch',
    onResult: (result) => {
      // A decode that ends after its book was left stores nothing for the open one (equal ids).
      if (assetScope() === scope) {
        applyImportResult(result)
      }
    },
    onError: (assetId, error) => {
      // HEIC placeholders stay in the gallery when decode is unsupported (the
      // pool names a known HEIC file's failure `heic`); the failure is still
      // listed (a deferred one arrives after the batch). A left book's failure
      // never removes the open book's photo of an equal id.
      if (error.reason !== 'heic' && assetScope() === scope) {
        discardFailedImport(assetId)
      }
      onDecodeError?.(error)
    },
  }
}

/** The gallery id `file` already has: the same path, size and date, else the list-first pass's pairing. */
function reusedAssetId(
  file: File,
  relativePath: string,
  sourceRootId: string | undefined,
  index: {
    pathIndex: ReadonlyMap<string, string> | null
    listed: ReturnType<typeof getGalleryScanMatcher> | null
  },
): string | undefined {
  return (
    index.pathIndex?.get(
      reuseIdentityKey(relativePath, file.size, file.lastModified),
    ) ??
    index.listed?.match({
      sourceRootId,
      relativePath,
      byteSize: file.size,
      mtimeMs: file.lastModified,
    })?.assetId
  )
}

/** The indexes one import call looks its files up in: the read's own, else built over the gallery now. */
function lookupIndexes(
  readIndex: ImportReadIndex | undefined,
  libraryBacked: boolean,
  listAlreadyEnqueued: boolean,
): {
  pathIndex: ReadonlyMap<string, string> | null
  listed: GalleryScanMatcher | null
} {
  const book = getBookStoreSnapshot().book
  // List-first placeholders must resolve by path even in session (non-library)
  // editors — otherwise import mints a second id and thumbs never bind.
  const pathIndex =
    libraryBacked || listAlreadyEnqueued
      ? (readIndex?.pathIndex() ?? buildReuseIndex(book.gallery, book.assets))
      : null
  // The list-first pass paired each file with its gallery id; the same
  // pairing finds it (another file of the same name has its own id).
  const listed = listAlreadyEnqueued
    ? (readIndex?.listed() ?? getGalleryScanMatcher())
    : null
  return { pathIndex, listed }
}

/**
 * Tells a listed file whose tile the user removed while the read ran (a
 * `removedPhotos` row names it): its batch adds it neither under a new id nor
 * as a new row. Only a list-first read of a known folder has such files.
 */
function removedDuringRead(
  listAlreadyEnqueued: boolean,
  sourceRootId: string | undefined,
): (file: File, relativePath: string) => boolean {
  if (!listAlreadyEnqueued || sourceRootId === undefined) {
    return () => false
  }
  const removed = removedPhotoMatcher(getBookStoreSnapshot().book, sourceRootId)
  return (file, relativePath) =>
    removed({ relativePath, byteSize: file.size, mtimeMs: file.lastModified })
}

async function importPhotoFilesInner(
  files: readonly File[],
  options: ImportPhotoOptions,
): Promise<ImportPhotoResult> {
  // The book this import is for: once another book is open, nothing more of it is kept or stored.
  const scope = assetScope()
  const {
    accepted: partitionedAccepted,
    rejected: partitioned,
    skipped,
  } = partitionImportFiles(files, {
    source: options.source ?? 'files',
  })
  const afterSniff = await upgradeRejectedWithHeicSniff(
    partitioned,
    mapWithConcurrency,
    IMPORT_BODY_READ_CAP,
  )
  // Signature-detected HEIC joins the gallery as placeholders (lazy decode).
  const heicFromSniff = afterSniff.filter((entry) => entry.reason === 'heic')
  for (const entry of heicFromSniff) {
    markHeicFile(entry.file)
  }
  const rejected = afterSniff.filter((entry) => entry.reason !== 'heic')
  const accepted = [
    ...partitionedAccepted,
    ...heicFromSniff.map((entry) => entry.file),
  ]
  const earlyErrors: ImportFileError[] = rejected.map(
    ({ file, message, reason }) =>
      createImportFileError({
        name: file.name,
        message,
        reason,
      }),
  )
  const skippedCount = skipped.length
  const progressTotal = accepted.length + rejected.length

  const libraryBacked = options.libraryBacked ?? isLibraryBacked()
  const batchRootId =
    options.sourceRootId ??
    (libraryBacked ? `root-${crypto.randomUUID()}` : undefined)
  const listAlreadyEnqueued = options.listAlreadyEnqueued === true
  const manageImportRunning = options.manageImportRunning !== false

  // Left during the sniff: the open book gets no file, row or thumb of this import.
  if (assetScope() !== scope) {
    return { imported: 0, errors: earlyErrors, skipped: skippedCount }
  }
  if (manageImportRunning) {
    setImportRunning(true, progressTotal)
  }
  try {
    const { pathIndex, listed } = lookupIndexes(
      options.readIndex,
      libraryBacked,
      listAlreadyEnqueued,
    )

    const immediate: PreparedEntry[] = []
    const removedFromBook = removedDuringRead(listAlreadyEnqueued, batchRootId)
    let keptOut = 0

    for (const file of accepted) {
      const relativePath = relativePathFor(file)
      const pathId = reusedAssetId(file, relativePath, batchRootId, {
        pathIndex,
        listed,
      })
      if (pathId !== undefined) {
        retainAssetSource(pathId, file)
        immediate.push({
          assetId: pathId,
          file,
          relativePath,
          reused: true,
        })
        continue
      }
      if (removedFromBook(file, relativePath)) {
        keptOut += 1
        continue
      }
      const assetId = mintAssetId(file.name)
      retainAssetSource(assetId, file)
      immediate.push({
        assetId,
        file,
        relativePath,
        reused: false,
      })
    }

    if (!libraryBacked && immediate.length > 0 && !listAlreadyEnqueued) {
      enqueueGalleryAssets(
        immediate.map(({ assetId, file }) => ({
          assetId,
          meta: {
            name: file.name,
            correctedWidth: 1,
            correctedHeight: 1,
            orientation: 1 as const,
            aspect: 1,
          },
        })),
      )
    }

    if (libraryBacked && batchRootId !== undefined && !listAlreadyEnqueued) {
      const newImmediate = immediate.filter((entry) => !entry.reused)
      for (const entry of newImmediate) {
        enqueueNewLibraryIdentity(entry, batchRootId)
      }
    }

    // List-first skipped extension-less HEIC (path not accepted); after sniff
    // promote, mint gallery rows for those new ids even when listAlreadyEnqueued.
    if (listAlreadyEnqueued) {
      const missingPlaceholders = immediate.filter((entry) => !entry.reused)
      if (missingPlaceholders.length > 0) {
        if (libraryBacked && batchRootId !== undefined) {
          for (const entry of missingPlaceholders) {
            enqueueNewLibraryIdentity(entry, batchRootId)
          }
        } else {
          enqueueGalleryAssets(
            missingPlaceholders.map(({ assetId, file }) => ({
              assetId,
              meta: {
                name: file.name,
                correctedWidth: 1,
                correctedHeight: 1,
                orientation: 1 as const,
                aspect: 1,
              },
            })),
          )
        }
      }
    }

    // a HEIC Chrome cannot open is named now, wherever its tile would stand, and leaves the gallery as a failed
    // decode does: it is never offered as a photo (only a drawn tile asks for its photo's decode: thumbs-for-drawn-tiles)
    const unopenable = await unopenableHeic(immediate)
    if (assetScope() !== scope) {
      return { imported: 0, errors: earlyErrors, skipped: skippedCount }
    }
    const named = [...earlyErrors, ...unopenable.values()]
    for (const [assetId, error] of unopenable) {
      options.onDecodeError?.(error)
      discardFailedImport(assetId)
    }
    // the folder remembers them now, not on the read's next idle (none may come before a reload in the middle of
    // a read): the reload keeps them out of the tray and names them again
    if (unopenable.size > 0) void flushFolderManifestPatches()
    const decoded = immediate.filter(({ assetId }) => !unopenable.has(assetId))

    const report = (state: ImportBatchState): void => {
      options.onProgress?.({
        ...state,
        total: progressTotal,
        completed:
          state.completed + rejected.length + unopenable.size + keptOut,
        errors: [...named, ...state.errors],
      })
    }

    if (decoded.length === 0) {
      options.onProgress?.({
        total: progressTotal,
        completed: progressTotal,
        errors: named,
        running: false,
      })
      return { imported: 0, errors: named, skipped: skippedCount }
    }

    // Load jpegHeadPass (exifr) only when the batch has JPEGs — PNG/WebP
    // re-import must not pull EXIF parsing into the editor main chunk.
    if (immediate.some((entry) => isJpegLikeFile(entry.file))) {
      // Tracked so Save (and test teardown) can await the lazy chunk + pass.
      void trackHashJob(
        import('./jpegHeadPass').then(({ runJpegHeadPass }) =>
          runJpegHeadPass(immediate, { scope }),
        ),
      )
    }

    // Library seed runs from applyImportResult with the File (no body read,
    // memory roots only). Deferred JPEG/HEIC seed when they later decode
    // into now.
    const immediateOutcome = await runImportBatch(
      decoded.map((entry) => ({
        assetId: entry.assetId,
        file: entry.file,
      })),
      importDecodeBatchOptions(report, options.onDecodeError, scope),
    )

    return {
      imported: immediateOutcome.results.length,
      errors: [...named, ...immediateOutcome.errors],
      skipped: skippedCount,
    }
  } finally {
    if (manageImportRunning) {
      setImportRunning(false)
    }
  }
}
