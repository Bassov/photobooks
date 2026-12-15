import { useEffect, useState } from 'react'
import {
  PDF_OPTIONS_KEY,
  readPdfOptions,
  writePdfOptions,
} from '../../editor/finish/pdfOptions'
import {
  getProjectSessionSnapshot,
  listLibraryBooks,
} from '../../editor/projectSession'
import type { PdfOptionsValue } from '../kitFinish'
import { optionsOf, storedOf } from './pdfModel'

/** The ids already kept: until the library's books are read, no entry is dropped. */
function keptIds(): string[] {
  try {
    return Object.keys(
      JSON.parse(localStorage.getItem(PDF_OPTIONS_KEY) ?? '{}') as object,
    )
  } catch {
    return []
  }
}

/** The open library's book ids, read again for each book (`null` until read, or with no library open). */
function useLibraryIds(bookId: string): readonly string[] | null {
  const [ids, setIds] = useState<readonly string[] | null>(null)
  useEffect(() => {
    if (!getProjectSessionSnapshot().libraryOpen) return
    // a listing that ends after the card closed is set on nothing (React drops it)
    void listLibraryBooks().then(
      (listed) => {
        if (listed.ok) setIds(listed.value.map(({ id }) => id))
      },
      () => undefined,
    )
  }, [bookId])
  return ids
}

/**
 * The PDF options kept for the book (Spec rd-prod-w6 §6 P40, P42a's `pdfOptions`): read for `bookId`, written at
 * each change, the open row included, so they are as left at the next visit and after a reload. A store that
 * keeps nothing (full, blocked) leaves the choice to this card until it closes.
 */
export function usePdfOptions(
  bookId: string,
): [PdfOptionsValue, (value: PdfOptionsValue) => void] {
  const [chosen, setChosen] = useState<{
    bookId: string
    value: PdfOptionsValue
  } | null>(null)
  const ids = useLibraryIds(bookId)
  const value =
    chosen?.bookId === bookId ? chosen.value : optionsOf(readPdfOptions(bookId))
  const set = (next: PdfOptionsValue) => {
    setChosen({ bookId, value: next })
    writePdfOptions(bookId, storedOf(next), ids ?? keptIds())
  }
  return [value, set]
}
