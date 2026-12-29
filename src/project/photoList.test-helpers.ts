import { serializeBook, type Asset, type Book } from '../core'

/** `photos.json` as the writer will write it: every tray id in order, a record for each. */
export interface PhotoListFile {
  version: 1
  bookId: string
  gallery: string[]
  assets: Record<string, Asset>
}

const pick = (assets: Book['assets'], ids: Iterable<string>) =>
  Object.fromEntries(
    [...ids].flatMap((id) => {
      const asset = assets[id]
      return asset === undefined ? [] : [[id, asset] as const]
    }),
  )

/**
 * The two files of the split shape (the accepted design's slice A, which
 * photo-list-write ships): `book.json` with the photos it uses and
 * `photoList`, and `photos.json` with the whole tray. Tests build the shape
 * with it; nothing in the app writes it yet.
 */
export function splitPhotoList(book: Book): {
  bookJson: Record<string, unknown>
  photosJson: PhotoListFile
} {
  const whole = serializeBook(book) as Book
  const used = new Set(
    // A save without a tray keeps exactly the photos the book shows.
    Object.keys((serializeBook({ ...whole, gallery: [] }) as Book).assets),
  )
  return {
    bookJson: {
      ...whole,
      assets: pick(whole.assets, used),
      gallery: whole.gallery.filter((id) => used.has(id)),
      photoList: { count: whole.gallery.length },
    },
    photosJson: {
      version: 1,
      bookId: whole.id,
      gallery: [...whole.gallery],
      assets: pick(whole.assets, whole.gallery),
    },
  }
}
