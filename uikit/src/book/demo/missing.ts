import type { ToastContent } from "../../ui/ToastRegion/toastQueue"
import { bookPhotoId, type SampleBook } from "./book"

/* Missing files in the sample book (rd-book hand-off 4.8, Spec B13): photos whose files left the folder keep their
   frames, marked `missing`; a book that opens with some says so in a toast. Sample data. */

/** The book's id of a tray photo: the tray numbers the sample's pictures bare (`book.ts` `bookPhotoId`). */
export const bookId = bookPhotoId

/** `book` with the photos of the tray ids `gone` marked missing (the same book when none is). */
export function withMissing(book: SampleBook, gone: readonly string[] | undefined): SampleBook {
  if (!gone?.length) return book
  const ids = new Set(gone.map(bookId))
  return {
    ...book,
    spreads: book.spreads.map((s) => ({
      ...s,
      photos: s.photos.map((p) => (p && ids.has(p.id) ? { ...p, missing: true } : p)),
    })),
  }
}

/** `book` with every frame holding the photo of book id `id` marked missing (the cover's missing file, M237: the
 *  file is gone, so each place drawing it says so), the same book when `id` is `null`. */
export function withMissingFile(book: SampleBook, id: string | null): SampleBook {
  if (id === null) return book
  return {
    ...book,
    spreads: book.spreads.map((s) => ({
      ...s,
      photos: s.photos.map((p) => (p?.id === id ? { ...p, missing: true } : p)),
    })),
  }
}

/** `book` with every frame holding the photo of book id `id` emptied (the cover's file removed from the book on
 *  another screen, M237), the same book when `id` is `undefined`. */
export function withoutFile(book: SampleBook, id: string | undefined): SampleBook {
  if (id === undefined) return book
  return {
    ...book,
    spreads: book.spreads.map((s) => ({ ...s, photos: s.photos.map((p) => (p?.id === id ? null : p)) })),
  }
}

/** The book id of the cover's photo when its file is missing (rd-cover 4.2, M232), else `null`: the one source the
 *  tray's count and the review read the cover from. */
export const coverGone = (cover: { photo: { id: string }; photoState?: string | undefined }): string | null =>
  cover.photoState === "missing" ? cover.photo.id : null

/** The book ids of the photos `book` holds whose files are missing, with the cover's photo when its file is gone
 *  (`coverGone`; rd-cover-3 4.1: it is in the tray's `1 missing` too). */
export function missingIds(book: SampleBook, cover: string | null = null): ReadonlySet<string> {
  const ids = book.spreads.flatMap((s) => s.photos.flatMap((p) => (p?.missing ? [p.id] : [])))
  return new Set(cover === null ? ids : [...ids, cover])
}

/** `photos` (the tray's) with the cover's missing photo marked missing (the Cover screen's tray: its frames' are
 *  the whole book's). */
export function withMissingCover<P extends { id: string }>(
  photos: readonly P[],
  cover: string | null,
): readonly (P & { missing?: boolean })[] {
  return cover === null ? photos : photos.map((p) => (bookId(p.id) === cover ? { ...p, missing: true } : p))
}

/** The toast when a book opens with files gone (hand-off 4.8, Studio `33` row 2): the triangle, two lines and
 *  `Review`. Nothing blocks the book. */
export function missingToast(count: number, folder: string, onReview: () => void): ToastContent {
  return {
    text: `${count === 1 ? "1 photo is" : `${String(count)} photos are`} not in ${folder}`,
    more: "Their frames are empty until the files are found.",
    mark: "triangle",
    action: { label: "Review", onAction: onReview },
  }
}
