import {
  pageLabel,
  pageNumberPosition,
  parentAsSpread,
  parentLetter,
  resolveParentGrid,
  spreadParent,
  type Book,
  type ParentSpread,
  type Spread,
} from '../../../core'
import type { MasterLook, RowMaster } from '../../kitMasters'
import type { DesignGrid, SpreadMm } from '../../kitDesign'

/** A master's name in the new tree (Spec rd-prod-w4 §4, Designer decision): the engine's own `Master A` (`addParent`
 *  without a name: nobody typed it) reads `Untitled`; any other name reads as stored. */
export function masterName(parent: ParentSpread): string {
  return /^Master [A-Z]+$/.test(parent.name) ? 'Untitled' : parent.name
}

/** The master a spread takes (its own, else the book's default), by letter; `null`: none. */
export function masterOf(book: Book, spread: Spread): string | null {
  const parent = spreadParent(book, spread)
  return parent === undefined ? null : parentLetter(book, parent)
}

/** The book's master with this letter. */
export function parentOfLetter(
  book: Book,
  letter: string,
): ParentSpread | undefined {
  return (book.parents ?? []).find((p) => parentLetter(book, p) === letter)
}

/** The default master's letter; `''` when the book has none (no master is ticked). */
export function defaultLetter(book: Book): string {
  const parent = (book.parents ?? []).find((p) => p.id === book.defaultParentId)
  return parent === undefined ? '' : parentLetter(book, parent)
}

/** The pages (`7–8`) of the spreads that take this master, in the book's order. */
export function usedPages(book: Book, parentId: string): string[] {
  const count = book.spreads.length
  return book.spreads.flatMap((spread, i) =>
    spreadParent(book, spread)?.id === parentId ? [pageLabel(i, count)] : [],
  )
}

/** The spread's size in mm: a pair of trim pages. */
export function spreadMmOf(book: Book): SpreadMm {
  const { widthMm, heightMm } = book.settings.trim
  return { w: widthMm * 2, h: heightMm }
}

/** The engine's grid in the kit's words. */
function designGrid(grid: Book['layoutGrid']): DesignGrid {
  return {
    cols: grid.columns,
    rows: grid.rows,
    gutter: grid.columnGutterMm,
    rowGap: grid.rowGutterMm,
    margins: { ...grid.margins },
  }
}

/** The master's grid as the kit draws it: the book's grid with the master's fields over it. */
export function masterGrid(book: Book, parent: ParentSpread): DesignGrid {
  return designGrid(
    resolveParentGrid(book, { ...parentAsSpread(parent), parentId: parent.id }),
  )
}

/** The book's masters as the row shows them, in the book's order (Spec rd-prod-w4 §5). */
export function rowMasters(book: Book): RowMaster[] {
  return (book.parents ?? []).map((parent) => ({
    letter: parentLetter(book, parent),
    name: masterName(parent),
    used: usedPages(book, parent.id).length,
    grid: masterGrid(book, parent),
    numbers: pageNumberPosition(parent) !== null,
  }))
}

/** A row master's paper by value: its grid (the book's when it has none) and page-number switch; its texts are the
 *  engine's (`paper`). */
export function lookOf(book: Book, master: RowMaster): MasterLook {
  return {
    grid: master.grid ?? designGrid(book.layoutGrid),
    numbers: master.numbers ?? false,
  }
}
