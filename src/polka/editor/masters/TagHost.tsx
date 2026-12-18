import { useSyncExternalStore } from 'react'
import type { Book } from '../../../core'
import {
  getLayoutBookSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { TagMenu, type RowMaster } from '../../kitMasters'
import { spreadChanges } from './items/changes'
import { masterOf, rowMasters } from './mastersModel'
import { editMaster } from './edit/open'
import { tagOpener } from './state/edit'
import { applyMaster } from './useApplyMaster'

/** The book's masters, once per book for all of its tags. */
const listed = new WeakMap<Book, RowMaster[]>()
function mastersOf(book: Book): RowMaster[] {
  let masters = listed.get(book)
  if (masters === undefined) {
    masters = rowMasters(book)
    listed.set(book, masters)
  }
  return masters
}

/**
 * A spread's master tag in its label row (Spec rd-prod-w4 §6 P31b): kit `TagMenu` over the book's masters, the
 * spread's ticked (`None` when it has none, then no last row). A pick goes through `applyMaster`; `Edit master A`
 * opens that master's page (P32a), whose `Done` gives this tag the focus again. Tab from the focused spread goes to its tag and Shift Tab back (the kit's).
 */
export function TagHost({ index, pages }: { index: number; pages: string }) {
  const book = useSyncExternalStore(subscribeBookStore, getLayoutBookSnapshot)
  const spread = book.spreads[index]
  if (spread === undefined) return null
  const masters = mastersOf(book)
  const letter = masterOf(book, spread)
  const master = masters.find((m) => m.letter === letter)
  return (
    <TagMenu
      masters={masters}
      pages={pages}
      {...(master && { master })}
      changed={spreadChanges(book, spread.id).length}
      onPick={(next) => {
        applyMaster(spread.id, next)
      }}
      onEdit={(on) => {
        editMaster(on, { opener: tagOpener(pages) })
      }}
    />
  )
}
