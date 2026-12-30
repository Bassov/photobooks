import { parseBook, serializeBook, type Book } from '../../core'

/**
 * Leave copy (an older build): when the page was hidden or closed with edits
 * not yet in `book.json`, the whole book went synchronously to `localStorage`.
 * The next open of that book takes such a copy once and saves it; a save that
 * covers it removes it. This build writes the edit journal instead
 * (`editJournal.ts`), and `localStorage` only gets the journal's small record
 * at a page leave the database did not confirm (`writeLeaveRecord`).
 */
const PREFIX = 'photobooks:leave-copy:'
const RECORD_PREFIX = 'photobooks:journal:'

/** The journal record of `key`, synchronously; false when the store refused it. */
export function writeLeaveRecord(
  store: Storage,
  key: string,
  record: unknown,
): boolean {
  try {
    store.setItem(RECORD_PREFIX + key, JSON.stringify(record))
    return true
  } catch {
    return false
  }
}

/** The stored journal record of `key` as JSON, else null. */
export function readLeaveRecord(store: Storage, key: string): unknown {
  try {
    const text = store.getItem(RECORD_PREFIX + key)
    return text === null ? null : (JSON.parse(text) as unknown)
  } catch {
    return null
  }
}

/** Every journal record in `store`: its key and value. */
export function leaveRecords(store: Storage | null): [string, unknown][] {
  try {
    return Array.from({ length: store?.length ?? 0 }, (_, i) => store?.key(i))
      .filter((k) => k?.startsWith(RECORD_PREFIX) === true)
      .map((k) => (k ?? '').slice(RECORD_PREFIX.length))
      .map((k) => [k, store === null ? null : readLeaveRecord(store, k)])
  } catch {
    return []
  }
}

export function clearLeaveRecord(store: Storage, key: string): void {
  try {
    store.removeItem(RECORD_PREFIX + key)
  } catch {
    // Blocked storage: nothing was written either.
  }
}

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
