import { parseBook, type Book } from '../../core'
import { joinPhotoList, smallBookText } from '../../project/photoList'
import type { SessionIdb } from '../../project/session/idb'
import { clearLeaveRecord, leaveRecords, writeLeaveRecord } from './leaveCopy'

/**
 * The edit journal: every edit of the open book goes at once into a record
 * in the browser's database, one per library folder and book, until a save
 * covering it has ended; the disk follows and stays the one that counts. On
 * open, a record that follows from exactly the file just read is applied;
 * any other never overwrites the disk.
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
    get: (key) => idb.get(key).then((s) => (s.present ? s.value : undefined)),
    put: (key, value) => idb.set(key, value),
    del: (key) => idb.del(key),
    keys: () => idb.keys(),
  }
}

/** A book of the library folder `folderId` (`journalFolder.ts`): two folders never share a record. */
export function journalKey(folderId: string, bookId: string): string {
  return `${folderId}/${bookId}`
}

/** A book whose folder the journal could not name (its database failed): in `localStorage` only. */
export function unknownFolderKey(libraryId: string, bookId: string): string {
  return `?${libraryId}/${bookId}`
}

const inDatabase = (key: string): boolean => !key.startsWith('?')

/** A record set aside (a disk moved on, or unreadable here), one per record; each open reads it again. */
export function foundKey(key: string, at: number): string {
  return `found:${key}:${String(at)}`
}

/** The book key (`<folder>/<bookId>`) a database key holds a record of; `aside:` is the older build's `found:`. */
function bookKeyOf(k: string): string {
  return /^(?:found|aside):(.+):[^:]*$/.exec(k)?.[1] ?? k
}

/** Whether a value this build cannot read was written by another version (else it is damaged). */
export function ofOtherVersion(raw: unknown): boolean {
  const { version } = (raw ?? {}) as { version?: unknown }
  return typeof version === 'number' && version !== 1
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
  const {
    version,
    bookId: id,
    base,
    pending,
    book,
    at,
  } = (raw ?? {}) as Partial<Record<keyof JournalRecord, unknown>>
  const ok =
    version === 1 &&
    id === bookId &&
    stateOrNull(base) &&
    stateOrNull(pending) &&
    typeof book === 'string' &&
    typeof at === 'number'
  return ok ? { version, bookId, base, pending, book, at } : null
}

/**
 * The record's book with the tray of `disk` (the book as opened): the
 * record's own photos win, the rest of the tray follows the disk's order.
 * Null when the record does not parse as that book (a newer schema too).
 */
export function recordedBook(record: JournalRecord, disk: Book): Book | null {
  const parsed = parsedBookText(record.book)
  if (!parsed.ok || parsed.book.id !== disk.id) {
    return null
  }
  const rows = disk.gallery.flatMap((id) => {
    const asset = Object.hasOwn(disk.assets, id) ? disk.assets[id] : undefined
    return asset === undefined ? [] : [{ id, asset }]
  })
  return joinPhotoList(parsed.book, rows)
}

/**
 * Whether the record's book text cannot be read here because a newer build
 * wrote it (a newer book schema); else, when `recordedBook` is null, the text
 * is broken (a damaged record).
 */
export function ofNewerSchema(record: JournalRecord): boolean {
  const parsed = parsedBookText(record.book)
  return !parsed.ok && parsed.code === 'newer-schema'
}

/** A record's book text parsed as a book; text that is no JSON is of an invalid shape. */
function parsedBookText(text: string): ReturnType<typeof parseBook> {
  try {
    return parseBook(JSON.parse(text))
  } catch {
    return { ok: false, code: 'invalid-shape', message: 'not JSON' }
  }
}

/**
 * `book` with what the folder read knows of each of its photos now (`current`'s file facts win where the photo
 * points to the same file in both): an applied record never brings back a size, pixels or date read before, and a
 * relinked photo keeps its own file's facts.
 */
