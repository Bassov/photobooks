import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  bookCoverGeometry,
  bookPrintProfile,
  pagesOf,
  type Book,
} from '../../core'
import {
  getBookPrintProfiles,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../editor/bookStore'
import { fmtN, mmToCm } from '../../editor/editorChromePanels'
import { loadFinishHosting } from '../../editor/finish/hosting'
import { readPdfOptions, type PdfOptions } from '../../editor/finish/pdfOptions'
import type { PrintLayout } from '../../editor/print/printText'
import type { HostingSummary } from '../../publish/credentials'
import {
  goesTo,
  makes,
  OPTIONS_WORDS,
  type Booklet,
  type CheckState,
  type PdfOptionsValue,
} from '../kitFinish'
import { bookSideOf, type BookSideOf } from './bookSide'
import { useCheck } from './useCheck'

const BOOKLET_OF: Readonly<Record<PdfOptions['layout'], Booklet>> = {
  single: 'None',
  '2up': '2 pages a side',
  '4up': '4 pages a side',
}

/** The options kept for the book (P42a's `pdfOptions`) as the kit's value. */
export function optionsOf(stored: PdfOptions): PdfOptionsValue {
  return {
    open: stored.open,
    booklet: BOOKLET_OF[stored.layout],
    bleed: stored.bleed,
  }
}

/** The layout the check runs for: a booklet prints no cover. */
export function layoutOf(booklet: Booklet): PrintLayout {
  if (booklet === '2 pages a side') return '2up'
  if (booklet === '4 pages a side') return '4up'
  return 'single'
}

/** Pages on one sheet printed both sides. */
const PAGES_PER_SHEET: Readonly<Record<Booklet, number>> = {
  None: 1,
  '2 pages a side': 4,
  '4 pages a side': 8,
}

/** The line under the open options: the book's pages, the booklet's sheets, the cover file with its spine. */
export function makesOf(value: PdfOptionsValue, book: Book): string {
  const pages = pagesOf(book.spreads.length)
  const cover = bookCoverGeometry(book)
  return makes(value, {
    pages,
    sheets: Math.ceil(pages / PAGES_PER_SHEET[value.booklet]),
    cover: `${fmtN(mmToCm(cover.coverW))} × ${fmtN(mmToCm(cover.trimH))} cm`,
  })
}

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

/** What the open sheet draws (Spec rd-prod-w6 §5 P39a). */
export interface FinishView {
  side: BookSideOf
  check: CheckState
  options: PdfOptionsValue
  onOptions: (value: PdfOptionsValue) => void
  bleedNote: string
  makes: string
  /** Publish's line, `null` with no hosting (also while the hosting is read). */
  publishLine: string | null
}

const readBook = () => getBookStoreSnapshot().book

/** The hosting summary, read once per opening. */
function useHosting(): HostingSummary | null {
  const [hosting, setHosting] = useState<HostingSummary | null>(null)
  useEffect(() => {
    let live = true
    void loadFinishHosting()
      .catch(() => null)
      .then((summary) => {
        if (live) setHosting(summary)
      })
    return () => {
      live = false
    }
  }, [])
  return hosting
}

/** The open sheet's props from the book, the check, the kept options and the hosting. */
export function useFinish(): FinishView {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const profile = bookPrintProfile(book, getBookPrintProfiles())
  const [options, setOptions] = useState(() =>
    optionsOf(readPdfOptions(book.id)),
  )
  const check = useCheck(layoutOf(options.booklet))
  const hosting = useHosting()
  const side = bookSideOf(book, profile)
  return {
    side,
    check,
    options,
    // the row opens and closes; its two controls are P40's
    onOptions: (value) => {
      setOptions((was) => ({ ...was, open: value.open }))
    },
    bleedNote: OPTIONS_WORDS.bleedOn(book.settings.bleedMm, profile.name),
    makes: makesOf(options, book),
    publishLine: publishLineOf(side.lede, hosting),
  }
}
