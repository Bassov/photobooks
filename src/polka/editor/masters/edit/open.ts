import { getBookStoreSnapshot } from '../../../../editor/bookStore'
import { parentOfLetter } from '../mastersModel'
import { openMaster } from '../state/edit'

/** Opens the master with this letter (a tag's `Edit master A`, the Section's `Edit master`, the row's master);
 *  nothing when the book has no such master. */
export function editMaster(
  letter: string | null,
  opts: { picked?: boolean; opener?: string } = {},
): void {
  if (letter === null) return
  const parent = parentOfLetter(getBookStoreSnapshot().book, letter)
  if (parent !== undefined) openMaster(parent.id, opts)
}
