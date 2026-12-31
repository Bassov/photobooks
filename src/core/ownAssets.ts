import type { Book } from './schema'
import { spreadFrames } from './update'

/**
 * The photos the book uses or keeps: its tray (`gallery`), every frame of a
 * spread (local copies too) or a master, the cover panels and the endpapers.
 */
export function ownAssetIds(book: Book): Set<string> {
  const own = new Set(book.gallery)
  const add = (assetId: string | undefined): void => {
    if (assetId !== undefined) {
      own.add(assetId)
    }
  }
  for (const spread of book.spreads) {
    for (const frame of spreadFrames(spread)) {
      add(frame.assetId)
    }
  }
  for (const parent of book.parents ?? []) {
    for (const frame of parent.frames) {
      add(frame.assetId)
    }
  }
  add(book.cover.front.assetId)
  add(book.cover.spine.assetId)
  add(book.cover.back.assetId)
  add(book.endpapers.front.assetId)
  add(book.endpapers.back.assetId)
  return own
}

/**
 * `book` without the `assets` entries it neither uses nor keeps (a file
 * written by an older version, or copied in by hand): their names and
 * folders are not written again. The same object when every entry is own.
 */
export function withOwnAssetsOnly(
  book: Book,
  /** `Object.keys(book.assets)`, when the caller has them already. */
  ids: readonly string[] = Object.keys(book.assets),
): Book {
  const own = ownAssetIds(book)
  if (ids.every((assetId) => own.has(assetId))) {
    return book
  }
  const assets: Book['assets'] = {}
  for (const assetId of ids) {
    const asset = book.assets[assetId]
    if (asset !== undefined && own.has(assetId)) {
      assets[assetId] = asset
    }
  }
  return { ...book, assets }
}
