import { clearRemovedCoverAssets } from './cover'
import { unplaceAssets } from './ops/gallery'
import type { Book } from './schema'
import { spreadFrames } from './update'

export interface DeadRefsResult {
  book: Book
  /** Distinct photo ids that were emptied (0: the same `book`). */
  emptied: number
}

/**
 * Photo ids that a frame (local copies too), cover panel or endpaper shows
 * but `assets` no longer holds. Text frames are left to the invariants.
 */
export function deadAssetIds(book: Book): Set<string> {
  const dead = new Set<string>()
  const check = (assetId: string | undefined): void => {
    if (assetId !== undefined && !Object.hasOwn(book.assets, assetId)) {
      dead.add(assetId)
    }
  }
  for (const spread of book.spreads) {
    for (const frame of spreadFrames(spread)) {
      if (frame.kind !== 'text') {
        check(frame.assetId)
      }
    }
  }
  check(book.cover.front.assetId)
  check(book.cover.spine.assetId)
  check(book.cover.back.assetId)
  check(book.endpapers.front.assetId)
  check(book.endpapers.back.assetId)
  return dead
}

/**
 * Empty every frame, cover panel and endpaper whose photo left `assets`
 * (a removed photo brought back by Undo/Redo, or a book saved that way).
 * One pass over the book; the same object when nothing is dead.
 */
export function dropDeadAssetRefs(book: Book): DeadRefsResult {
  const dead = deadAssetIds(book)
  if (dead.size === 0) {
    return { book, emptied: 0 }
  }
  return {
    book: unplaceAssets(clearRemovedCoverAssets(book, dead), dead),
    emptied: dead.size,
  }
}

const emptiedAtLoad = new WeakMap<Book, number>()

/** Remember that `book` came out of a load with `emptied` dead photos dropped. */
export function noteEmptiedOnLoad(book: Book, emptied: number): void {
  if (emptied > 0) {
    emptiedAtLoad.set(book, emptied)
  }
}

/** How many dead photos the load of `book` emptied (0 for a clean book). */
export function emptiedOnLoad(book: Book): number {
  return emptiedAtLoad.get(book) ?? 0
}
