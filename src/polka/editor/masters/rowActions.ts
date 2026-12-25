import { nextParentId, nextParentLetter } from '../../../core'
import { bookPageNumberPosition } from '../../../core/pageNumbers'
import { dispatchBookOp, getBookStoreSnapshot } from '../../../editor/bookStore'
import { deletedSentence } from '../../kitMasters'
import { say } from '../state/toasts'
import {
  defaultLetter,
  masterName,
  parentOfLetter,
  usedPages,
} from './mastersModel'

/** The toast of a deleted master: one at a time. */
const MASTER_DELETED = 'master-deleted'

/** The step's name (`addParent`'s own). */
const NEW_MASTER = 'New master'

function readBook() {
  return getBookStoreSnapshot().book
}

/** `New master` (Spec rd-prod-w4 §6 P31a): an `Untitled` master that stores its letter, its page numbers on at the
 *  book's place (rd-prod-w4 M330, the kit's `New master`), one step; the letter it takes. */
export function newMaster(): string {
  const book = readBook()
  const letter = nextParentLetter(book)
  const parentId = nextParentId(book)
  const step = `new-master:${parentId}`
  dispatchBookOp(
    { type: 'addParent', id: parentId, name: 'Untitled', letter: true },
    step,
  )
  dispatchBookOp(
    {
      type: 'setParentPageNumbers',
      parentId,
      position: bookPageNumberPosition(book),
    },
    step,
    NEW_MASTER,
  )
  return letter
}

/** Rename: trimmed; an empty name or the one it reads (`Untitled` for the engine's own) keeps the master's. The
 *  engine trims and keeps a blank or stored name itself. */
export function renameMaster(
  letter: string,
  name: string,
  historyKey?: string,
): void {
  const parent = parentOfLetter(readBook(), letter)
  if (parent === undefined || name.trim() === masterName(parent)) {
    return
  }
  dispatchBookOp(
    { type: 'renameParent', parentId: parent.id, name },
    historyKey,
  )
}

/** `Default for new spreads`; true when the default moved (the row then says so). */
export function defaultMaster(letter: string): boolean {
  const book = readBook()
  const parent = parentOfLetter(book, letter)
  if (parent === undefined || parent.id === book.defaultParentId) {
    return false
  }
  dispatchBookOp({ type: 'setDefaultParent', parentId: parent.id })
  return true
}

/** `Delete` on a master that is not the default: its spreads take the default, the toast says so with `Undo`. */
export function deleteMaster(letter: string): void {
  const book = readBook()
  const parent = parentOfLetter(book, letter)
  if (parent === undefined || parent.id === book.defaultParentId) {
    return
  }
  const def = defaultLetter(book)
  // with no default the spreads take no master: the sentence names none
  const pages = def === '' ? [] : usedPages(book, parent.id)
  dispatchBookOp({ type: 'removeParent', parentId: parent.id, to: 'default' })
  say({
    key: MASTER_DELETED,
    text: deletedSentence(letter, pages, def),
    undoStep: true,
  })
}

/** A book whose masters hold photo frames gives them to its spreads (P30b; no step). With none the engine keeps
 *  the book and the store publishes nothing. */
export function photosOut(): void {
  dispatchBookOp({ type: 'moveParentPhotosToSpreads' })
}
