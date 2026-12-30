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
  type PhotoListText,
} from '../photoList'

export interface BookLoadRequest {
  id: string
  text: string
  /** `photos.json` beside the book; read only when `book.json` has `photoList`. */
  photoList?: PhotoListText | undefined
}

export type BookLoadResponse =
  /** `emptied`: dead photos the parse dropped (absent for a clean book). */
  | {
      ok: true
      id: string
      book: Book
      emptied?: number
      /** `book.json` has `photoList`: its tray is in `photos.json` (joined, or lost). */
      listed?: true
      /** `book.json` names a list the load could not use (gone or unreadable as a list). */
      listLost?: true
    }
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
    return { ...loaded, listed: true, listLost: true }
  }
  const book = joinPhotoList(result.book, rows)
  noteEmptiedOnLoad(book, emptiedOnLoad(result.book))
  return { ...loaded, book, listed: true }
}
