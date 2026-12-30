import { parseBook, type Book } from '../../core'
import { joinPhotoList, smallBookText } from '../../project/photoList'
import type { SessionIdb } from '../../project/session/idb'
import {
  clearLeaveRecord,
  readLeaveRecord,
  writeLeaveRecord,
} from './leaveCopy'

/**
 * The edit journal: every edit of the open book goes at once into a record
 * in the browser's database, one per library and book; the disk follows in
 * the background as before, and the book on disk stays the one that counts.
 * A record holds only what has not reached the disk and goes when a save
 * that covers it has ended. On open, a record that follows from exactly the
 * file just read is applied and saved; any other never overwrites the disk.
 */
export interface JournalRecord {
  version: 1
  bookId: string
  /** The disk state (`bookTextState`) the edits follow from; null: not known. */
  base: string | null
  /** The state a save of these edits was about to write; null: none under way. */
  pending: string | null
  /** The small `book.json` text (`smallBookJson`) of the newest edit. */
  book: string
  /** `Date.now()` of the write: the newest of the database and `localStorage` wins. */
  at: number
}

/** Where records go (IndexedDB `photobooks-journal` in the browser). */
export interface JournalStore {
  get: (key: string) => Promise<unknown>
  put: (key: string, record: JournalRecord) => Promise<void>
  del: (key: string) => Promise<void>
}

/** The journal over an IndexedDB store (`createEditJournalIdb`). */
export function journalStoreFromIdb(idb: SessionIdb): JournalStore {
  return {
    get: async (key) => {
      const stored = await idb.get(key)
      return stored.present ? stored.value : undefined
    },
    put: (key, record) => idb.set(key, record),
    del: (key) => idb.del(key),
  }
}

/** A library's book: two libraries holding the same book id never share a record. */
export function journalKey(libraryId: string, bookId: string): string {
  return `${libraryId}/${bookId}`
}

/** The record of a question not answered yet (a disk that moved on). */
export function foundKey(key: string): string {
  return `found:${key}`
}

/** The record of `book` now: its small `book.json`, never the whole tray. */
export function journalRecord(
  book: Book,
  base: string | null,
  pending: string | null,
  at: number,
): JournalRecord {
  return {
    version: 1,
    bookId: book.id,
    base,
    pending,
    book: smallBookText(book),
    at,
  }
}

const stateOrNull = (value: unknown): value is string | null =>
  value === null || typeof value === 'string'

/** A stored value as a record of `bookId`, else null (an unknown shape is no record). */
export function parseRecord(
  raw: unknown,
  bookId: string,
): JournalRecord | null {
  if (typeof raw !== 'object' || raw === null) {
    return null
  }
  const r = raw as Partial<Record<keyof JournalRecord, unknown>>
  if (
    r.version !== 1 ||
    r.bookId !== bookId ||
    !stateOrNull(r.base) ||
    !stateOrNull(r.pending) ||
    typeof r.book !== 'string' ||
    typeof r.at !== 'number'
  ) {
    return null
  }
  return {
    version: 1,
    bookId,
    base: r.base,
    pending: r.pending,
    book: r.book,
    at: r.at,
  }
}

/**
 * The record's book with the tray of `disk` (the book as opened): the
 * record's own photos win, the rest of the tray follows the disk's order.
 * Null when the record does not parse as that book.
 */
export function recordedBook(record: JournalRecord, disk: Book): Book | null {
  let raw: unknown
  try {
    raw = JSON.parse(record.book)
  } catch {
    return null
  }
  const parsed = parseBook(raw)
  if (!parsed.ok || parsed.book.id !== disk.id) {
    return null
  }
  const rows = disk.gallery.flatMap((id) => {
    const asset = Object.hasOwn(disk.assets, id) ? disk.assets[id] : undefined
    return asset === undefined ? [] : [{ id, asset }]
  })
  return joinPhotoList(parsed.book, rows)
}

/** Whether a record follows from exactly the disk state `state`. */
export function followsFrom(
  record: JournalRecord,
  state: string | undefined,
): boolean {
  // A record's states are a string or null, never undefined: an unknown disk state matches neither.
  return record.base === state || record.pending === state
}

/** Two books that would write the same `book.json`. */
export function sameContent(a: Book, b: Book): boolean {
  return smallBookText(a) === smallBookText(b)
}

