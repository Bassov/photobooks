import type { Book } from '../../../core'
import { pagesOf } from './useRemove'

/** A placed tile's tooltip in Design (M320, the kit's `placeWords`): `On pages 7–8`, `On page 8` on a spread of one
 *  page; `null` (the file name) for a photo no spread's frame holds. */
export function tileTip(book: Book, assetId: string): string | null {
  const pages = pagesOf(book, assetId)
  if (pages === null) return null
  return pages.includes('–') ? `On pages ${pages}` : `On page ${pages}`
}
