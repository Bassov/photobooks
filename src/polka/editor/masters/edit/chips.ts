import type { Book, ParentSpread } from '../../../../core'

/** One `#` chip over a master's paper, in fractions of the pair. */
export interface Chip {
  id: string
  /** The folio box's aligned edge (left, centre or right). */
  left: number
  /** The folio box's middle. */
  top: number
  align: 'left' | 'center' | 'right'
}

/** The page numbers' `#` chips of a master (Spec rd-prod-w4 §7 P32a): at the engine's folio boxes, on the edge the
 *  number is aligned to; none when the master shows no page numbers. They do not print. */
export function chipsOf(book: Book, parent: ParentSpread): Chip[] {
  const { widthMm, heightMm } = book.settings.trim
  const pairMm = widthMm * 2
  return (parent.pageNumbers ?? []).map(({ id, rect, align }) => {
    const side = align ?? 'left'
    const at =
      side === 'left'
        ? rect.x
        : side === 'right'
          ? rect.x + rect.width
          : rect.x + rect.width / 2
    return {
      id,
      left: at / pairMm,
      top: (rect.y + rect.height / 2) / heightMm,
      align: side,
    }
  })
}
