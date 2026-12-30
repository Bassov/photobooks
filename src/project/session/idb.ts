import {
  ACTIVE_KEY,
  isReservedSessionKey,
  LABEL_KEY,
  parseActiveIds,
  parseLibraryLabel,
  parseRecents,
  RECENTS_KEY,
} from './libraryLabel'
import { DEFAULT_LIBRARY_ID } from './types'

const DB_NAME = 'photobooks-session'
export const LIBRARY_HANDLES_STORE = 'library-handles'
export const SOURCE_ROOT_HANDLES_STORE = 'source-root-handles'
export const BOOK_PHOTO_ROOTS_STORE = 'book-photo-roots'
export const SOURCE_ROOT_ENTRY_INDEX_STORE = 'source-root-entry-index'
export const SITE_EXPORT_FOLDERS_STORE = 'site-export-folders'
/** v4: folder-manifest store (path→size/mtime + optional dims); v5: site export folders. */
const DB_VERSION = 5

export { ACTIVE_KEY, LABEL_KEY, RECENTS_KEY }

const ALL_STORES = [
  LIBRARY_HANDLES_STORE,
  SOURCE_ROOT_HANDLES_STORE,
  BOOK_PHOTO_ROOTS_STORE,
  SOURCE_ROOT_ENTRY_INDEX_STORE,
  SITE_EXPORT_FOLDERS_STORE,
] as const

export type SessionIdbGetResult =
  { present: true; value: unknown } | { present: false }

type SessionIdbMutation =
  { op: 'set'; key: string; value: unknown } | { op: 'del'; key: string }

export interface SessionIdb {
  get: (key: string) => Promise<SessionIdbGetResult>
  set: (key: string, value: unknown) => Promise<void>
  del: (key: string) => Promise<void>
  keys: () => Promise<string[]>
  runReadwrite: (mutations: readonly SessionIdbMutation[]) => Promise<void>
}

function ensureStores(db: IDBDatabase): void {
  for (const storeName of ALL_STORES) {
    if (!db.objectStoreNames.contains(storeName)) {
      db.createObjectStore(storeName)
    }
  }
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onerror = () => {
      reject(request.error ?? new Error('indexedDB request failed'))
    }
    request.onsuccess = () => {
      resolve(request.result)
    }
  })
}

function waitForTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => {
      resolve()
    }
    tx.onerror = () => {
      reject(tx.error ?? new Error('indexedDB transaction failed'))
    }
    tx.onabort = () => {
      reject(tx.error ?? new Error('indexedDB transaction aborted'))
    }
  })
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onerror = () => {
      reject(request.error ?? new Error('indexedDB open failed'))
    }
    request.onupgradeneeded = () => {
      const db = request.result
      ensureStores(db)
      // Recents → single-library migration runs after open (needs async gets).
    }
    request.onsuccess = () => {
      resolve(request.result)
    }
  })
}

/**
 * The edit journal's own database: a version bump of the session database
 * would lock an older build (after a rollback) out of its library handles,
 * and a journal that fails must never touch them.
 */
const JOURNAL_DB_NAME = 'photobooks-journal'
const JOURNAL_DB_VERSION = 1
export const EDIT_JOURNAL_STORE = 'edits'

function openJournalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(JOURNAL_DB_NAME, JOURNAL_DB_VERSION)
    request.onerror = () => {
      reject(request.error ?? new Error('indexedDB open failed'))
    }
    // Blocked (another tab holds an older version open): the journal gives
    // up on this write instead of waiting; an open that ends later closes.
    let blocked = false
    request.onblocked = () => {
      blocked = true
      reject(new Error('indexedDB open blocked'))
    }
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(EDIT_JOURNAL_STORE)) {
        request.result.createObjectStore(EDIT_JOURNAL_STORE)
      }
    }
    request.onsuccess = () => {
      if (blocked) {
        request.result.close()
        return
      }
      resolve(request.result)
    }
  })
}

/**
 * Adopt the most recent legacy `__recents` entry as the single library handle,
 * drop other handle keys and `__recents`, and store the label.
 */
