import { pageLabel, type Book, type Spread } from '../../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  undoBook,
} from '../../../editor/bookStore'
import { UNDO_KEY } from '../../kit'
import { keptSentence } from '../../kitMasters'
import { editorToasts, say, take } from '../state/toasts'
import { keptCount, spreadChanges } from './items/changes'
import { masterOf, parentOfLetter } from './mastersModel'

/** The spread's copies of its master's items: the changed rows of its list (`spreadChanges`). Hidden ones are not
 *  counted: another master forgets them. */
export function copiesOf(book: Book, spread: Spread): number {
  return keptCount(spreadChanges(book, spread.id))
}

/** The master toast standing now: its key and words (an Undo toast takes the kit's fixed key). */
let standing: { key: string; text: string } | null = null

/** The spread's standing master toast leaves at once (the next change of that spread says nothing). */
function takeStanding(key: string): void {
  const was = standing
  // another spread's change leaves this one's standing toast as it is
  if (was?.key !== key) return
  standing = null
  const toast = editorToasts.visible.find((t) => t.key === UNDO_KEY)
  if (toast?.text === was.text) take(UNDO_KEY)
}

/**
 * The one way a spread takes another master (Spec rd-prod-w4 §6 P31b): a pick in its tag's menu, a master dropped on
 * it, and the Spread panel's select (P31c). `letter` null is `None`. The spread's copies stay as its own (the
 * engine's `setSpreadParent`); with n > 0 the toast says so with `Undo`, keyed by the spread, so its next master
 * change takes the standing one away at once; with none nothing is said. The master it has, or an unknown one,
 * changes nothing.
 */
export function applyMaster(spreadId: string, letter: string | null): void {
  const book = getBookStoreSnapshot().book
  const at = book.spreads.findIndex((s) => s.id === spreadId)
  const spread = book.spreads[at]
  const parent = letter === null ? null : parentOfLetter(book, letter)
  if (
    spread === undefined ||
    parent === undefined ||
    masterOf(book, spread) === letter
  ) {
    return
  }
  const n = copiesOf(book, spread)
  dispatchBookOp({
    type: 'setSpreadParent',
    spreadId,
    parentId: parent?.id ?? null,
  })
  const key = `master:${spreadId}`
  if (n === 0) {
    takeStanding(key)
    return
  }
  const text = keptSentence(pageLabel(at, book.spreads.length), letter, n)
  say({ key, text, undo: undoBook })
  standing = { key, text }
}
