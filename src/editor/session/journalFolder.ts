import { journalKey, unknownFolderKey, type JournalStore } from './editJournal'

/**
 * The journal's name for a library folder. A copy of a library folder (a
 * second folder, a synced one) has the same library id and the same book
 * ids, so the journal keys its records by a name of its own for each folder:
 * an id kept in the journal's database next to the folder's handle, matched
 * with `isSameEntry`. A folder never seen before gets a new id.
 */
export const FOLDERS_KEY = 'folders'

interface FolderEntry {
  id: string
  handle: unknown
}

function entries(raw: unknown): FolderEntry[] {
  if (!Array.isArray(raw)) {
    return []
  }
  return raw.filter(
    (entry): entry is FolderEntry =>
      typeof (entry as { id?: unknown } | null | undefined)?.id === 'string',
  )
}

/**
 * Whether two handles name one folder: `isSameEntry` for the browser's
 * handles; the plain objects the test seams pass compare by their fields.
 */
export async function sameFolder(
  left: unknown,
  right: unknown,
): Promise<boolean> {
  if (left === right) {
    return true
  }
  const entry = left as {
    isSameEntry?: (other: unknown) => Promise<boolean>
  } | null
  if (typeof entry?.isSameEntry === 'function') {
    try {
      return await entry.isSameEntry(right)
    } catch {
      return false
    }
  }
  return JSON.stringify(left) === JSON.stringify(right)
}

/** The journal's names of the library folders a page opened, by their storage. */
export interface JournalFolders {
  /** A storage made from the folder `handle`: its name is looked up (or made) now. */
  register: (storage: object, handle: unknown) => void
  /** The journal keys of `bookId` in the folder of `storage` (library `libraryId`). */
  keys: (
    storage: object | null,
    libraryId: string,
    bookId: string,
  ) => JournalKeys
}

export interface JournalKeys {
  /** The key as known now: the folder's, else the unknown-folder key. */
  now: string
  /** The key once the folder is named, however long the database takes. */
  ready: Promise<string>
  /** The book's unknown-folder key (`localStorage` only). */
  loose: string
}

/** `hold`: told each folder name the page uses, inside the naming lock (`holdFolderInUse` in the browser). */
export function createJournalFolders(
  store: () => JournalStore | null,
  newId: () => string,
  hold?: (id: string) => void,
): JournalFolders {
  const named = new WeakMap<
    object,
    { id: string | null; ready: Promise<string | null> }
  >()
  return {
    register(storage, handle) {
      if (named.has(storage)) {
        return
      }
      const db = store()
      const entry: { id: string | null; ready: Promise<string | null> } = {
        id: null,
        ready: Promise.resolve(null),
      }
      if (db !== null) {
        entry.ready = journalFolderId(db, handle, newId, undefined, hold).then(
          (id) => {
            entry.id = id
            return id
          },
        )
      }
      named.set(storage, entry)
    },
    keys(storage, libraryId, bookId) {
      const loose = unknownFolderKey(libraryId, bookId)
      const entry = storage === null ? undefined : named.get(storage)
      const of = (id: string | null | undefined) =>
        typeof id === 'string' ? journalKey(id, bookId) : loose
      return {
        now: of(entry?.id),
        ready:
          entry === undefined ? Promise.resolve(loose) : entry.ready.then(of),
        loose,
      }
    },
  }
}

/** The Web Lock every page of this browser holds to read and name a folder. */
export const FOLDERS_LOCK = 'photobooks:journal-folders'

/** Runs `run` alone: no other page (or call of this page) reads or names a folder meanwhile. */
export type FoldersLock = <T>(run: () => Promise<T>) => Promise<T>

const pageChains = new WeakMap<object, Promise<unknown>>()

/** The browser's Web Locks; `null` in some hosts (happy-dom), absent in others. */
function webLocks(): LockManager | null | undefined {
  return (globalThis as { navigator?: { locks?: LockManager | null } })
    .navigator?.locks
}

/** The shared Web Lock a page holds on each folder name it uses, for as long as it lives. */
export const FOLDER_IN_USE_LOCK = 'photobooks:journal-folder:'

const heldHere = new Set<string>()

/**
 * The page holds the folder name `id` in use (a shared Web Lock, released
 * when the page goes): a book removed in another tab never drops it. The
 * request is made at once, so a prune that runs after the naming lock sees
 * it held or pending. Without Web Locks: nothing.
 */
export function holdFolderInUse(id: string): void {
  const locks = webLocks()
  if (locks == null || heldHere.has(id)) {
    return
  }
  heldHere.add(id)
  locks
    .request(
      FOLDER_IN_USE_LOCK + id,
      { mode: 'shared' },
      () => new Promise<never>(() => undefined),
    )
    .catch(() => {
      heldHere.delete(id)
    })
}

/** The folder names some page of this browser holds in use; null: not known (nothing may be dropped). */
async function foldersInUse(): Promise<ReadonlySet<string> | null> {
  const locks = webLocks()
  if (locks == null) {
    return new Set()
  }
  try {
    const { held = [], pending = [] } = await locks.query()
    const names = [...held, ...pending].map(({ name }) => name ?? '')
    return new Set(
      names
        .filter((name) => name.startsWith(FOLDER_IN_USE_LOCK))
        .map((name) => name.slice(FOLDER_IN_USE_LOCK.length)),
    )
  } catch {
    return null
  }
}

/**
 * The Web Lock `FOLDERS_LOCK` across the tabs of this browser; without Web
 * Locks, one call after the other on `store` within the page.
 */
function foldersLock(store: object): FoldersLock {
  return (run) => {
    const locks = webLocks()
    if (locks != null) {
      return locks.request(FOLDERS_LOCK, run)
    }
    const result = (pageChains.get(store) ?? Promise.resolve()).then(run, run)
    pageChains.set(
      store,
      result.catch(() => undefined),
    )
    return result
  }
}

/**
 * The names of folders no record uses (`used`: the folder ids that some record still has) go, but never one a
 * page holds in use (`inUse`: `foldersInUse`; null: none goes), so a tab open on a folder with no record yet keeps
 * its name.
 */
export async function dropUnusedFolders(
  store: JournalStore,
  used: ReadonlySet<string>,
  lock: FoldersLock = foldersLock(store),
  inUse: () => Promise<ReadonlySet<string> | null> = foldersInUse,
): Promise<void> {
  await lock(async () => {
    const held = await inUse()
    if (held === null) {
      return
    }
    const known = entries(await store.get(FOLDERS_KEY))
    const kept = known.filter(({ id }) => used.has(id) || held.has(id))
    if (kept.length < known.length) {
      await store.put(FOLDERS_KEY, kept)
    }
  })
}

/**
 * The journal id of the folder `handle`, waiting as long as the database
 * takes; null when the database fails (the journal then keeps no record of
 * the folder's books in it). The read, the compare and the put of a new
 * name run inside one lock: two tabs that name a new folder at once get one
 * name, never one each with the last put winning. `hold` is told the name
 * inside that lock (before a prune of another tab can run).
 */
export async function journalFolderId(
  store: JournalStore,
  handle: unknown,
  newId: () => string,
  lock: FoldersLock = foldersLock(store),
  hold?: (id: string) => void,
): Promise<string | null> {
  try {
    return await lock(async () => {
      const known = entries(await store.get(FOLDERS_KEY))
      for (const entry of known) {
        if (await sameFolder(entry.handle, handle)) {
          hold?.(entry.id)
          return entry.id
        }
      }
      const id = newId()
      await store.put(FOLDERS_KEY, [...known, { id, handle }])
      hold?.(id)
      return id
    })
  } catch {
    return null
  }
}
