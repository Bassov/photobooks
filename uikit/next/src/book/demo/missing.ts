import type { ToastContent } from "../../ui/ToastRegion/toastQueue"
import type { SampleBook } from "./book"

/* Missing files in the sample book (rd-book hand-off 4.8, Spec B13): photos whose files left the folder keep their
   frames, marked `missing`; a book that opens with some says so in a toast. Sample data. */

/** The book's id of a tray photo: the sample tray numbers the series `salt-water`. */
export const bookId = (trayId: string) => `salt-water/${trayId}`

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

/** The book ids of the photos `book` holds whose files are missing. */
export function missingIds(book: SampleBook): ReadonlySet<string> {
  return new Set(book.spreads.flatMap((s) => s.photos.flatMap((p) => (p?.missing ? [p.id] : []))))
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
