import { useEffect, useState, useSyncExternalStore } from 'react'
import { bookPrintProfile } from '../../core'
import {
  getBookPrintProfiles,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../editor/bookStore'
import { loadFinishHosting } from '../../editor/finish/hosting'
import type { HostingSummary } from '../../publish/credentials'
import { bookSideOf, type BookSideOf } from './bookSide'

/** What the open sheet draws beside its cards (Spec rd-prod-w6 §5 P39a): the book's side, and what Publish and
 *  the website card need of the book and the hosting (§7 P41). */
export interface FinishView {
  side: BookSideOf
  bookId: string
  /** The hosting summary, `null` with no hosting (also while the hosting is read). */
  hosting: HostingSummary | null
}

const readBook = () => getBookStoreSnapshot().book

/** The hosting summary, read once per opening. */
function useHosting(): HostingSummary | null {
  const [hosting, setHosting] = useState<HostingSummary | null>(null)
  useEffect(() => {
    // a summary read after the sheet closed is set on nothing (React drops it)
    void loadFinishHosting()
      .catch(() => null)
      .then(setHosting)
  }, [])
  return hosting
}

/** The open sheet's side, the book and the hosting. */
export function useFinish(): FinishView {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const profile = bookPrintProfile(book, getBookPrintProfiles())
  const hosting = useHosting()
  return { side: bookSideOf(book, profile), bookId: book.id, hosting }
}