/** What the database and `localStorage` hold for a book. */
interface TakenRecords {
  /** The newest record of the book's edits (database or `localStorage`). */
  live: JournalRecord | null
  /** A record set aside after a disk that moved on, not answered yet. */
  found: JournalRecord | null
}

export interface EditJournalDeps {
  store: () => JournalStore | null
  /** `localStorage`: the record at a page leave the database did not confirm. */
  fallback: () => Storage | null
  /** The book in the editor and the edit generation it carries. */
  current: () => { book: Book; generation: number }
  now?: () => number
}

export interface EditJournal {
  /** A book opened with the disk state `base`; writes wait for `release`. */
  open: (
    key: string,
    bookId: string,
    base: string | null,
    generation: number,
  ) => void
  /** The open's check is done; `kept`: a record taken stays (it is replaced next). */
  release: (kept: boolean) => void
  edited: () => void
  /** The key of the book the journal follows now; null: none yet. */
  openedKey: () => string | null
  /** A save is about to write `state`: the record names it first. */
  willWrite: (bookId: string, state: string) => Promise<void> | undefined
  /** A save of `generation` ended with the disk at `state`. */
  saved: (bookId: string, generation: number, state: string | null) => void
  /** Whether the database holds the open book's current edit (or nothing is unsaved). */
  confirmed: () => boolean
  /** Page leave: true when the edit is in the database or now in `localStorage`. */
  keepAtLeave: () => boolean
  take: (key: string, bookId: string) => Promise<TakenRecords>
  /** Move a record aside for the question (it replaces an older one). */
  park: (key: string, record: JournalRecord) => Promise<void>
  dropLive: (key: string) => Promise<void>
  dropFound: (key: string) => Promise<void>
  /** Replace a closed book's record (a rename on the shelf). */
  replace: (key: string, record: JournalRecord) => Promise<void>
  /** The book is deleted: no record of it is written again. */
  forget: (key: string) => Promise<void>
  /** Settles when every queued write has ended (tests, the leave path). */
  idle: () => Promise<void>
}

/** A write the database did not end in this time gives way: the disk save never waits longer. */
const WILL_WRITE_WAIT_MS = 500
/** After a failed write, the next try waits this long (a full or broken database). */
const RETRY_MS = 2000
/** A database step that has not ended in this time gives way (a blocked or hung database). */
const OP_WAIT_MS = 1000

/** `work`, or `instead` once OP_WAIT_MS has passed without it. */
function bounded<T>(work: Promise<T>, instead: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  return Promise.race([
    work,
    new Promise<T>((resolve) => {
      timer = setTimeout(() => {
        resolve(instead)
      }, OP_WAIT_MS)
    }),
  ]).finally(() => {
    clearTimeout(timer)
  })
}

interface OpenBook {
  key: string
  bookId: string
  base: string | null
  pending: string | null
  savedGen: number
  /** The generation the stored record holds; -1: an older record; null: none. */
  recordGen: number | null
  recordBase: string | null
  recordPending: string | null
  held: boolean
  closed: boolean
}

