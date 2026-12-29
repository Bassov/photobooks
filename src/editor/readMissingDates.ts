import { placementCountByAsset } from '../core'
import { isJpegLikeFile } from '../photo/mime'
import { getBookStoreSnapshot } from './bookStore'
import { IMPORT_BODY_READ_CAP } from './importBodyReads'
import { runJpegHeadPass, type JpegHeadPassEntry } from './jpegHeadPass'
import { yieldForPaint } from './relink/yieldForPaint'
import { sourceFileFor } from './thumbMissDecode'

/** Photos a slice reads before it hands the main thread back (one import batch). */
export const DATE_SLICE = IMPORT_BODY_READ_CAP

/** A name a JPEG head pass reads (`isJpegLikeFile` by name; the type is unknown before the file). */
const jpegName = (path: string): boolean =>
  isJpegLikeFile({ name: path, type: '' })

/**
 * The open book's photos of `sourceRootId` whose file head was never read: no
 * `meta` (the head pass writes it with `capturedAt`, `{}` when the file has no
 * EXIF). A read a reload cut short leaves them so: its list-first rows were
 * saved before their batch ran, and the rescan only re-attaches their files.
 * Tray order, then photos only on pages.
 */
export function photosWithoutDates(sourceRootId: string): string[] {
  const { book } = getBookStoreSnapshot()
  const ids = new Set([...book.gallery, ...placementCountByAsset(book).keys()])
  return [...ids].filter((assetId) => {
    const asset = book.assets[assetId]
    return (
      asset !== undefined &&
      asset.meta === undefined &&
      asset.sourceRootId === sourceRootId &&
      typeof asset.relativePath === 'string' &&
      jpegName(asset.relativePath)
    )
  })
}

/**
 * After a rescan's priority phase: date taken and camera for the photos that
 * lack them, read in the background in slices of {@link DATE_SLICE} with a
 * paint between slices (the head pass also yields after each photo), so a
 * scroll or a drag never waits on a long frame. Stops at the next slice once
 * the run is cancelled (another book, a newer rescan).
 */
export async function readMissingDates(
  sourceRootId: string,
  isCancelled: () => boolean,
): Promise<void> {
  const missing = photosWithoutDates(sourceRootId)
  if (missing.length === 0) {
    return
  }
  for (let at = 0; at < missing.length; at += DATE_SLICE) {
    await yieldForPaint()
    if (isCancelled()) {
      return
    }
    const slice: JpegHeadPassEntry[] = []
    for (const assetId of missing.slice(at, at + DATE_SLICE)) {
      const file = await sourceFileFor(assetId)
      if (isCancelled()) {
        return
      }
      if (file !== undefined) {
        slice.push({ assetId, file })
      }
    }
    await runJpegHeadPass(slice)
  }
}
