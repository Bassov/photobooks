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
 * in the browser's database, one per library folder and book; the disk
 * follows in the background as before, and the book on disk stays the one
 * that counts. A record holds only what has not reached the disk and goes
 * when a save that covers it has ended. On open, a record that follows from
 * exactly the file just read is applied and saved; any other never
 * overwrites the disk.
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
  put: (key: string, value: unknown) => Promise<void>
  del: (key: string) => Promise<void>
  keys: () => Promise<string[]>
}

/** The journal over an IndexedDB store (`createEditJournalIdb`). */
export function journalStoreFromIdb(idb: SessionIdb): JournalStore {
  return {
    get: async (key) => {
      const stored = await idb.get(key)
      return stored.present ? stored.value : undefined
    },
    put: (key, value) => idb.set(key, value),
    del: (key) => idb.del(key),
    keys: () => idb.keys(),
  }
}

/** A book of the library folder `folderId` (`journalFolder.ts`): two folders never share a record. */
export function journalKey(folderId: string, bookId: string): string {
  return `${folderId}/${bookId}`
}

/**
 * The key of a book whose folder the journal could not name (its database
 * failed): such a key lives in `localStorage` only, never in the database.
 */
export function unknownFolderKey(libraryId: string, bookId: string): string {
  return `?${libraryId}/${bookId}`
}

const inDatabase = (key: string): boolean => !key.startsWith('?')

/** A record set aside for the question (a disk that moved on), one per record: none overwrites another. */
export function foundKey(key: string, at: number): string {
  return `found:${key}:${String(at)}`
}