export function createEditJournal(deps: EditJournalDeps): EditJournal {
  const now = deps.now ?? (() => Date.now())
  let open: OpenBook | null = null
  let chain: Promise<void> = Promise.resolve()
  let queued = false
  let retryAt = 0

  // Each queued step waits at most OP_WAIT_MS: a database that never answers
  // never holds a delete, a rename or a duplicate (IndexedDB still runs the
  // writes on one store in the order they were made).
  function enqueue(op: () => Promise<void>): Promise<void> {
    const next = chain
      .then(() => bounded(op(), undefined))
      .catch(() => undefined)
    chain = next
    return next
  }

  function clearFallback(key: string): void {
    const store = deps.fallback()
    if (store !== null) {
      clearLeaveRecord(store, key)
    }
  }

  function upToDate(s: OpenBook, generation: number): boolean {
    return (
      s.recordGen === generation &&
      s.recordBase === s.base &&
      s.recordPending === s.pending
    )
  }

  async function pump(): Promise<void> {
    const s = open
    const store = deps.store()
    if (s === null || s.held || s.closed) {
      return
    }
    const { book, generation } = deps.current()
    if (book.id !== s.bookId) {
      return
    }
    if (generation <= s.savedGen) {
      // The disk has every edit: a leave's `localStorage` record goes (with
      // or without a database that works).
      clearFallback(s.key)
    }
    if (store === null || now() < retryAt) {
      return
    }
    try {
      if (generation > s.savedGen) {
        if (upToDate(s, generation)) {
          return
        }
        const record = journalRecord(book, s.base, s.pending, now())
        await store.put(s.key, record)
        s.recordGen = generation
        s.recordBase = record.base
        s.recordPending = record.pending
      } else if (s.recordGen !== null) {
        await store.del(s.key)
        s.recordGen = null
      } else {
        return
      }
      if (open === s) {
        clearFallback(s.key)
      }
    } catch {
      // Full, blocked or gone: editing and the disk go on; a later edit tries again.
      retryAt = now() + RETRY_MS
    }
  }

  function schedule(): Promise<void> {
    if (queued) {
      return chain
    }
    queued = true
    return enqueue(async () => {
      queued = false
      await pump()
    })
  }

  function confirmed(): boolean {
    const s = open
    if (s === null) {
      return false
    }
    if (s.closed) {
      return true
    }
    const { book, generation } = deps.current()
    return (
      book.id === s.bookId &&
      (generation <= s.savedGen || s.recordGen === generation)
    )
  }

  return {
    openedKey: () => open?.key ?? null,
    open(key, bookId, base, generation) {
      open = {
        key,
        bookId,
        base,
        pending: null,
        savedGen: generation,
        recordGen: null,
        recordBase: null,
        recordPending: null,
        held: true,
        closed: false,
      }
    },
    release(kept) {
      const s = open
      if (s === null) {
        return
      }
      s.held = false
      if (kept) {
        s.recordGen = -1
      }
      void schedule()
    },
    edited() {
      void schedule()
    },
    willWrite(bookId, state) {
      const s = open
      if (s?.bookId !== bookId) {
        return undefined
      }
      s.pending = state
      if (deps.store() === null || s.held || now() < retryAt) {
        // No database, a recovery not decided yet (its record is the one on
        // disk) or a database that just failed: the save goes on at once.
        return undefined
      }
      let timer: ReturnType<typeof setTimeout> | undefined
      return Promise.race([
        schedule(),
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, WILL_WRITE_WAIT_MS)
        }),
      ]).finally(() => {
        clearTimeout(timer)
      })
    },
    saved(bookId, generation, state) {
      const s = open
      if (s?.bookId !== bookId) {
        return
      }
      s.savedGen = Math.max(s.savedGen, generation)
      s.base = state
      s.pending = null
      void schedule()
    },
    confirmed,
    keepAtLeave() {
      if (confirmed()) {
        return true
      }
      const s = open
      const store = deps.fallback()
      const { book } = deps.current()
      if (s === null || store === null || book.id !== s.bookId) {
        return false
      }
      const record = journalRecord(book, s.base, s.pending, now())
      return writeLeaveRecord(store, s.key, record)
    },
    async take(key, bookId) {
      const store = deps.store()
      const fallback = deps.fallback()
      const read = async (k: string): Promise<JournalRecord | null> => {
        if (store === null) {
          return null
        }
        try {
          return parseRecord(await bounded(store.get(k), undefined), bookId)
        } catch {
          return null
        }
      }
      let live = await read(key)
      const found = await read(foundKey(key))
      const left =
        fallback === null
          ? null
          : parseRecord(readLeaveRecord(fallback, key), bookId)
      if (left !== null && (live === null || left.at > live.at)) {
        live = left
      }
      return { live, found }
    },
    park(key, record) {
      return enqueue(async () => {
        const store = deps.store()
        if (store !== null) {
          await store.put(foundKey(key), record)
          await store.del(key)
        }
        clearFallback(key)
      })
    },
    dropLive(key) {
      return enqueue(async () => {
        await deps.store()?.del(key)
        clearFallback(key)
      })
    },
    dropFound(key) {
      return enqueue(async () => {
        await deps.store()?.del(foundKey(key))
      })
    },
    replace(key, record) {
      return enqueue(async () => {
        await deps.store()?.put(key, record)
        clearFallback(key)
      })
    },
    forget(key) {
      if (open?.key === key) {
        open.closed = true
      }
      return enqueue(async () => {
        const store = deps.store()
        if (store !== null) {
          await store.del(key)
          await store.del(foundKey(key))
        }
        clearFallback(key)
      })
    },
    idle() {
      return chain
    },
  }
}
