import { tryCacheKeyFromAsset } from '../assets/cacheKey'
import { BARE_PLATE_RATIO, type Book } from '../core'

type Asset = Book['assets'][string]
import { coverCropMove, orientedAspect } from '../core/pdf/pdfGeometry'
import type { BookSummary } from './types'

/** Build a list summary from a parsed book document. */
export function bookSummaryFromBook(
  book: Book,
  options?: { editedAtMs?: number },
): BookSummary {
  const summary: BookSummary = {
    id: book.id,
    title: book.title ?? '',
    spreadCount: book.spreads.length,
    pageWidthMm: book.settings.trim.widthMm,
    pageHeightMm: book.settings.trim.heightMm,
    coverBackFill: book.cover.style.backFill,
    coverTitleFont: book.cover.style.titleFont,
  }
  if (options?.editedAtMs !== undefined) {
    summary.editedAtMs = options.editedAtMs
  }
  const { assetId, crop } = book.cover.front
  const coverAsset = assetId === undefined ? undefined : book.assets[assetId]
  if (coverAsset === undefined) return summary
  const coverCacheKey = tryCacheKeyFromAsset(coverAsset)
  if (coverCacheKey !== undefined) {
    summary.coverCacheKey = coverCacheKey
    if (crop !== undefined) {
      summary.coverCenter = { x: crop.center.x, y: crop.center.y }
      const { widthMm, heightMm } = book.settings.trim
      const trim = { x: 0, y: 0, width: widthMm, height: heightMm }
      const move = coverCropMove(trim, crop, ratioOf(coverAsset))
      if (move !== undefined) summary.coverCrop = move
    }
  }
  return summary
}

/** The photo's width over its height, its EXIF turn applied; a bare plate's with no size (as the Cover screen). */
function ratioOf({ widthPx = 0, heightPx = 0, orientation }: Asset): number {
  return widthPx > 0 && heightPx > 0
    ? orientedAspect(widthPx, heightPx, orientation)
    : BARE_PLATE_RATIO
}
