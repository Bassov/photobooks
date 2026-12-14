import { pageLabel } from '../../core/pages'
import {
  dispatchBookOp,
  getSpreadIdsSnapshot,
  undoBook,
} from '../../editor/bookStore'
import { say } from '../editor/state/toasts'
import type { SpreadActions } from '../kitBook'
import { moveBy, pagesWords } from './planKeys'

/** The toast of a deleted spread: one at a time. */
export const SPREAD_DELETED = 'spread-deleted'

function deleteAt(index: number): void {
  const ids = getSpreadIdsSnapshot()
  const spreadId = ids[index]
  // the engine keeps a book's last spread: Delete does nothing there
  if (spreadId === undefined || ids.length <= 1) {
    return
  }
  const pages = pagesWords(pageLabel(index, ids.length))
  dispatchBookOp({ type: 'removeSpread', spreadId })
  say({ key: SPREAD_DELETED, text: `${pages} deleted`, undo: undoBook })
}

/**
 * A spread's label row in the whole book (Spec rd-prod-w2 §7): the "…"
 * menu's `Add spread after`, `Duplicate`, `Delete` (and Del) through the
 * book's ops, a delete told by a toast with `Undo`; Alt ↑ ↓ by `moveBy`.
 * Shuffle stays off until the layouts land (its button is `shuffleOff`).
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
