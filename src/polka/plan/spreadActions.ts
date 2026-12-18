import { getSinglePageSide } from '../../core/geometry/spreadSize'
import { pageLabel } from '../../core/pages'
import type { Book } from '../../core/schema'
import { placementCountByAsset } from '../../core/selectors/placements'
import { spreadFrames } from '../../core/update'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getSpreadIdsSnapshot,
  undoBook,
} from '../../editor/bookStore'
import { say } from '../editor/state/toasts'
import type { SpreadActions } from '../kitBook'
import { moveBy } from './planKeys'

/** The toast of a deleted spread: one at a time. */
export const SPREAD_DELETED = 'spread-deleted'

/** `n photos are` / `1 photo is`. */
function photosAre(n: number): string {
  return n === 1 ? '1 photo is' : `${String(n)} photos are`
}

/** The photos the book holds, each once. */
function placedCount(book: Book): number {
  return placementCountByAsset(book).size
}

/** Photos on spread `index` of `before` that `after` holds nowhere: they went back to the tray. */
function lostFrom(before: Book, after: Book, index: number): number {
  const held = placementCountByAsset(after)
  const gone = new Set<string>()
  for (const frame of before.spreads
    .slice(index, index + 1)
    .flatMap(spreadFrames)) {
    if (frame.assetId !== undefined && !held.has(frame.assetId)) {
      gone.add(frame.assetId)
    }
  }
  return gone.size
}

/**
 * The words after the spread at `index` of `before` left (rd-prod-w2-1 §4): `back` photos are back in the tray
 * (placed before minus after). A pair says its pages; a single first or last page says `Page`, and names its
 * neighbour, the new end, when that lost photos to the tray (the engine lays a neighbour out again only when its
 * page count changed, pair to page).
 */
function deletedWords(before: Book, after: Book, index: number): string {
  const count = before.spreads.length
  const back = placedCount(before) - placedCount(after)
  const tail =
    back === 0
      ? ''
      : back === 1
        ? ' Its photo is back in the tray.'
        : ` Its ${String(back)} photos are back in the tray.`
  const side = getSinglePageSide(index, count)
  if (side === null) {
    // the kit's `deletedText` (Designer parity rd-prod-w2 M304): a pair is a spread, not its pages
    return `Spread deleted.${tail}`
  }
  // the neighbour: after page 1, before the last page; its place once the page is gone
  const was = side === 'right' ? 1 : index - 1
  const now = side === 'right' ? 0 : was
  if (lostFrom(before, after, was) === 0) {
    return `Page deleted.${tail}`
  }
  return `Page deleted. Pages ${pageLabel(was, count)} are page ${pageLabel(now, count - 1)} now. ${photosAre(back)} back in the tray.`
}

function deleteAt(index: number): void {
  const before = getBookStoreSnapshot().book
  const spreadId = before.spreads[index]?.id
  // the engine keeps a book's last spread: Delete does nothing there
  if (spreadId === undefined || before.spreads.length <= 1) {
    return
  }
  dispatchBookOp({ type: 'removeSpread', spreadId })
  const text = deletedWords(before, getBookStoreSnapshot().book, index)
  say({ key: SPREAD_DELETED, text, undo: undoBook })
}

/**
 * A spread's label row in the whole book (Spec rd-prod-w2 §7, rd-prod-w2-1
 * §4): the "…" menu's `Add spread after`, `Duplicate`, `Delete` (and Del)
 * through the book's ops, the engine laying a single end out again; a delete
 * told by a toast with `Undo`; Alt ↑ ↓ by `moveBy`. Shuffle stays off until
 * the layouts land (its button is `shuffleOff`).
 */
export const spreadActions: SpreadActions = {
  onShuffle: () => undefined,
  onAdd: (index) => {
    dispatchBookOp({ type: 'addSpread', index: index + 1 })
  },
  onDuplicate: (index) => {
    const spreadId = getSpreadIdsSnapshot()[index]
    if (spreadId !== undefined) {
      dispatchBookOp({ type: 'duplicateSpread', spreadId })
    }
  },
  onDelete: deleteAt,
  onMove: moveBy,
}