export function withFileFacts(book: Book, current: Book): Book {
  const factsOf = (id: string, asset: Book['assets'][string]) => {
    const now = Object.hasOwn(current.assets, id)
      ? current.assets[id]
      : undefined
    if (
      now === undefined ||
      now.sourceRootId !== asset.sourceRootId ||
      now.relativePath !== asset.relativePath
    )
      return {}
    return Object.fromEntries(
      Object.entries(now).filter(([k]) => FILE_FACTS.has(k)),
    )
  }
  const assets = Object.fromEntries(
    Object.entries(book.assets).map(([id, asset]) => [
      id,
      { ...asset, ...factsOf(id, asset) },
    ]),
  )
  return { ...book, assets }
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
 * The part of a small `book.json` a person edits: without the tray's length
 * and what a folder read learns of a file (its size, pixels, hash, date,
 * orientation and the rest of its head), so a read that adds photos or
 * measures placed ones leaves it as is.
 */
export function usedText(text: string): string {
  const facts = (k: string, v: unknown) => (FILE_FACTS.has(k) ? undefined : v)
  try {
    const used = JSON.parse(text) as Record<string, unknown>
    const assets = JSON.stringify(used.assets ?? null, facts)
    return JSON.stringify({ ...used, photoList: undefined, assets })
  } catch {
    return text
  }
}

export const usedPart = (book: Book): string => usedText(smallBookText(book))

/** What only a read of the file writes into an asset (`jpegHeadPass`: `extractAssetMetadata`); no edit sets them. */
const FILE_FACTS = new Set(
  'byteSize mtimeMs contentHash widthPx heightPx orientation capturedAt colorSpace iccProfileName mime meta'.split(
    ' ',
  ),
)

/**
 * A record set aside for the question, under its own key; null: this build
 * cannot read it (`raw`). `elsewhere`: another folder's record (`key` is
 * that folder's), answered here, it stays there.
 */
export interface FoundRecord {
  key: string
  record: JournalRecord | null
  raw?: unknown
  elsewhere?: true
}

/**
 * A book's records. `read: false`: the database did not answer, nothing may
 * be put over or deleted. `live`: the database's; `left`: a page leave's
 * (`leftHeld`: written before its open read the database); `loose`: the
 * unknown-folder key's; `foreign` (`foreignLeft`): unreadable values there.
 */
export type TakenRecords =
  | { read: false }
  | {
      read: true
      live: JournalRecord | null
      foreign: unknown
      foreignLeft: unknown
      left: JournalRecord | null
      leftHeld: boolean
      loose: JournalRecord | null
      found: FoundRecord[]
    }

export interface EditJournalDeps {
  store: () => JournalStore | null
  /** `localStorage`: the record at a page leave the database did not confirm. */
  fallback: () => Storage | null
  /** The book in the editor and the edit generation it carries. */
  current: () => { book: Book; generation: number }
  now?: () => number
  /** A book removed: the folder names no record uses any more go (`used`: the folder ids in use). */
  pruneFolders?: (used: ReadonlySet<string>) => Promise<void>
}

/** One open of a book: only this open's own check releases or rekeys it. */
interface JournalOpen {
  readonly key: string
}

/**
 * How an open check ended. `kept`: a record applied stays (replaced next);
 * `blind`: the database's record was not read (or could not be set aside),
 * so this open never writes or deletes it; else `none`.
 */
export type ReleaseMode = 'kept' | 'none' | 'blind'

export interface EditJournal {
  /** A book opened with the disk state `base`; writes wait for `release`. */
  open: (
    key: string,
    id: string,
    base: string | null,
    gen: number,
  ) => JournalOpen
  /** The open's key is known now (its folder named). */
  rekey: (open: JournalOpen, key: string) => void
  /** Whether `open` is still the book the journal follows. */
  isOpen: (open: JournalOpen) => boolean
  /** The open's check is done (`ReleaseMode`); `keepLocal`: its `localStorage` record is never cleared or written over. */
  release: (open: JournalOpen, mode: ReleaseMode, keepLocal?: boolean) => void
  edited: () => void
  /** The key of the book the journal follows now; null: none yet. */
  openedKey: () => string | null
  /** The disk state the edits of `bookId` follow from, when the journal follows that book now (under any key). */
  followedBase: (bookId: string) => string | null | undefined
  /** A save is about to write `state`: the record names it first. */
  willWrite: (bookId: string, state: string) => Promise<void> | undefined
  /** A save of `generation` ended with the disk at `state`. */
  saved: (bookId: string, generation: number, state: string | null) => void
  /** Whether the database holds the open book's current edit (or nothing is unsaved). */
  confirmed: () => boolean
  /** Page leave: true when the edit is in the database or now in `localStorage`. */
  keepAtLeave: () => boolean
  /** The records of a book; `wait`: however long the database takes (an open), else a second (the shelf). */
  take: (
    key: string,
    bookId: string,
    options: { wait: boolean; loose?: string },
  ) => Promise<TakenRecords>
  /** Set a record aside for the question; true once committed (else its source must stay). */
  park: (key: string, record: JournalRecord) => Promise<boolean>
  /** The book's record goes from the database and `localStorage` (`keepLocal` / `keepDatabase`: not from there). */
  dropLive: (
    key: string,
    keepLocal?: boolean,
    keepDatabase?: boolean,
  ) => Promise<void>
  /** A record set aside goes (`foundKey`). */
  dropFound: (found: string) => Promise<void>
  /** A record asked about at the open of `key` is answered: it goes, or (another folder's) is not asked about here again. */
  settle: (key: string, found: FoundRecord) => Promise<void>
  /** A value this build cannot read moves under `found:` from the database (or `local`); true once committed. */
  setAside: (
    key: string,
    value: unknown,
    at: number,
    local?: boolean,
  ) => Promise<boolean>
  /** A `localStorage` record goes (one taken under another key). */
  clearLocal: (key: string) => void
  /** A shelf rename's record; its `localStorage` one goes once the database holds it, unless `keepLocal`. */
  replace: (key: string, r: JournalRecord, keepLocal?: boolean) => Promise<void>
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

/** `work`, or `instead` once `ms` have passed without it. */
export function bounded<T, U>(
  work: Promise<T>,
  instead: U,
  ms = OP_WAIT_MS,
): Promise<T | U> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<U>((resolve) => {
    timer = setTimeout(resolve, ms, instead)
  })
  return Promise.race<T | U>([work, late]).finally(() => {
    clearTimeout(timer)
  })
}

interface OpenBook extends JournalOpen {
  key: string
  bookId: string
  base: string | null
  pending: string | null
  savedGen: number
  /** What the stored record holds (`gen` -1: an older record); null: none. */
  stored: (Pick<JournalRecord, 'base' | 'pending'> & { gen: number }) | null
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
const answeredKey = (key: string): string => `answered:${key}`
/** One answered record: its key and its write (a newer write there is asked about again). */
const answerOf = (key: string, { at }: JournalRecord) => `${key}#${String(at)}`

function answeredOf(raw: unknown): Set<string> {
  const list: unknown[] = Array.isArray(raw) ? raw : []
  return new Set(list.filter((v): v is string => typeof v === 'string'))
}

/** Two stored values that hold the same (structured clones of JSON-like records). */
function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** A stored value of a book: its key in the database or (`local`) in `localStorage`, and the book key it is of. */
interface Stored {
  key: string
  of: string
  local: boolean
  raw: unknown
}

/** `work`, or a throw when it is not to be waited for and has not ended within OP_WAIT_MS. */
async function readIn<T>(work: Promise<T>, wait: boolean): Promise<T> {
  const value = wait ? await work : await bounded(work, NOT_READ)
  if (value === NOT_READ) {
    throw new Error('not read')
  }
  return value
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
    const run = () =>
      bounded(
        op().then(() => true),
        false,
      )
    const next = chain.then(run).catch(() => false)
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
    clearLeaveRecord(deps.fallback(), key)
  }

  function upToDate({ stored: r, base, pending }: OpenBook, gen: number) {
    return r?.gen === gen && r.base === base && r.pending === pending
  }

  /** A write that failed is tried again by itself once the wait is over. */
  function retryLater(): void {
    retryTimer ??= setTimeout(
      () => {
        retryTimer = undefined
        void schedule()
      },
      Math.max(0, retryAt - now()),
    )
  }

  async function pump(): Promise<void> {
    const s = open
    const { book, generation } = deps.current()
    if (s === null || s.held || s.closed || book.id !== s.bookId) {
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
        const { base, pending } = record
        s.stored = { gen: generation, base, pending }
      } else if (s.stored !== null) {
        // A save covered the record: its delete never waits for a write that failed before.
        await store.del(s.key)
        s.stored = null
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
    if (s === null || s.closed) {
      return s !== null
    }
    const { book, generation } = deps.current()
    return (
      book.id === s.bookId &&
      (generation <= s.savedGen || s.stored?.gen === generation)
    )
  }

  /** Every record of `bookId` in both stores under every folder name; `raw`: the database's under `key` (an unknown-folder key: none). */
  async function recordsOf(key: string, bookId: string, wait: boolean) {
    const ofBook = (of: string) =>
      of.endsWith(`/${bookId}`) && !of.includes(':')
    const stored = leaveRecords(deps.fallback())
      .filter(([k]) => ofBook(k))
      .map(([k, raw]): Stored => ({ key: k, of: k, local: true, raw }))
    const store = inDatabase(key) ? deps.store() : null
    if (store === null) {
      return { raw: undefined, stored }
    }
    const raw = await readIn(store.get(key), wait)
    for (const k of await readIn(store.keys(), wait)) {
      const of = bookKeyOf(k)
      if (k !== key && ofBook(of) && inDatabase(of)) {
        const value = await readIn(store.get(k), wait)
        stored.push({ key: k, of, local: false, raw: value })
      }
    }
    return { raw, stored }
  }

  /**
   * The records of `key` set aside, newest first (an older build's `aside:`
   * moves under `found:` at an open), then those under another folder's name
   * (moved, a new drive letter, a copy) not answered here: never applied.
   */
  async function foundOf(
    key: string,
    bookId: string,
    stored: Stored[],
    wait: boolean,
  ): Promise<FoundRecord[]> {
    const found: FoundRecord[] = []
    const own = stored.filter((s) => !s.local && s.of === key)
    const listed = new Map(own.map((s) => [s.key, s.raw]))
    for (const s of own.sort((a, b) => atOf(b.key) - atOf(a.key))) {
      const record = parseRecord(s.raw, bookId)
      if (s.key.startsWith('found:')) {
        found.push({ key: s.key, record, raw: s.raw })
        continue
      }
      const to = foundKey(key, atOf(s.key))
      if (listed.has(to)) {
        // A move cut between its put and its delete: the copy is asked about, never this one too. The same
        // value goes from here (its copy committed); another one waits until that copy is answered.
        if (wait && sameValue(listed.get(to), s.raw)) {
          await attempt(async () => {
            await storeOrThrow().del(s.key)
          })
        }
        continue
      }
      const moved = wait && (await move(s.key, to, s.raw))
      // One it still cannot read is not told of again at this open.
      if (record !== null) {
        found.push({ key: moved ? to : s.key, record })
      }
    }
    const others = stored.filter((s) => s.of !== key && inDatabase(s.of))
    const store = deps.store()
    if (others.length === 0 || store === null || !inDatabase(key)) {
      return found
    }
    const answered = answeredOf(await readIn(store.get(answeredKey(key)), wait))
    for (const s of others) {
      const record = parseRecord(s.raw, bookId)
      if (record !== null && !answered.has(answerOf(s.key, record))) {
        found.push({ key: s.key, record, elsewhere: true })
      }
    }
    return found
  }

  /** `value` goes under `to`; `from` goes once that write committed (the database's key, else `localStorage`'s). */
  function move(from: string, to: string, value: unknown, local = false) {
    return attempt(async () => {
      const store = storeOrThrow()
      await store.put(to, value)
      if (local) {
        clearFallback(from)
      } else {
        await store.del(from)
      }
    })
  }

  return {
    openedKey: () => open?.key ?? null,
    followedBase: (bookId) =>
      open?.closed === false && open.bookId === bookId ? open.base : undefined,
    open(key, bookId, base, generation) {
      const next: OpenBook = {
        key,
        bookId,
        base,
        pending: null,
        savedGen: generation,
        stored: null,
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
        s.stored = { gen: -1, base: null, pending: null }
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
      // No database, a recovery not decided yet (its record is the one on
      // disk) or a database that just failed: the save goes on at once.
      const writes = !s.held && !s.blind && inDatabase(s.key) && deps.store()
      return writes && now() >= retryAt
        ? bounded(schedule(), undefined, WILL_WRITE_WAIT_MS)
        : undefined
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
      // `keepLocal`: the record there could not be set aside, it is never written over.
      if (s === null || store === null || s.keepLocal || book.id !== s.bookId) {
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
      let listed: Awaited<ReturnType<typeof recordsOf>>
      let found: FoundRecord[]
      try {
        listed = await recordsOf(key, bookId, wait)
        found = await foundOf(key, bookId, listed.stored, wait)
      } catch {
        return { read: false }
      }
      const { raw, stored } = listed
      const leftAt = (k: string | undefined): unknown =>
        stored.find((s) => s.local && s.key === k)?.raw ?? null
      const live = parseRecord(raw, bookId)
      const leftRaw = leftAt(key)
      const left = parseRecord(leftRaw, bookId)
      return {
        read: true,
        live,
        foreign: live === null && raw !== undefined ? raw : undefined,
        foreignLeft: left === null && leftRaw !== null ? leftRaw : undefined,
        left,
        leftHeld: (leftRaw as { held?: unknown } | null)?.held === true,
        loose: loose === undefined ? null : parseRecord(leftAt(loose), bookId),
        found,
      }
    },
    park(key, record) {
      return attempt(async () => {
        await storeOrThrow().put(foundKey(key, record.at), record)
      })
    },
    dropLive(key, keepLocal = false, keepDatabase = false) {
      return enqueue(async () => {
        if (!keepDatabase && inDatabase(key)) {
          await deps.store()?.del(key)
        }
        if (!keepLocal) {
          clearFallback(key)
        }
      })
    },
    dropFound(found) {
      return enqueue(async () => {
        await deps.store()?.del(found)
      })
    },
    settle(key, found) {
      return enqueue(async () => {
        const store = storeOrThrow()
        if (found.elsewhere !== true || found.record === null) {
          await store.del(found.key)
          return
        }
        const note = answeredKey(key)
        const answers = answeredOf(await store.get(note))
        answers.add(answerOf(found.key, found.record))
        await store.put(note, [...answers])
      })
    },
    setAside: (key, value, at, local = false) =>
      move(key, foundKey(key, at), value, local),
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
        for (const k of await store.keys()) {
          // Its records set aside, and its answers about other folders' records.
          if (bookKeyOf(k) === key || k === answeredKey(key)) {
            await store.del(k)
          }
        }
        const left = [...(await store.keys())]
        left.push(...leaveRecords(deps.fallback()).map(([k]) => k))
        // Other folders' answers about its records go.
        const ofBook = key.slice(key.lastIndexOf('/'))
        const isNote = (k: string) =>
          k.startsWith('answered:') && k.endsWith(ofBook)
        for (const note of left.filter(isNote)) {
          const answers = [...answeredOf(await store.get(note))]
          const kept = answers.filter((a) =>
            left.includes(a.split('#', 1)[0] ?? ''),
          )
          if (kept.length < answers.length) {
            await (kept.length > 0 ? store.put(note, kept) : store.del(note))
          }
        }
        const folderOf = (k: string) => k.slice(0, k.lastIndexOf('/'))
        await deps.pruneFolders?.(
          new Set([...left, key].map((k) => folderOf(bookKeyOf(k)))),
        )
      })
    },
    idle() {
      return chain
    },
  }
}
