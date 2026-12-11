import { type EmptyFrame, fillOffOf, pagesOf, pairUp, reading } from "../../design/demo/fill"
import type { TrayPhoto } from "../../frame/Tray/trayModel"
import type { Photo, SampleBook } from "./book"
import { bookId } from "./missing"

/* The tray's `Fill empty frames` on rd-book's frame (the whole book, a spread in Arrange, a new book): Design's fill
   (`design/demo/fill.ts`: the empty frames in page order, the unplaced photos in the tray's order, its reasons and
   its toast) on the book's spreads, whose empty frames are the layout's frames with no photo. Kit only. */

/** An empty frame of the book: Design's place of it, and its index among its spread's layout frames. */
export interface BookEmpty extends EmptyFrame {
  frame: number
}

/** The book's empty frames in page order; with `only`, that spread's. */
export function bookEmpties(book: SampleBook, only?: number): BookEmpty[] {
  return book.spreads.flatMap((s, i) =>
    only !== undefined && i !== only
      ? []
      : s.layout.frames
          .map((box, frame) => ({ box, frame }))
          .filter(({ frame }) => !s.photos[frame])
          .sort((a, b) => reading(a.box, b.box))
          .map(({ box, frame }) => ({ spread: i, id: String(frame), frame, pages: pagesOf(box, s.pages) })),
  )
}

/** Why the fill is off (the button's tooltip), or `null`: `only` names the spread on the table. */
export function bookFillOff(book: SampleBook, tray: readonly TrayPhoto[], only?: number): string | null {
  return fillOffOf(bookEmpties(book, only).length, tray, only === undefined ? "in the book" : "on this spread")
}

/** A tray tile as the book's photo (as a drop makes it): centred in its frame. */
export const tilePhoto = (t: TrayPhoto): Photo => ({ id: bookId(t.id), src: t.src, alt: t.alt, focus: { x: 0.5, y: 0.5 } })

/** The fill's result: each photo put in and its frame, the photos of every spread it changed, and Design's counts
 *  for its toast (`fillWords`). */
export interface BookFilled {
  put: { at: BookEmpty; photo: Photo }[]
  spreads: Record<number, (Photo | null)[]>
  placed: number
  left: number
  first: BookEmpty | null
}

/** The unplaced photos of `tray` into the empty frames of the book (or of spread `only`). */
export function bookFill(book: SampleBook, tray: readonly TrayPhoto[], only?: number): BookFilled {
  const frames = bookEmpties(book, only)
  const put = pairUp(frames, tray).map(({ frame, photo }) => ({ at: frame, photo: tilePhoto(photo) }))
  const spreads: Record<number, (Photo | null)[]> = {}
  for (const { at, photo } of put) {
    const s = book.spreads[at.spread]
    if (!s) continue
    const list = spreads[at.spread] ?? s.layout.frames.map((_, k) => s.photos[k] ?? null)
    list[at.frame] = photo
    spreads[at.spread] = list
  }
  return { put, spreads, placed: put.length, left: frames.length - put.length, first: frames[0] ?? null }
}
