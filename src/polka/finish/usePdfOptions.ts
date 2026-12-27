import { useState } from 'react'
import { readPdfOptions, writePdfOptions } from '../../editor/finish/pdfOptions'
import type { PdfOptionsValue } from '../kitFinish'
import { optionsOf, storedOf } from './pdfModel'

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
  const value =
    chosen?.bookId === bookId ? chosen.value : optionsOf(readPdfOptions(bookId))
  const set = (next: PdfOptionsValue) => {
    setChosen({ bookId, value: next })
    writePdfOptions(bookId, storedOf(next))
  }
  return [value, set]
}
