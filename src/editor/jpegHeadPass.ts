import { assetScope } from '../photo/assetSources'
import type { JpegHeadParseResult } from '../photo/jpegHead'
import { isJpegLikeFile } from '../photo/mime'
import {
  getBookStoreSnapshot,
  getLatestAssetSessionMeta,
  patchAssetRecord,
  setAssetSessionMeta,
  type AssetSessionMeta,
} from './bookStore'
import { tryPatchManifestFromAsset } from './folderManifestWrite'
import { IMPORT_BODY_READ_CAP, mapWithConcurrency } from './importBodyReads'
import { yieldForPaint } from './relink/yieldForPaint'
import { hasThumbData, setThumbUrl } from './thumbCache'

export interface JpegHeadPassEntry {
  assetId: string
  file: File
}

/**
 * Bounded parallel JPEG head reads: publish temporary EXIF thumbs,
 * header dims/orientation into session + folder manifest, and `capturedAt`
 * (sort-by-capture) plus `meta` (live captions) onto the asset record.
 *
 * `jpegHead` / exifr load only via nested dynamic import so the editor
 * main chunk (folderManifestWrite / bookStore / thumbCache) never embeds exifr.
 */
/** Header dims into session meta and the folder manifest. */
function applyHeadDims(
  entry: JpegHeadPassEntry,
  parsed: JpegHeadParseResult,
  existing: AssetSessionMeta | undefined,
): void {
  if (parsed.correctedWidth === null || parsed.correctedHeight === null) {
    return
  }
  setAssetSessionMeta(entry.assetId, {
    name: existing?.name ?? entry.file.name,
    correctedWidth: parsed.correctedWidth,
    correctedHeight: parsed.correctedHeight,
    orientation: parsed.orientation,
    aspect: parsed.correctedWidth / Math.max(1, parsed.correctedHeight),
  })
  tryPatchManifestFromAsset(getBookStoreSnapshot().book.assets[entry.assetId], {
    width: parsed.correctedWidth,
    height: parsed.correctedHeight,
    orientation: parsed.orientation,
  })
}

export async function runJpegHeadPass(
  entries: readonly JpegHeadPassEntry[],
  options: {
    concurrency?: number
    /** The book the entries belong to (the import's start); default: the open book now. */
    scope?: string
  } = {},
): Promise<void> {
  const scope = options.scope ?? assetScope()
  // Once another book is open, the pass writes nothing more (equal photo ids).
  const left = (): boolean => assetScope() !== scope
  const jpegEntries = entries.filter((entry) => isJpegLikeFile(entry.file))
  if (jpegEntries.length === 0) {
    return
  }
  const { JPEG_HEAD_BYTES, parseJpegHead } = await import('../photo/jpegHead')
  const concurrency = options.concurrency ?? IMPORT_BODY_READ_CAP
  await mapWithConcurrency(jpegEntries, concurrency, async (entry) => {
    try {
      if (left()) {
        return
      }
      const existing = getLatestAssetSessionMeta(entry.assetId)
      const hasRealDims =
        existing !== undefined &&
        existing.correctedWidth > 1 &&
        existing.correctedHeight > 1
      const hasThumb = hasThumbData(entry.assetId)
      // `meta` is written with `capturedAt`, so it marks the head as read.
      const hasMetadata =
        getBookStoreSnapshot().book.assets[entry.assetId]?.meta !== undefined
      if (hasRealDims && hasThumb && hasMetadata) {
        return
      }
      const head = await entry.file.slice(0, JPEG_HEAD_BYTES).arrayBuffer()
      if (!hasMetadata) {
        const { extractAssetMetadata } =
          await import('../assets/extractAssetMetadata')
        const { capturedAt, meta = {} } = await extractAssetMetadata(head)
        if (left()) {
          return
        }
        patchAssetRecord(
          entry.assetId,
          capturedAt === undefined ? { meta } : { capturedAt, meta },
        )
      }
      const parsed = await parseJpegHead(head)
      if (left()) {
        return
      }
      if (!hasRealDims) {
        applyHeadDims(entry, parsed, existing)
      }
      if (!hasThumb && parsed.thumbJpeg !== null) {
        const copy = new Uint8Array(parsed.thumbJpeg.byteLength)
        copy.set(parsed.thumbJpeg)
        // Session-only: omit cacheKey so DerivedCache is not written.
        setThumbUrl(entry.assetId, copy.buffer, 'image/jpeg')
      }
    } catch {
      // Head pass must never fail the import batch.
    } finally {
      // Spec: capped parallelism with yields so head work does not LoAF scroll.
      await yieldForPaint()
    }
  })
}
