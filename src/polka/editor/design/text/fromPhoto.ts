import { pageLabel, type Book, type Frame, type Spread } from '../../../../core'
import type { FromPhoto } from '../../../kitDesign'

/* A text frame's `From photo` rows (Spec rd-prod-w3 §10 P27d; the kit's `fromPhotos`): the spread's own photo frames
   (every frame that is not text, a photo in it or not) in reading order, the left page first, then top to bottom,
   then left to right; `Photo on page 7`, the next on the same page `Photo 2 on page 7`. */

/** Frames whose tops differ by less than this share of the page's height stand on one row (the kit's 1 %). */
const ROW = 0.01

/** The spread's photo frames as `From photo` names them; none when the spread has none (or is not in the book). */
export function fromPhotos(book: Book, spread: Spread): FromPhoto[] {
  const index = book.spreads.findIndex((s) => s.id === spread.id)
  if (index < 0) return []
  const pages = pageLabel(index, book.spreads.length)
  const [left = pages, right = left] = pages.split('–')
  const fold = book.settings.trim.widthMm
  const rowMm = ROW * book.settings.trim.heightMm
  const side = (f: Frame) => (f.rect.x >= fold ? 1 : 0)
  const photos = spread.frames
    .filter((f) => f.kind !== 'text')
    .sort(
      (a, b) =>
        side(a) - side(b) ||
        (Math.abs(a.rect.y - b.rect.y) > rowMm
          ? a.rect.y - b.rect.y
          : a.rect.x - b.rect.x),
    )
  const seen = new Map<string, number>()
  return photos.map((f) => {
    const page = side(f) === 1 ? right : left
    const n = (seen.get(page) ?? 0) + 1
    seen.set(page, n)
    return {
      id: f.id,
      label:
        n === 1
          ? `Photo on page ${page}`
          : `Photo ${String(n)} on page ${page}`,
    }
  })
}
