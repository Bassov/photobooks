import {
  emptiedOnLoad,
  noteEmptiedOnLoad,
  parseBook,
  type Book,
} from '../../core'
import {
  checkPhotoList,
  hasPhotoList,
  joinPhotoList,
  noteListLostOnLoad,
  sameRecord,
  type PhotoListText,
} from '../photoList'

export interface BookLoadRequest {
  id: string
  text: string
  /** `photos.json` beside the book; read only when `book.json` has `photoList`. */
  photoList?: PhotoListText | undefined
}

/** `emptied`: dead photos the parse dropped (absent for a clean book). */
interface BookLoaded {
  ok: true
  id: string
  book: Book
  emptied?: number
}

export type BookLoadResponse =
  /** A whole `book.json` (no `photoList`): any `photos.json` is ignored. */
  | (BookLoaded & { listed?: undefined; listLost?: undefined })
  /** `book.json` has `photoList`: its tray is in `photos.json` (joined, or lost). */
  | (BookLoaded & {
      listed: true
      /** `book.json` names a list the load could not use (gone or unreadable as a list). */
      listLost?: true
      /**
       * The tray ids `photos.json` does not hold (the whole tray when the
       * list was lost). A save that skips the list keeps them in
       * `book.json`, so they are in one of the two files.
       */
      unlisted: string[]
    })
  /** `photo-list-unread`: the book needs its list and reading it failed. */
  | {
      ok: false
      id: string
      code: 'corrupted' | 'newer-schema' | 'photo-list-unread'
    }

export function processBookLoadRequest(
  request: BookLoadRequest,
): BookLoadResponse {
  let parsed: unknown
  try {
    parsed = JSON.parse(request.text) as unknown
  } catch {
    return { ok: false, id: request.id, code: 'corrupted' }
  }

  // `book.json` is checked on its own: its list can never stop the open.
  const result = parseBook(parsed)
  if (!result.ok) {
    if (result.code === 'newer-schema') {
      return { ok: false, id: request.id, code: 'newer-schema' }
    }
    return { ok: false, id: request.id, code: 'corrupted' }
  }
  // `emptied` rides along when the parse dropped dead photos.
  const loaded = { ...result, id: request.id }
  if (!hasPhotoList(parsed)) {
    return loaded
  }
  const list = request.photoList
  if (list?.kind === 'unread') {
    // Opening with a short tray could save it over a good list.
    return { ok: false, id: request.id, code: 'photo-list-unread' }
  }
  const rows =
    list?.kind === 'read'
      ? checkPhotoList(list.text, result.book.id)
      : undefined
  if (rows === undefined) {
    // The list is lost: the book opens from `book.json` alone and says so.
    noteListLostOnLoad(loaded.book)
    return {
      ...loaded,
      listed: true,
      listLost: true,
      unlisted: [...loaded.book.gallery],
    }
  }
  const book = joinPhotoList(result.book, rows)
  noteEmptiedOnLoad(book, emptiedOnLoad(result.book))
  // A row holds its photo only with the record `book.json` has (or none): an
  // older list with another record would lose the newer one when the small
  // `book.json` drops the photo.
  const own = result.book.assets
  const inList = new Set(
    rows
      .filter(
        (row) =>
          !Object.hasOwn(own, row.id) || sameRecord(own[row.id], row.asset),
      )
      .map((row) => row.id),
  )
  const unlisted = book.gallery.filter((id) => !inList.has(id))
  return { ...loaded, book, listed: true, unlisted }
}
