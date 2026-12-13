import { SAMPLE_PHOTOS, type SamplePhoto } from "../../frame/demo/sampleBook"
import { bookPhotoId, type SampleBook } from "./book"

/* The tray of the sample book as it stands (hand-off rd-demo-book 4.8): the one source of `N of 91 placed`, the
   placed tiles and `1 low-res` for every kit screen whose book or cover can change (Arrange, the whole book, the
   Cover stage, Book settings). A photo is placed when a frame of a spread holds it or the cover shows it. */

/** The book id of the photo the cover shows, `null` when its place is bare (`Remove`, `No photo`). A missing file
 *  still stands on the cover: placed, and the tray's `1 missing` (`coverGone`). */
export const coverOn = (cover: { photo: { id: string }; photoState?: string | undefined }): string | null =>
  cover.photoState === "none" ? null : cover.photo.id

/** The book ids of the photos in a frame of `book`. */
export const onPages = (book: Pick<SampleBook, "spreads">): ReadonlySet<string> =>
  new Set(book.spreads.flatMap((s) => s.photos.flatMap((p) => (p ? [p.id] : []))))

/** The 91 photographs as the tray of `book` with `cover` on the cover shows them: placed in a frame or on the
 *  cover; low-res only where a frame prints it (87 taken off the pages is not). */
export function trayOf(book: Pick<SampleBook, "spreads">, cover: string | null): SamplePhoto[] {
  const pages = onPages(book)
  return SAMPLE_PHOTOS.map((p) => {
    const id = bookPhotoId(p.id)
    return { ...p, placed: pages.has(id) || id === cover, lowRes: p.lowRes && pages.has(id) }
  })
}
