import { placementCountByAsset } from '../core'
import { processAsset } from '../photo/assetPool'
import { isJpegLikeFile } from '../photo/mime'
import {
  getAssetRecord,
  getBookStoreSnapshot,
  getLatestAssetSessionMeta,
} from './bookStore'
import { tryPatchManifestFromAsset } from './folderManifestWrite'
import { runJpegHeadPass, type JpegHeadPassEntry } from './jpegHeadPass'
import { restoreAspectFromDecode } from './previewAspect'
import { sourceFileFor } from './thumbMissDecode'

function lacksRealDims(assetId: string): boolean {
  const meta = getLatestAssetSessionMeta(assetId)
  return (
    meta === undefined || meta.correctedWidth <= 1 || meta.correctedHeight <= 1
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
 * After a restore rescan: a placed photo whose real pixel size is still
 * unknown (no manifest entry yet, e.g. saved before the debounced manifest
 * patch flushed; the cached thumb only gives an aspect) reads it from the
 * original file. JPEG: header pass; other formats: a small worker decode.
 * Only placed photos, so large folders do not pay a pass per gallery file.
 */
export async function restorePlacedPixelSizes(
  isCancelled: () => boolean,
): Promise<void> {
  const { book } = getBookStoreSnapshot()
  const missing = [...placementCountByAsset(book).keys()].filter(
    (assetId) => book.assets[assetId] !== undefined && lacksRealDims(assetId),
  )
  const reachable: JpegHeadPassEntry[] = []
  for (const assetId of missing) {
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
