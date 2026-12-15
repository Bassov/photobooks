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

/** The library's book ids, read once while a library is open (`null` until read, or with none). */
function useLibraryIds(): readonly string[] | null {
  const [ids, setIds] = useState<readonly string[] | null>(null)
  useEffect(() => {
    if (!getProjectSessionSnapshot().libraryOpen) return
    let live = true
    void listLibraryBooks()
      .then((listed) => {
        if (live && listed.ok) setIds(listed.value.map(({ id }) => id))
      })
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [])
  return ids
}

/**
 * The PDF options kept for the book (Spec rd-prod-w6 §6 P40, P42a's `pdfOptions`): read for `bookId`, written at
 * each change, the open row included, so they are as left at the next visit and after a reload.
 */
export function usePdfOptions(
  bookId: string,
): [PdfOptionsValue, (value: PdfOptionsValue) => void] {
  const [kept, setKept] = useState(() => ({
    bookId,
    value: optionsOf(readPdfOptions(bookId)),
  }))
  const ids = useLibraryIds()
  const value =
    kept.bookId === bookId ? kept.value : optionsOf(readPdfOptions(bookId))
  const set = (next: PdfOptionsValue) => {
    setKept({ bookId, value: next })
    writePdfOptions(bookId, storedOf(next), ids ?? keptIds())
  }
  return [value, set]
}
