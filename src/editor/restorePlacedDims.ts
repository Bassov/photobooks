import { placementCountByAsset, type Asset } from '../core'
import { processAsset } from '../photo/assetPool'
import { isJpegLikeFile } from '../photo/mime'
import {
  getAssetRecord,
  getBookStoreSnapshot,
  getLatestAssetSessionMeta,
} from './bookStore'
import { tryPatchManifestFromAsset } from './folderManifestWrite'
import { IMPORT_BODY_READ_CAP } from './importBodyReads'
import { runJpegHeadPass, type JpegHeadPassEntry } from './jpegHeadPass'
import { restoreAspectFromDecode } from './previewAspect'
import { yieldForPaint } from './relink/yieldForPaint'
import { sourceFileFor } from './thumbMissDecode'

/** Photos one slice measures before it hands the main thread back (one import batch). */
export const SIZE_SLICE = IMPORT_BODY_READ_CAP

function lacksRealDims(assetId: string): boolean {
  const meta = getLatestAssetSessionMeta(assetId)
  return (
    meta === undefined || meta.correctedWidth <= 1 || meta.correctedHeight <= 1
  )
}

function bookKeepsSize(asset: Asset): boolean {
  return (
    asset.widthPx !== undefined &&
    asset.heightPx !== undefined &&
    (asset.widthPx > 1 || asset.heightPx > 1)
  )
}

async function decodeRealDims(assetId: string, file: File): Promise<void> {
  try {
    const result = await processAsset({
      assetId: `${assetId}:dims`,
      file,
      priority: 'prefetch',
      maxEdge: 64,
    })
    restoreAspectFromDecode(
      assetId,
      result.correctedWidth,
      result.correctedHeight,
    )
    tryPatchManifestFromAsset(getAssetRecord(assetId), {
      width: result.correctedWidth,
      height: result.correctedHeight,
      orientation: result.orientation,
    })
  } catch {
    // Size stays unknown until a later decode; never fails the restore.
  }
}

/**
 * The open book's photos (placed first, then the tray's) whose real pixel
 * size is still unknown: the folder manifest has none for them (its size
 * patches wait a few seconds before they are written, so a reload or a quick
 * save-and-reopen loses the last ones; the cached thumb only gives an
 * aspect). `readLater` are the files the rescan's own read takes up next:
 * that read measures them.
 */
function photosWithoutSize(
  readLater: readonly { relativePath: string }[],
): string[] {
  const { book } = getBookStoreSnapshot()
  const later = new Set(readLater.map((entry) => entry.relativePath))
  const placed = new Set(placementCountByAsset(book).keys())
  const ids = new Set([...placed, ...book.gallery])
  return [...ids].filter((assetId) => {
    const asset = book.assets[assetId]
    return (
      asset !== undefined &&
      !later.has(asset.relativePath ?? '') &&
      lacksRealDims(assetId) &&
      // A tray photo whose book record keeps its size is measured already: a
      // big book opened without its manifest reads no file per tray photo
      // (that read would hold up the check's end: no-missing-before-the-check).
      (placed.has(assetId) || !bookKeepsSize(asset))
    )
  })
}

/**
 * After a restore rescan (its priority phase only re-attaches the files of
 * the photos it has): every photo of {@link photosWithoutSize} reads its size
 * from the original file. JPEG: header pass; other formats: a small worker
 * decode. In slices of {@link SIZE_SLICE} with a paint between them; a book
 * whose sizes are all known reads no file. Stops at the next slice once the
 * run is cancelled.
 */
export async function restoreMissingPixelSizes(
  isCancelled: () => boolean,
  readLater: readonly { relativePath: string }[],
): Promise<void> {
  const missing = photosWithoutSize(readLater)
  for (let at = 0; at < missing.length; at += SIZE_SLICE) {
    await yieldForPaint()
    if (isCancelled()) {
      return
    }
    const reachable: JpegHeadPassEntry[] = []
    for (const assetId of missing.slice(at, at + SIZE_SLICE)) {
      const file = await sourceFileFor(assetId)
      if (isCancelled()) {
        return
      }
      if (file !== undefined) {
        reachable.push({ assetId, file })
      }
    }
    // The head pass reads only the JPEGs; other formats decode in the worker.
    await Promise.all([
      runJpegHeadPass(reachable),
      ...reachable
        .filter((entry) => !isJpegLikeFile(entry.file))
        .map((entry) => decodeRealDims(entry.assetId, entry.file)),
    ])
  }
}
