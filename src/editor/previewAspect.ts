import { processAsset } from '../photo/assetPool'
import { readJpegSofSize } from '../photo/jpegSof'
import {
  getBookStoreSnapshot,
  getLatestAssetSessionMeta,
  setAssetSessionMeta,
  type AssetSessionMeta,
} from './bookStore'

/**
 * The name a restored aspect keeps: the session's, else the file name of the
 * asset's path (a reloaded book has no session meta yet), the id only when it
 * has neither. Writing the id as the name would show it as the photo's file
 * name and change it under every tray tile, one photo at a time.
 */
function sessionNameOf(assetId: string): string {
  const name = getLatestAssetSessionMeta(assetId)?.name
  if (name !== undefined && name !== '') return name
  const path = getBookStoreSnapshot().book.assets[assetId]?.relativePath ?? ''
  return path.slice(path.lastIndexOf('/') + 1) || assetId
}

/**
 * Session dims rank thumb < manifest < decode: thumbnails and display tiers
 * only ever write an aspect over the 1×1 "unknown" dims, so a manifest entry
 * or a real decode can always replace them. Guards read the queued meta too,
 * so a thumb that lands before the flush never overwrites real dims.
 */
function hasRealDims(assetId: string): boolean {
  const existing = getLatestAssetSessionMeta(assetId)
  return (
    existing !== undefined &&
    existing.correctedWidth > 1 &&
    existing.correctedHeight > 1
  )
}

/** Restore session aspect from a worker decode's corrected (upright) size. */
export function restoreAspectFromDecode(
  assetId: string,
  width: number,
  height: number,
): void {
  if (width <= 0 || height <= 0 || hasRealDims(assetId)) {
    return
  }
  const meta: AssetSessionMeta = {
    name: sessionNameOf(assetId),
    correctedWidth: width,
    correctedHeight: height,
    orientation: 1,
    aspect: width / height,
  }
  setAssetSessionMeta(assetId, meta)
}

/** Relative aspect drift that tier rounding (320 / 1280 edge) stays within. */
const ASPECT_TOLERANCE = 0.01

/**
 * Correct a placeholder session aspect from a decoded, upright display tier.
 * Only the aspect changes: dims stay unknown so a real decode still wins and
 * DPI never reads tier pixels.
 */
export function restoreAspectFromImage(
  assetId: string,
  width: number,
  height: number,
): void {
  if (width <= 0 || height <= 0 || hasRealDims(assetId)) {
    return
  }
  const existing = getLatestAssetSessionMeta(assetId)
  const aspect = width / height
  if (
    existing !== undefined &&
    Math.abs(existing.aspect / aspect - 1) <= ASPECT_TOLERANCE
  ) {
    return
  }
  setAssetSessionMeta(assetId, {
    name: sessionNameOf(assetId),
    correctedWidth: 1,
    correctedHeight: 1,
    orientation: existing?.orientation ?? 1,
    aspect,
  })
}

/**
 * Restore session aspect after DerivedCache hydrate (aspect only: a cached
 * thumbnail's pixel size is never the photo's size).
 * JPEG: pure SOF parse. Otherwise: existing photo worker (no main-thread decode).
 */
export function restoreAspectFromPreview(
  assetId: string,
  buffer: ArrayBuffer,
  mimeType: string,
): void {
  try {
    if (hasRealDims(assetId)) {
      return
    }
    const isJpeg =
      mimeType === 'image/jpeg' ||
      mimeType === 'image/jpg' ||
      mimeType.endsWith('+jpeg')

    if (isJpeg) {
      const size = readJpegSofSize(buffer)
      if (size !== null) {
        restoreAspectFromImage(assetId, size.width, size.height)
        return
      }
    }

    if (typeof Worker === 'undefined') {
      return
    }

    const name = sessionNameOf(assetId)
    const file = new File([buffer], name, { type: mimeType })
    void processAsset({
      assetId: `${assetId}:aspect`,
      file,
      priority: 'background',
      maxEdge: 64,
    })
      .then((result) => {
        restoreAspectFromImage(
          assetId,
          result.correctedWidth,
          result.correctedHeight,
        )
      })
      .catch(() => {
        // Aspect stays default until a later successful hydrate/decode.
      })
  } catch {
    // Never block thumb/tier hydrate on aspect restore failures.
  }
}
