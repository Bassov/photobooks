import { useEffect, useState, useSyncExternalStore } from 'react'
import { bookPrintProfile } from '../../core'
import {
  getBookPrintProfiles,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../editor/bookStore'
import { loadFinishHosting } from '../../editor/finish/hosting'
import type { HostingSummary } from '../../publish/credentials'
import { goesTo } from '../kitFinish'
import { bookSideOf, type BookSideOf } from './bookSide'

/** The hosting's address as the card names it (`photos.example.com`). */
export function hostOf(publicBaseUrl: string): string {
  try {
    return new URL(publicBaseUrl).host
  } catch {
    return publicBaseUrl
  }
}

/** Publish's line at rest: where the book goes, `null` with no hosting (the card says what publishing needs). */
export function publishLineOf(
  title: string,
  hosting: HostingSummary | null,
): string | null {
  return hosting === null ? null : goesTo(title, hostOf(hosting.publicBaseUrl))
}

/** What the open sheet draws beside the PDF card (Spec rd-prod-w6 §5 P39a; the PDF card is `PdfCard`). */
export interface FinishView {
  side: BookSideOf
  /** Publish's line, `null` with no hosting (also while the hosting is read). */
  publishLine: string | null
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

/** The open sheet's side and Publish's line from the book and the hosting. */
export function useFinish(): FinishView {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const profile = bookPrintProfile(book, getBookPrintProfiles())
  const hosting = useHosting()
  const side = bookSideOf(book, profile)
  return {
    side,
    publishLine: publishLineOf(side.lede, hosting),
  }
}
