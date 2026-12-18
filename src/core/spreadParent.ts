import { pageLabel } from './pages'
import type { Book, ParentSpread, Spread } from './schema'

/**
 * The spread's parent: `parentId` when set, else the book default; `null`
 * (None) or an id with no parent resolves to none.
 */
export function spreadParent(
  book: Book,
  spread: Spread,
): ParentSpread | undefined {
  const id =
    spread.parentId === undefined ? book.defaultParentId : spread.parentId
  return book.parents?.find((parent) => parent.id === id)
}

/** The live part `Spread` on a master's own page (Spec rd-prod-w4 §7 P32b): the pages of the first spread that takes
 *  it, in the pager's words without `Pages`; `Spread`, the part's name, when no spread takes it. */
export function parentPages(book: Book, parentId: string): string {
  const index = book.spreads.findIndex(
    (spread) => spreadParent(book, spread)?.id === parentId,
  )
  return index < 0 ? 'Spread' : pageLabel(index, book.spreads.length)
}