export async function migrateLegacyRecents(idb: SessionIdb): Promise<void> {
  const recentsStored = await idb.get(RECENTS_KEY)
  if (!recentsStored.present) {
    return
  }
  const recents = parseRecents(recentsStored.value)
  const mutations: SessionIdbMutation[] = [{ op: 'del', key: RECENTS_KEY }]
  const mostRecent = recents[0] ?? null

  if (mostRecent === null) {
    await idb.runReadwrite(mutations)
    return
  }

  const preferredId = mostRecent.id
  const handleStored = await idb.get(preferredId)
  const allKeys = await idb.keys()

  for (const key of allKeys) {
    if (isReservedSessionKey(key)) {
      continue
    }
    if (key === preferredId && handleStored.present) {
      continue
    }
    mutations.push({ op: 'del', key })
  }

  if (handleStored.present) {
    if (preferredId !== DEFAULT_LIBRARY_ID) {
      mutations.push({ op: 'del', key: preferredId })
      mutations.push({
        op: 'set',
        key: DEFAULT_LIBRARY_ID,
        value: handleStored.value,
      })
    }
    const existingLabel = await idb.get(LABEL_KEY)
    if (
      !existingLabel.present ||
      parseLibraryLabel(existingLabel.value) === null
    ) {
      mutations.push({
        op: 'set',
        key: LABEL_KEY,
        value: mostRecent.label,
      })
    }
    const activeStored = await idb.get(ACTIVE_KEY)
    if (activeStored.present) {
      const active = parseActiveIds(activeStored.value)
      if (
        active.libraryId !== null &&
        active.libraryId !== DEFAULT_LIBRARY_ID
      ) {
        mutations.push({
          op: 'set',
          key: ACTIVE_KEY,
          value: {
            libraryId: DEFAULT_LIBRARY_ID,
            bookId: active.bookId,
          },
        })
      }
    }
  }

  await idb.runReadwrite(mutations)
}

function createStoreIdb(
  storeName: string,
  open: () => Promise<IDBDatabase> = openDb,
  writeOptions?: IDBTransactionOptions,
): SessionIdb {
  return {
    async get(key) {
      const db = await open()
      try {
        const tx = db.transaction(storeName, 'readonly')
        const store = tx.objectStore(storeName)
        const raw: unknown = await requestToPromise(
          store.get(key) as IDBRequest<unknown>,
        )
        if (raw === undefined) {
          return { present: false }
        }
        return { present: true, value: raw }
      } finally {
        db.close()
      }
    },
    async set(key, value) {
      await this.runReadwrite([{ op: 'set', key, value }])
    },
    async del(key) {
      await this.runReadwrite([{ op: 'del', key }])
    },
    async keys() {
      const db = await open()
      try {
        const tx = db.transaction(storeName, 'readonly')
        const store = tx.objectStore(storeName)
        const raw = await requestToPromise(store.getAllKeys())
        return raw.map(String)
      } finally {
        db.close()
      }
    },
    async runReadwrite(mutations) {
      const db = await open()
      try {
        const tx = db.transaction(storeName, 'readwrite', writeOptions)
        const store = tx.objectStore(storeName)
        for (const mutation of mutations) {
          if (mutation.op === 'set') {
            store.put(mutation.value, mutation.key)
          } else {
            store.delete(mutation.key)
          }
        }
        await waitForTransaction(tx)
      } finally {
        db.close()
      }
    },
  }
}

/** Library directory handles only (`library-handles`). */
export function createSessionIdb(): SessionIdb {
  return createStoreIdb(LIBRARY_HANDLES_STORE)
}

/** Photo source-root directory handles (`source-root-handles`). */
export function createSourceRootIdb(): SessionIdb {
  return createStoreIdb(SOURCE_ROOT_HANDLES_STORE)
}

/** Book → photo source-root binding (`book-photo-roots`). */
export function createBookPhotoRootIdb(): SessionIdb {
  return createStoreIdb(BOOK_PHOTO_ROOTS_STORE)
}

/** Photo source-root entry index (`source-root-entry-index`). */
export function createSourceRootEntryIndexIdb(): SessionIdb {
  return createStoreIdb(SOURCE_ROOT_ENTRY_INDEX_STORE)
}

/**
 * Edit journal records per library and book (`photobooks-journal` /
 * `edits`); a write is durable on disk when it resolves (`strict`), so a
 * crash of the browser or the computer keeps it too.
 */
export function createEditJournalIdb(): SessionIdb {
  return createStoreIdb(EDIT_JOURNAL_STORE, openJournalDb, {
    durability: 'strict',
  })
}

/** Export site folder handle per library id (`site-export-folders`). */
export function createSiteExportFolderIdb(): SessionIdb {
  return createStoreIdb(SITE_EXPORT_FOLDERS_STORE)
}
