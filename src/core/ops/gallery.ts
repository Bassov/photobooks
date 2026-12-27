import type { Book, RemovedPhoto } from '../schema'
import { clearRemovedCoverAssets } from '../cover'
import { spreadFrames, updateSpread, withChangedCopies } from '../update'
import { withoutPlacement } from './place'

export function addToGallery(book: Book, assetIds: readonly string[]): Book {
  if (assetIds.length === 0) {
    return book
  }
  // One copy per call, not per id: large-folder flushes add hundreds at once.
  const present = new Set(book.gallery)
  const added: string[] = []
  let assets: Record<string, Book['assets'][string]> | null = null
  for (const assetId of assetIds) {
    if (present.has(assetId)) {
      continue
    }
    present.add(assetId)
    added.push(assetId)
    if (book.assets[assetId] === undefined) {
      assets ??= { ...book.assets }
      assets[assetId] = {}
    }
  }
  if (added.length === 0) {
    return book
  }
  return {
    ...book,
    assets: assets ?? book.assets,
    gallery: [...book.gallery, ...added],
  }
}

export function removeFromGallery(book: Book, assetId: string): Book {
  return removeManyFromGallery(book, [assetId])
}

/** What a gallery removal does besides dropping the assets. */
export interface RemoveFromGalleryOptions {
  /**
   * The user's removal (default): each removed folder file goes on
   * `removedPhotos`, so a rescan of its folder does not add it again. `false`
   * for the app's own clean-ups (vanished files, failed decodes, a folder
   * change).
   */
  readonly keepOut?: boolean
}

/**
 * Tells the files of `sourceRootId` the user removed from the book: same path,
 * and the size and date the row has. Another size or date is a new photo.
 */
export function removedPhotoMatcher(
  book: Book,
  sourceRootId: string,
): (file: {
  readonly relativePath: string
  readonly byteSize?: number | undefined
  readonly mtimeMs?: number | undefined
}) => boolean {
  const byPath = new Map<string, RemovedPhoto>()
  for (const row of book.removedPhotos ?? []) {
    if (row.sourceRootId === sourceRootId) {
      byPath.set(row.relativePath, row)
    }
  }
  return (file) => {
    const row = byPath.get(file.relativePath)
    return (
      row !== undefined &&
      (row.byteSize === undefined || row.byteSize === file.byteSize) &&
      (row.mtimeMs === undefined || row.mtimeMs === file.mtimeMs)
    )
  }
}

/** `removedPhotos` with one row per removed folder file (a newer row of a path wins). */
function withRemovedRows(
  book: Book,
  removed: ReadonlySet<string>,
): RemovedPhoto[] | undefined {
  const rows: RemovedPhoto[] = []
  for (const assetId of removed) {
    const asset = book.assets[assetId]
    if (asset?.sourceRootId === undefined || asset.relativePath === undefined) {
      continue
    }
    rows.push({
      sourceRootId: asset.sourceRootId,
      relativePath: asset.relativePath,
      ...(asset.byteSize === undefined ? {} : { byteSize: asset.byteSize }),
      ...(asset.mtimeMs === undefined ? {} : { mtimeMs: asset.mtimeMs }),
    })
  }
  if (rows.length === 0) {
    return book.removedPhotos
  }
  const key = (row: RemovedPhoto): string =>
    `${row.sourceRootId}\n${row.relativePath}`
  const replaced = new Set(rows.map(key))
  return [
    ...(book.removedPhotos ?? []).filter((row) => !replaced.has(key(row))),
    ...rows,
  ]
}

/**
 * Forget the removed files of `sourceRootId` (Change photo folder…): a rescan
 * of the folder brings them back.
 */
export function forgetRemovedPhotos(book: Book, sourceRootId: string): Book {
  const rows = book.removedPhotos ?? []
  const kept = rows.filter((row) => row.sourceRootId !== sourceRootId)
  if (kept.length === rows.length) {
    return book
  }
  if (kept.length > 0) {
    return { ...book, removedPhotos: kept }
  }
  const next = { ...book }
  delete next.removedPhotos
  return next
}

/** Drop many gallery assets in one pass (placements cascade). */
export function removeManyFromGallery(
  book: Book,
  assetIds: readonly string[],
  options: RemoveFromGalleryOptions = {},
): Book {
  const remove = new Set(assetIds)
  let anyPresent = false
  for (const assetId of remove) {
    if (assetId in book.assets || book.gallery.includes(assetId)) {
      anyPresent = true
      break
    }
  }
  if (!anyPresent) {
    return book
  }

  const gallery = book.gallery.filter((id) => !remove.has(id))
  const assets = Object.fromEntries(
    Object.entries(book.assets).filter(([id]) => !remove.has(id)),
  )
  const removedPhotos =
    options.keepOut === false
      ? book.removedPhotos
      : withRemovedRows(book, remove)

  return unplaceAssets(
    clearRemovedCoverAssets(
      {
        ...book,
        assets,
        gallery,
        ...(removedPhotos === undefined ? {} : { removedPhotos }),
      },
      remove,
    ),
    remove,
  )
}

/** Frames (local copies too) showing a photo of `remove` come back empty. */
export function unplaceAssets(book: Book, remove: ReadonlySet<string>): Book {
  let next = book
  for (const spread of book.spreads) {
    next = updateSpread(next, spread.id, (current) => {
      const unplaced = new Map(
        spreadFrames(current)
          .filter(({ assetId }) => assetId !== undefined && remove.has(assetId))
          .map((frame) => [frame.id, withoutPlacement(frame)]),
      )
      if (unplaced.size === 0) {
        return current
      }
      const frames = current.frames.map(
        (frame) => unplaced.get(frame.id) ?? frame,
      )
      return withChangedCopies({ ...current, frames }, unplaced)
    })
  }
  return next
}
