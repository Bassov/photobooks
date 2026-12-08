import { parseBook, serializeBook, type Book } from '../../core'

/**
 * Leave copy: when the page is hidden or closed with edits not yet in
 * `book.json`, the book is written synchronously to `localStorage` (the
 * library's async writes do not outlive the page). The next open of that book
 * takes the copy and saves it; a save that covers it removes it.
 */
const PREFIX = 'photobooks:leave-copy:'

/** False when the store refused the write (quota, blocked). */
export function writeLeaveCopy(store: Storage, book: Book): boolean {
  try {
    store.setItem(PREFIX + book.id, JSON.stringify(serializeBook(book)))
    return true
  } catch {
    return false
  }
}

export function clearLeaveCopy(store: Storage, bookId: string): void {
  try {
    store.removeItem(PREFIX + bookId)
  } catch {
    // Blocked storage: nothing was written either.
  }
}

/** The stored copy of `bookId`; a missing, unreadable or foreign one is dropped. */
export function readLeaveCopy(store: Storage, bookId: string): Book | null {
  try {
    // A missing key reads as `null`, which parses to no book.
    const parsed = parseBook(JSON.parse(String(store.getItem(PREFIX + bookId))))
    if (parsed.ok && parsed.book.id === bookId) {
      return parsed.book
    }
  } catch {
    // Blocked storage or broken JSON: no copy.
  }
  clearLeaveCopy(store, bookId)
  return null
}
