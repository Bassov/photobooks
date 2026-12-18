import type { Book, PrintProfile } from '../../core'
import { displayBookTitle } from '../../project'
import { pagesOfSpreads, sizeText } from '../editor/frame/barModel'

/** What the Finish sheet says of the book (Spec rd-prod-w6 §5 P39a "Lede", "Book's side"); the side's face is the
 *  open book's cover face (rd-prod-w5 §6 P35c, `CoverFaceHost`). */
export interface BookSideOf {
  /** The lede: the book's title, `Untitled book` when the stored one is empty. */
  lede: string
  /** `<w> × <h> cm`, `<n> pages`, `<Shop> print shop` (the bar's size button's words). */
  facts: readonly string[]
  /** The book's trim in mm: the kit's BookSide draws the book in its proportion (M292). */
  trim: { w: number; h: number }
}

export function bookSideOf(
  book: Book,
  profile: Pick<PrintProfile, 'name'>,
): BookSideOf {
  return {
    lede: displayBookTitle(book.title),
    facts: [
      sizeText(book.settings.trim),
      pagesOfSpreads(book.spreads.length),
      `${profile.name} print shop`,
    ],
    trim: { w: book.settings.trim.widthMm, h: book.settings.trim.heightMm },
  }
}