/** A record this build cannot read (another version wrote it): kept, never overwritten. */
export function asideKey(key: string, at: number): string {
  return `aside:${key}:${String(at)}`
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
 * Null when the record does not parse as that book (a newer schema too).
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

/**
 * The part of the book a person edits: its small `book.json` without the
 * tray's length, so photos a folder read adds to the tray leave it as is.
 */
export function usedPart(book: Book): string {
  const used = JSON.parse(smallBookText(book)) as Record<string, unknown>
  delete used.photoList
  return JSON.stringify(used)
}

/** A record set aside for the question, under its own key; null: this build cannot read it. */
export interface FoundRecord {
  key: string
  record: JournalRecord | null
  /** A record of another folder's (`key` is that folder's): answered here, it stays there. */
  elsewhere?: true
}

/** What the database and `localStorage` hold for a book. */
export type TakenRecords =
  | {
      /** The database did not answer: nothing is known, nothing may be put over or deleted. */
      read: false
    }
  | {
      read: true
      /** The database's record of the book's edits. */
      live: JournalRecord | null
      /** A value under the book's key this build cannot read (another version's). */
      foreign: unknown
      /** The record a page leave put in `localStorage`. */
      left: JournalRecord | null
      /** That record was written while the open check held the journal (the database's was not read yet). */
      leftHeld: boolean
      /** The record `localStorage` holds under the book's unknown-folder key. */
      loose: JournalRecord | null
      /** Records set aside earlier, newest first. */
      found: FoundRecord[]
    }

export interface EditJournalDeps {
  store: () => JournalStore | null
  /** `localStorage`: the record at a page leave the database did not confirm. */
  fallback: () => Storage | null
  /** The book in the editor and the edit generation it carries. */
  current: () => { book: Book; generation: number }
  now?: () => number
}

/** One open of a book: only this open's own check releases or rekeys it. */
interface JournalOpen {
  readonly key: string
}

/** How an open check ended: a record applied (`kept`), none, or a database that did not answer (`blind`). */
export type ReleaseMode = 'kept' | 'none' | 'blind'

export interface EditJournal {
  /** A book opened with the disk state `base`; writes wait for `release`. */
  open: (
    key: string,
    bookId: string,
    base: string | null,
    generation: number,
  ) => JournalOpen
  /** The open's key is known now (its folder named). */
  rekey: (open: JournalOpen, key: string) => void
  /** Whether `open` is still the book the journal follows. */
  isOpen: (open: JournalOpen) => boolean
  /**
   * The open's check is done. `kept`: a record taken stays (it is replaced
   * next); `blind`: the database's record was not read, so this open never
   * writes or deletes it. `keepLocal`: the `localStorage` record under the
   * open's key could not be set aside, so this open never clears it or
   * writes over it.
   */
  release: (open: JournalOpen, mode: ReleaseMode, keepLocal?: boolean) => void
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
  /**
   * The records of a book. `wait`: the database's answer is awaited however
   * long it takes (an open check); else a read that does not end within a
   * second is not read (the shelf's Duplicate and rename).
   */
  take: (
    key: string,
    bookId: string,
    options: { wait: boolean; loose?: string },
  ) => Promise<TakenRecords>
  /**
   * Set a record aside for the question, under a key of its own; true once
   * that write has committed (false: failed or not ended in time, so the
   * record's source must stay).
   */
  park: (key: string, record: JournalRecord) => Promise<boolean>
  /** The book's record goes from the database and `localStorage`. */
  dropLive: (key: string) => Promise<void>
  /** A record set aside goes (`foundKey`). */
  dropFound: (found: string) => Promise<void>
  /**
   * A record asked about at the open of `key` has its answer: it goes, or,
   * when it is another folder's, stays there and is not asked about here again.
   */
  settle: (key: string, found: FoundRecord) => Promise<void>
  /**
   * A value this build cannot read moves to a key nothing overwrites; the
   * book's key is free again. True once both writes have committed.
   */
  setAside: (key: string, value: unknown, at: number) => Promise<boolean>
  /** A `localStorage` record goes (one taken under another key). */
  clearLocal: (key: string) => void
  /**
   * Replace a closed book's record (a rename on the shelf); its `localStorage`
   * record goes once the database holds the new one, unless `keepLocal` (a
   * held leave record, asked about at the next open). An unknown-folder key
   * is written back to `localStorage`.
   */
  replace: (
    key: string,
    record: JournalRecord,
    keepLocal?: boolean,
  ) => Promise<void>
  /** The book is deleted: no record of it is written again; `also`: its unknown-folder key. */
  forget: (key: string, also?: string) => Promise<void>
  /** Settles when every queued write has ended (tests, the leave path). */
  idle: () => Promise<void>
}

/** A write the database did not end in this time gives way: the disk save never waits longer. */
const WILL_WRITE_WAIT_MS = 500
/** After a failed write, the next try waits this long (a full or broken database). */
const RETRY_MS = 2000
/** A database step that has not ended in this time gives way (a blocked or hung database). */
const OP_WAIT_MS = 1000

const NOT_READ = Symbol('not read')

/** `work`, or `instead` once OP_WAIT_MS has passed without it. */
export function bounded<T, U>(work: Promise<T>, instead: U): Promise<T | U> {
  let timer: ReturnType<typeof setTimeout> | undefined
  return Promise.race<T | U>([
    work,
    new Promise<U>((resolve) => {
      timer = setTimeout(() => {
        resolve(instead)
      }, OP_WAIT_MS)
    }),
  ]).finally(() => {
    clearTimeout(timer)
  })
}

interface OpenBook extends JournalOpen {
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
  /** The database's record was not read: this open never writes or deletes it. */
  blind: boolean
  /** The `localStorage` record under the key was not set aside: this open leaves it as it is. */
  keepLocal: boolean
  closed: boolean
}

/** The `at` of a `found:` or `aside:` key, for the newest first. */
const atOf = (key: string): number =>
  Number(key.slice(key.lastIndexOf(':') + 1))

/** The records of other folders the book's key has had its answer about (`settle`). */
export function answeredKey(key: string): string {
  return `answered:${key}`
}

/** One answered record: its key and its write (a newer write there is asked about again). */
const answerOf = (key: string, record: JournalRecord): string =>
  `${key}#${String(record.at)}`

function answeredOf(raw: unknown): Set<string> {
  return new Set(
    Array.isArray(raw)
      ? raw.filter((v): v is string => typeof v === 'string')
      : [],
  )
}

/**
 * Whether the database key `k` holds a record of `bookId` under a folder
 * other than the one of `key` (`<folder>/<bookId>`, or its `found:` keys).
 */
function ofOtherFolder(k: string, key: string, bookId: string): boolean {
  const own = k.startsWith('found:')
    ? k.slice('found:'.length, k.lastIndexOf(':'))
    : k
  return (
    own !== key &&
    own.endsWith(`/${bookId}`) &&
    !own.includes(':') &&
    inDatabase(own)
  )
}

export function createEditJournal(deps: EditJournalDeps): EditJournal {
  const now = deps.now ?? (() => Date.now())
  let open: OpenBook | null = null
  let chain: Promise<void> = Promise.resolve()
  let queued = false
  let retryAt = 0
  let retryTimer: ReturnType<typeof setTimeout> | undefined

  // Each queued step waits at most OP_WAIT_MS: a database that never answers
  // never holds a delete, a rename or a duplicate (IndexedDB still runs the
  // writes on one store in the order they were made).
  function attempt(op: () => Promise<void>): Promise<boolean> {
    const next = chain
      .then(() =>
        bounded(
          op().then(() => true),
          false,
        ),
      )
      .catch(() => false)
    chain = next.then(() => undefined)
    return next
  }

  function enqueue(op: () => Promise<void>): Promise<void> {
    return attempt(op).then(() => undefined)
  }

  /** The database, or a throw: a record set aside without one is not set aside. */
  function storeOrThrow(): JournalStore {
    const store = deps.store()
    if (store === null) {
      throw new Error('no journal database')
    }
    return store
  }

  /** The open's own `localStorage` record goes, unless it could not be set aside. */
  function clearOwnLeave(s: OpenBook): void {
    if (!s.keepLocal) {
      clearFallback(s.key)
    }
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

  /** A write that failed is tried again by itself once the wait is over. */
  function retryLater(): void {
    if (retryTimer !== undefined) {
      return
    }
    retryTimer = setTimeout(
      () => {
        retryTimer = undefined
        void schedule()
      },
      Math.max(0, retryAt - now()),
    )
  }

  async function pump(): Promise<void> {
    const s = open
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
      clearOwnLeave(s)
    }
    const store = s.blind || !inDatabase(s.key) ? null : deps.store()
    if (store === null) {
      return
    }
    try {
      if (generation > s.savedGen) {
        if (upToDate(s, generation)) {
          return
        }
        if (now() < retryAt) {
          retryLater()
          return
        }
        const record = journalRecord(book, s.base, s.pending, now())
        await store.put(s.key, record)
        s.recordGen = generation
        s.recordBase = record.base
        s.recordPending = record.pending
      } else if (s.recordGen !== null) {
        // A save covered the record: its delete never waits for a write that failed before.
        await store.del(s.key)
        s.recordGen = null
      } else {
        return
      }
      if (open === s) {
        clearOwnLeave(s)
      }
    } catch {
      // Full, blocked or gone: editing and the disk go on; it is tried again in a while.
      retryAt = now() + RETRY_MS
      retryLater()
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

  async function read(
    store: JournalStore,
    key: string,
    wait: boolean,
  ): Promise<unknown> {
    const value = wait
      ? await store.get(key)
      : await bounded(store.get(key), NOT_READ)
    if (value === NOT_READ) {
      throw new Error('not read')
    }
    return value
  }

  async function takeStored(
    key: string,
    bookId: string,
    wait: boolean,
  ): Promise<{ raw: unknown; found: FoundRecord[] }> {
    const store = inDatabase(key) ? deps.store() : null
    if (store === null) {
      return { raw: undefined, found: [] }
    }
    const raw = await read(store, key, wait)
    const keys = wait
      ? await store.keys()
      : await bounded(store.keys(), NOT_READ)
    if (keys === NOT_READ) {
      throw new Error('not read')
    }
    const prefix = `found:${key}:`
    const foundKeys = keys
      .filter((k) => k.startsWith(prefix))
      .sort((a, b) => atOf(b) - atOf(a))
    const found: FoundRecord[] = []
    for (const k of foundKeys) {
      found.push({
        key: k,
        record: parseRecord(await read(store, k, wait), bookId),
      })
    }
    // A value set aside as another version's is read again: one this build
    // reads now joins the question; one it still cannot read stays, unsaid.
    const asidePrefix = `aside:${key}:`
    for (const k of keys.filter((k) => k.startsWith(asidePrefix))) {
      const record = parseRecord(await read(store, k, wait), bookId)
      if (record !== null) {
        found.push({ key: k, record })
      }
    }
    // Records of the book under another folder's name: the folder moved, its
    // drive letter changed, or it is a copy. Asked about, never applied; an
    // answer here never deletes them (`settle`).
    const others = keys.filter((k) => ofOtherFolder(k, key, bookId))
    const answered =
      others.length === 0
        ? new Set<string>()
        : answeredOf(await read(store, answeredKey(key), wait))
    for (const k of others) {
      const record = parseRecord(await read(store, k, wait), bookId)
      if (record !== null && !answered.has(answerOf(k, record))) {
        found.push({ key: k, record, elsewhere: true })
      }
    }
    return { raw, found }
  }

  return {
    openedKey: () => open?.key ?? null,
    open(key, bookId, base, generation) {
      const next: OpenBook = {
        key,
        bookId,
        base,
        pending: null,
        savedGen: generation,
        recordGen: null,
        recordBase: null,
        recordPending: null,
        held: true,
        blind: false,
        keepLocal: false,
        closed: false,
      }
      open = next
      return next
    },
    rekey(token, key) {
      if (open === token) {
        open.key = key
      }
    },
    isOpen: (token) => open === token,
    release(token, mode, keepLocal = false) {
      const s = open
      if (s !== token) {
        // The check of a book left already: the book open now has its own.
        return
      }
      s.held = false
      s.blind = mode === 'blind'
      s.keepLocal = keepLocal
      if (mode === 'kept') {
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
      if (
        deps.store() === null ||
        s.held ||
        s.blind ||
        !inDatabase(s.key) ||
        now() < retryAt
      ) {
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
      if (
        s === null ||
        store === null ||
        book.id !== s.bookId ||
        // The record there could not be set aside: it is never written over.
        s.keepLocal
      ) {
        return false
      }
      const record = journalRecord(book, s.base, s.pending, now())
      // Written before the database's record was read (or while it could not be): marked, so it never shadows that one.
      return writeLeaveRecord(
        store,
        s.key,
        s.held || s.blind ? { ...record, held: true } : record,
      )
    },
    async take(key, bookId, { wait, loose }) {
      let stored: { raw: unknown; found: FoundRecord[] }
      try {
        stored = await takeStored(key, bookId, wait)
      } catch {
        return { read: false }
      }
      const live = parseRecord(stored.raw, bookId)
      const fallback = deps.fallback()
      const leftRaw = fallback === null ? null : readLeaveRecord(fallback, key)
      const looseRaw =
        fallback === null || loose === undefined
          ? null
          : readLeaveRecord(fallback, loose)
      return {
        read: true,
        live,
        foreign:
          live === null && stored.raw !== undefined ? stored.raw : undefined,
        left: parseRecord(leftRaw, bookId),
        leftHeld:
          (leftRaw as { held?: unknown } | null | undefined)?.held === true,
        loose: parseRecord(looseRaw, bookId),
        found: stored.found,
      }
    },
    park(key, record) {
      return attempt(async () => {
        await storeOrThrow().put(foundKey(key, record.at), record)
      })
    },
    dropLive(key) {
      return enqueue(async () => {
        if (inDatabase(key)) {
          await deps.store()?.del(key)
        }
        clearFallback(key)
      })
    },
    dropFound(found) {
      return enqueue(async () => {
        await deps.store()?.del(found)
      })
    },
    settle(key, found) {
      const { record } = found
      return enqueue(async () => {
        const store = deps.store()
        if (store === null) {
          return
        }
        if (found.elsewhere !== true || record === null) {
          await store.del(found.key)
          return
        }
        const note = answeredKey(key)
        const answers = answeredOf(await store.get(note))
        answers.add(answerOf(found.key, record))
        await store.put(note, [...answers])
      })
    },
    setAside(key, value, at) {
      return attempt(async () => {
        const store = storeOrThrow()
        await store.put(asideKey(key, at), value)
        await store.del(key)
      })
    },
    clearLocal: clearFallback,
    replace(key, record, keepLocal = false) {
      return enqueue(async () => {
        const store = inDatabase(key) ? deps.store() : null
        if (store === null) {
          // An unknown-folder key (or no database) lives in `localStorage` only: the renamed record goes back there.
          const fallback = deps.fallback()
          if (fallback !== null && !keepLocal) {
            writeLeaveRecord(fallback, key, record)
          }
          return
        }
        await store.put(key, record)
        if (!keepLocal) {
          clearFallback(key)
        }
      })
    },
    forget(key, also) {
      if (open?.key === key) {
        open.closed = true
      }
      return enqueue(async () => {
        clearFallback(key)
        if (also !== undefined) {
          clearFallback(also)
        }
        const store = inDatabase(key) ? deps.store() : null
        if (store === null) {
          return
        }
        await store.del(key)
        const keys = await store.keys()
        for (const k of keys) {
          if (
            k.startsWith(`found:${key}:`) ||
            k.startsWith(`aside:${key}:`) ||
            k === answeredKey(key)
          ) {
            await store.del(k)
          }
        }
      })
    },
    idle() {
      return chain
    },
  }
}
