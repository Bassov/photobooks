import type { Asset, Book } from '../../core'
import { getAssetPixelSizeSnapshot, getBookStoreSnapshot } from '../bookStore'

interface PixelSize {
  widthPx: number
  heightPx: number
}

/**
 * The book as the print check reads it (round 98 M294): each asset with the pixel size the editor knows, decoded
 * this session or else the asset's record. Import keeps decoded sizes in the session, not in the book, so the
 * record alone left the check without its ppi rows while the tray counted the same photos low-res. Assets the
 * lookup knows nothing new about keep their record; with none changed the book is returned as is.
 */
export function withPixelSizes(
  book: Book,
  sizeOf: (assetId: string) => PixelSize | undefined,
): Book {
  let assets: Record<string, Asset> | null = null
  for (const [id, asset] of Object.entries(book.assets)) {
    const size = sizeOf(id)
    if (
      size === undefined ||
      (asset.widthPx === size.widthPx && asset.heightPx === size.heightPx)
    ) {
      continue
    }
    assets ??= { ...book.assets }
    assets[id] = { ...asset, widthPx: size.widthPx, heightPx: size.heightPx }
  }
  return assets === null ? book : { ...book, assets }
}

/** The open book for the check: its photos' sizes as the tray's low-res count reads them. */
export function openBookForCheck(): Book {
  return withPixelSizes(getBookStoreSnapshot().book, getAssetPixelSizeSnapshot)
}
