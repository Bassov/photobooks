import type { Book, PrintProfile } from '../../core'
import {
  bookSummaryFromBook,
  displayBookTitle,
  type BookSummary,
} from '../../project'
import { pagesOfSpreads, sizeText } from '../editor/frame/barModel'

/** The side's book is 300 × 225 (4 : 3); `TileCover` takes its width at 160 tall. */
export const FACE_W = Math.round((160 * 4) / 3)

/** What the Finish sheet says of the book (Spec rd-prod-w6 §5 P39a "Lede", "Book's side"). */
export interface BookSideOf {
  /** The lede: the book's title, `Untitled book` when the stored one is empty. */
  lede: string
  /** The front as P05's `TileCover` draws it. */
  summary: BookSummary
  /** `<w> × <h> cm`, `<n> pages`, `<Shop> print shop` (the bar's size button's words). */
  facts: readonly string[]
}

export function bookSideOf(
  book: Book,
  profile: Pick<PrintProfile, 'name'>,
): BookSideOf {
  return {
    lede: displayBookTitle(book.title),
    summary: bookSummaryFromBook(book),
    facts: [
      sizeText(book.settings.trim),
      pagesOfSpreads(book.spreads.length),
      `${profile.name} print shop`,
    ],
  }
}
