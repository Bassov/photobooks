import { useSyncExternalStore } from 'react'
import { parentLetter, type Book } from '../../../core'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { MasterSection, type MasterChoice } from '../../kitDesign'
import { masterName, masterOf } from './mastersModel'
import { editMaster } from './edit/open'
import './section.css'
import { applyMaster } from './useApplyMaster'

function readBook(): Book {
  return getBookStoreSnapshot().book
}

function noop(): void {
  // the changed items' list and its resets are P33b's
}

/** The book's masters as the select lists them (`A Untitled`, `B Chapter`), keyed by letter. */
function choicesOf(book: Book): MasterChoice[] {
  return (book.parents ?? []).map((parent) => {
    const letter = parentLetter(book, parent)
    return { id: letter, letter, name: masterName(parent) }
  })
}

/**
 * The Master section of the Spread panel (Spec rd-prod-w4 §6 P31c): kit `MasterSection` over the book's masters,
 * the spread's own ticked (`None` when it has none, then `Edit master` is off). A pick goes through `applyMaster`,
 * as a tag's pick and a drop do. `Edit master` opens the master's page (P32a), whose `Done` comes back to this spread; the changed items' list
 * is P33b's.
 */
export function SectionHost({ spreadId }: { spreadId: string }) {
  const book = useSyncExternalStore(subscribeBookStore, readBook)
  const spread = book.spreads.find((s) => s.id === spreadId)
  if (spread === undefined) return null
  return (
    <MasterSection
      masters={choicesOf(book)}
      master={masterOf(book, spread)}
      onMaster={(letter) => {
        applyMaster(spreadId, letter)
      }}
      onEdit={() => {
        editMaster(masterOf(book, spread))
      }}
      changes={[]}
      onReset={noop}
      onResetAll={noop}
    />
  )
}
