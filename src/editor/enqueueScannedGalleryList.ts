import type { ScannedEntry } from '../assets'
import type { FolderManifestEntry } from '../project/session/sourceRootEntryIndex'
import type { ExifOrientation } from '../photo/types'
import { isAcceptedPhotoPath } from '../photo/pickPhotos'
import {
  enqueueGalleryAssets,
  getBookStoreSnapshot,
  getGalleryScanMatcher,
  getLatestAssetSessionMeta,
  mintAssetId,
  patchAssetRecord,
  setAssetSessionMeta,
  setImportRunning,
  type AssetSessionMeta,
} from './bookStore'

function basename(relativePath: string): string {
  const slash = relativePath.lastIndexOf('/')
  return slash >= 0 ? relativePath.slice(slash + 1) : relativePath
}

export interface EnqueueScannedGalleryResult {
  /** Entries that are new to the gallery (placeholders enqueued). */
  enqueued: readonly ScannedEntry[]
  /** Accepted image paths already present in the gallery. */
  alreadyPresent: readonly ScannedEntry[]
  /** Non-accepted scan entries (skipped for list-first). */
  skipped: readonly ScannedEntry[]
}

function dimsMeta(
  name: string,
  dims: FolderManifestEntry | undefined,
): {
  name: string
  correctedWidth: number
  correctedHeight: number
  orientation: ExifOrientation
  aspect: number
} {
  const width = dims?.width
  const height = dims?.height
  if (width === undefined || height === undefined) {
    return {
      name,
      correctedWidth: 1,
      correctedHeight: 1,
      orientation: 1,
      aspect: 1,
    }
  }
  const orientation = (dims?.orientation ?? 1) as ExifOrientation
  return {
    name,
    correctedWidth: width,
    correctedHeight: height,
    orientation,
    aspect: width / Math.max(1, height),
  }
}

/**
 * Manifest dims replace session meta that has no real pixel size (none, the
 * 1×1 placeholder, or a thumbnail-derived aspect) or the default aspect.
 */
function shouldRestoreAspect(
  existing: AssetSessionMeta | undefined,
  dims: FolderManifestEntry | undefined,
): boolean {
  if (dims?.width === undefined || dims.height === undefined) {
    return false
  }
  return (
    existing === undefined ||
    existing.correctedWidth <= 1 ||
    existing.correctedHeight <= 1 ||
    existing.aspect === 1
  )
}

/** A scanned file the gallery already has: its folder and its aspect brought up to date. */
function keepPresent(
  existing: { assetId: string; sourceRootId: string | undefined },
  sourceRootId: string,
  relativePath: string,
  dims: FolderManifestEntry | undefined,
): void {
  const existingId = existing.assetId
  // The same file in another folder (moved, copied): it is read from this
  // folder now, also after a reload. (A row without a folder is left to the
  // rescan's own pass.)
  if (
    existing.sourceRootId !== undefined &&
    existing.sourceRootId !== sourceRootId
  ) {
    patchAssetRecord(existingId, { sourceRootId })
  }
  // Restore aspect from manifest when sessionMeta was wiped on reload.
  const existingMeta = getLatestAssetSessionMeta(existingId)
  if (shouldRestoreAspect(existingMeta, dims)) {
    setAssetSessionMeta(
      existingId,
      dimsMeta(existingMeta?.name ?? basename(relativePath), dims),
    )
  }
}

/**
 * List-first: enqueue gallery placeholders from cheap scan metadata before any
 * body/`getFile` work. Reuses the gallery id of the same file
 * (`getGalleryScanMatcher`); another file of the same name is a new photo.
 * Optional `dimsByPath` (from folder manifest) seeds aspect slots immediately.
 */
export function enqueueScannedGalleryList(
  sourceRootId: string,
  scanned: readonly ScannedEntry[],
  options?: {
    markImportRunning?: boolean
    dimsByPath?: ReadonlyMap<string, FolderManifestEntry> | null
  },
): EnqueueScannedGalleryResult {
  const book = getBookStoreSnapshot().book
  const gallery = getGalleryScanMatcher()
  const dimsByPath = options?.dimsByPath ?? null

  const enqueued: ScannedEntry[] = []
  const alreadyPresent: ScannedEntry[] = []
  const skipped: ScannedEntry[] = []
  const toFlush: {
    assetId: string
    meta: {
      name: string
      correctedWidth: number
      correctedHeight: number
      orientation: ExifOrientation
      aspect: number
    }
    asset: {
      sourceRootId: string
      relativePath: string
      byteSize: number
      mtimeMs: number
    }
  }[] = []

  for (const entry of scanned) {
    if (!isAcceptedPhotoPath(entry.relativePath)) {
      skipped.push(entry)
      continue
    }
    const dims = dimsByPath?.get(entry.relativePath)
    const file = {
      sourceRootId,
      relativePath: entry.relativePath,
      byteSize: entry.byteSize,
      mtimeMs: entry.mtimeMs,
    }
    const existing = gallery.match(file)
    if (existing !== undefined) {
      alreadyPresent.push(entry)
      keepPresent(existing, sourceRootId, entry.relativePath, dims)
      continue
    }
    const name = basename(entry.relativePath)
    const assetId = mintAssetId(name)
    gallery.remember(assetId, file)
    enqueued.push(entry)
    toFlush.push({
      assetId,
      meta: dimsMeta(name, dims),
      asset: {
        sourceRootId,
        relativePath: entry.relativePath,
        byteSize: entry.byteSize,
        mtimeMs: entry.mtimeMs,
      },
    })
  }

  if (options?.markImportRunning !== false && toFlush.length > 0) {
    setImportRunning(
      true,
      book.gallery.length + toFlush.length + alreadyPresent.length,
    )
  }
  if (toFlush.length > 0) {
    enqueueGalleryAssets(toFlush)
  }

  return { enqueued, alreadyPresent, skipped }
}

/** Hydrate gallery from a persisted folder manifest before scanRoot resolves. */
export function enqueueManifestGalleryList(
  sourceRootId: string,
  entries: Readonly<Record<string, FolderManifestEntry>>,
  options?: { markImportRunning?: boolean },
): EnqueueScannedGalleryResult {
  const scanned: ScannedEntry[] = Object.entries(entries).map(
    ([relativePath, meta]) => ({
      relativePath,
      byteSize: meta.byteSize,
      mtimeMs: meta.mtimeMs,
    }),
  )
  const dimsByPath = new Map(Object.entries(entries))
  return enqueueScannedGalleryList(sourceRootId, scanned, {
    markImportRunning: options?.markImportRunning ?? false,
    dimsByPath,
  })
}
