import type { Book } from '../schema'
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

/** Drop many gallery assets in one pass (placements cascade). */
export function removeManyFromGallery(
  book: Book,
  assetIds: readonly string[],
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

  return unplaceAssets(
    clearRemovedCoverAssets({ ...book, assets, gallery }, remove),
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
