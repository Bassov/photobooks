import type { ExtractedAssetMetadata } from '../assets/extractAssetMetadata'
import type { JpegHeadParseResult } from '../photo/jpegHead'

/** What a JPEG's head gives the import: its date and captions (when asked for) and its sizes and EXIF thumb. */
export interface JpegHeadRead {
  /** `capturedAt` and `meta`, only when asked for (`withMetadata`). */
  metadata?: Pick<ExtractedAssetMetadata, 'capturedAt' | 'meta'>
  parsed: JpegHeadParseResult
}

/**
 * One file's head read and parsed: the bytes read, exifr run twice (metadata, then thumb and sizes). The jpeg head
 * worker runs it (`jpegHead.worker.ts`), so a folder of thousands of photos parses off the main thread
 * (read-leaves-the-editor-free); the page runs it itself only where no worker can start (tests, a failed worker).
 *
 * `jpegHead` / exifr load by dynamic import: the editor's main chunk never embeds exifr.
 */
export async function readJpegHead(
  file: Blob,
  withMetadata: boolean,
): Promise<JpegHeadRead> {
  const { JPEG_HEAD_BYTES, parseJpegHead } = await import('../photo/jpegHead')
  const head = await file.slice(0, JPEG_HEAD_BYTES).arrayBuffer()
  let metadata: JpegHeadRead['metadata']
  if (withMetadata) {
    const { extractAssetMetadata } =
      await import('../assets/extractAssetMetadata')
    const { capturedAt, meta = {} } = await extractAssetMetadata(head)
    metadata = capturedAt === undefined ? { meta } : { capturedAt, meta }
  }
  const parsed = await parseJpegHead(head)
  return metadata === undefined ? { parsed } : { metadata, parsed }
}
