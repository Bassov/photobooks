import type { Book } from '../../core'
import type {
  BookLock,
  LibraryStorage,
  SessionDirectoryHandle,
  StorageFailureCode,
  StorageResult,
} from '../../project'
import type { RequestReadwritePermission } from './browserProjectSessionPlatform'
import type { SavePhase } from './autosaveController'
import {
  blockedAndPendingCleared,
  bookLockBlocked,
  bookLockReleased,
  bookLockTaken,
  regrantPending,
  regrantSettled,
} from './sessionState'
import type { SessionStore } from './sessionStore'

export const LOCK_BANNER_MESSAGE =
  'This book is open in another tab. Close it there and try again.'

const DEFAULT_LIBRARY_ID = 'library'

/** Id of the empty book shown while another tab holds the book. */
const LOCKED_PLACEHOLDER_BOOK_ID = 'locked-placeholder'

/** The folder's name, trimmed; `undefined` when it has none. */
export function handleDisplayLabel(
  handle: SessionDirectoryHandle,
): string | undefined {
  if ('name' in handle && typeof handle.name === 'string') {
    const name = handle.name.trim()
    return name.length > 0 ? name : undefined
  }
  return undefined
}

/** Same object, or `isSameEntry` says so; false when it cannot tell. */
export async function handlesReferToSameDirectory(
  left: SessionDirectoryHandle,
  right: SessionDirectoryHandle,
): Promise<boolean> {
  if (left === right) {
    return true
  }
  const leftEntry = left as {
    isSameEntry?: (other: SessionDirectoryHandle) => Promise<boolean>
  }
  if (typeof leftEntry.isSameEntry === 'function') {
    try {
      return await leftEntry.isSameEntry(right)
    } catch {
      return false
    }
  }
  return false
}

/** The session store's members the lock reads and writes. */
export type BookLockStore = Pick<
  SessionStore<object>,
  | 'get'
  | 'apply'
  | 'setStorage'
  | 'setLibraryId'
  | 'persistIds'
  | 'busy'
  | 'emit'
>

/** Autosave behind named operations (design Decision 3 `save`). */
interface BookLockSavePort {
  cancel: () => void
  reset: () => void
  phase: () => SavePhase
  /** Bumps the save epoch: a save in flight no longer lands. */
  invalidate: () => void
  run: () => void
}

/** The book-store bridge (design Decision 3 `doc`). */
interface BookLockDocPort {
  /**
   * `resetOpenBookState` (f17) onto an empty library book `emptyBookId`,
   * without dirty tracking; the session is clean after.
   */
  resetOpenBookState: (emptyBookId: string) => void
}

/** The library activation controller (direct dependency). */
interface BookLockActivationPort {
  bindLibrary: (
    libraryId: string,
    handle: SessionDirectoryHandle,
    storage: LibraryStorage,
    mode: 'browse',
  ) => Promise<StorageResult<void>>
  activateLoadedBook: (book: Book) => Promise<StorageResult<Book>>
}

export interface BookLockControllerHost {
  setEditorStatus: (message: string) => void
  createStorageFromHandle: (handle: SessionDirectoryHandle) => LibraryStorage
  rememberLibraryHandle: (
    libraryId: string,
    handle: SessionDirectoryHandle,
    label: string | undefined,
  ) => Promise<StorageResult<void>>
  peekLibraryHandle: (
    libraryId: string,
  ) => Promise<StorageResult<SessionDirectoryHandle>>
  resolveLibraryIdForHandle: (handle: SessionDirectoryHandle) => Promise<string>
  readPersistedIds: () => { libraryId: string | null; bookId: string | null }
  acquireBookLock: (bookId: string) => Promise<StorageResult<BookLock>>
  pickDirectory: () => Promise<FileSystemDirectoryHandle | null>
  requestReadwritePermission: RequestReadwritePermission
  /** Kept as a member until step 5: the unit fakes pin its message format. */
  humanMessageForCode: (code: StorageFailureCode, fallback: string) => string
  store: BookLockStore
  save: BookLockSavePort
  doc: BookLockDocPort
  activation: BookLockActivationPort
}

export interface BookLockController {
  getBlockedBookId: () => string | null
  getPendingRegrantLibraryId: () => string | null
  getPendingRegrantBookId: () => string | null
  hasHeldBookLock: () => boolean
  setPendingRegrant: (libraryId: string | null, bookId: string | null) => void
  clearBlockedAndPending: () => void
  releaseHeldBookLock: () => Promise<void>
  takeBookLock: (nextBookId: string) => Promise<StorageResult<void>>
  regrantWithHandle: (
    handle: SessionDirectoryHandle,
    options?: { requireSameAsStored?: SessionDirectoryHandle | null },
  ) => Promise<StorageResult<void>>
  regrantLibrary: () => Promise<StorageResult<void>>
  holdExternalBookLock: (nextBookId: string) => Promise<StorageResult<void>>
  releaseExternalBookLock: () => Promise<void>
  setHost: (next: BookLockControllerHost) => void
}

export function createBookLockController(
  initialHost: BookLockControllerHost,
): BookLockController {
  let host = initialHost
  let externalBookLock: BookLock | null = null

  function setHomeError(message: string | null): void {
    host.store.apply({ homeError: message })
    host.store.emit()
  }

  function setStatusError(code: StorageFailureCode, action: string): void {
    host.store.apply({ status: { kind: 'error', code, action } })
    host.setEditorStatus(host.humanMessageForCode(code, `Could not ${action}.`))
    host.store.emit()
  }

  function clearDocumentWhileLocked(): void {
    host.doc.resetOpenBookState(LOCKED_PLACEHOLDER_BOOK_ID)
    host.save.reset()
  }

  async function releaseHeldBookLock(): Promise<void> {
    host.save.cancel()
    host.save.invalidate()
    if (host.save.phase() === 'saving') {
      host.save.reset()
    }
    const lock = host.store.get().bookLock
    if (lock === null) {
      return
    }
    host.store.apply(bookLockReleased())
    await lock.release()
  }

  async function takeBookLock(
    nextBookId: string,
  ): Promise<StorageResult<void>> {
    await releaseHeldBookLock()
    const acquired = await host.acquireBookLock(nextBookId)
    if (!acquired.ok) {
      if (acquired.code === 'locked-elsewhere') {
        host.store.apply(bookLockBlocked(nextBookId))
        host.store.persistIds()
        clearDocumentWhileLocked()
        host.setEditorStatus(LOCK_BANNER_MESSAGE)
        host.store.emit()
      }
      return { ok: false, code: acquired.code }
    }
    host.store.apply(bookLockTaken(acquired.value))
    return { ok: true, value: undefined }
  }

  async function regrantWithHandle(
    handle: SessionDirectoryHandle,
    options: { requireSameAsStored?: SessionDirectoryHandle | null } = {},
  ): Promise<StorageResult<void>> {
    if (options.requireSameAsStored) {
      const same = await handlesReferToSameDirectory(
        options.requireSameAsStored,
        handle,
      )
      if (!same) {
        setHomeError(
          'That folder does not match the recent library. Pick the original folder.',
        )
        setStatusError('not-found', 're-grant')
        return { ok: false, code: 'not-found' }
      }
    }
    const midSession =
      host.store.get().bookId !== null && host.store.get().storage !== null
    const targetBookId =
      host.store.get().regrantBookId ?? host.readPersistedIds().bookId
    const nextStorage = host.createStorageFromHandle(handle)
    if (midSession) {
      const id = host.store.get().libraryId ?? DEFAULT_LIBRARY_ID
      const remembered = await host.rememberLibraryHandle(
        id,
        handle,
        handleDisplayLabel(handle),
      )
      if (!remembered.ok) {
        setStatusError(remembered.code, 're-grant')
        return remembered
      }
      host.store.setStorage(nextStorage)
      host.store.setLibraryId(id)
      host.store.apply({ accessPhase: 'idle' })
      setHomeError(null)
      host.store.apply(regrantSettled())
      host.store.emit()
      host.save.run()
      return { ok: true, value: undefined }
    }
    const meta = await nextStorage.getLibrary()
    if (!meta.ok) {
      setHomeError(
        host.humanMessageForCode(
          meta.code,
          'Could not open the library after grant.',
        ),
      )
      setStatusError(meta.code, 're-grant')
      return meta
    }
    const nextId =
      host.store.get().libraryId ??
      host.store.get().regrantLibraryId ??
      host.readPersistedIds().libraryId ??
      (await host.resolveLibraryIdForHandle(handle))
    // Bind without opening a book: the shelf, unless this tab knows its book
    // (spec "Permission-required re-grant"); never the library's first book.
    const bound = await host.activation.bindLibrary(
      nextId,
      handle,
      nextStorage,
      'browse',
    )
    if (!bound.ok) {
      return bound
    }
    host.store.apply(regrantSettled())
    setHomeError(null)
    const storageAfterBind = host.store.get().storage
    if (targetBookId === null || storageAfterBind === null) {
      host.store.emit()
      return { ok: true, value: undefined }
    }
    const loaded = await storageAfterBind.loadBook(targetBookId)
    const activated = loaded.ok
      ? await host.activation.activateLoadedBook(loaded.value)
      : loaded
    if (!activated.ok) {
      // The shelf with its message: the library is back, the book is not.
      host.store.apply({ surface: 'library' })
      host.setEditorStatus('')
      setHomeError(
        host.humanMessageForCode(
          activated.code,
          'Could not open the book after grant.',
        ),
      )
      return { ok: false, code: activated.code }
    }
    host.store.apply({ surface: 'editor' })
    host.store.emit()
    return { ok: true, value: undefined }
  }

  async function regrantLibrary(): Promise<StorageResult<void>> {
    const result = await host.store.busy(async () => {
      setHomeError(null)
      const targetLibraryId =
        host.store.get().regrantLibraryId ??
        host.store.get().libraryId ??
        host.readPersistedIds().libraryId
      if (targetLibraryId) {
        const peeked = await host.peekLibraryHandle(targetLibraryId)
        if (peeked.ok) {
          const permission = await host.requestReadwritePermission(peeked.value)
          if (permission === 'granted') {
            return regrantWithHandle(peeked.value)
          }
          if (permission === 'denied') {
            setHomeError(
              'Write permission was denied. Allow access to continue.',
            )
            setStatusError('permission-required', 're-grant')
            return { ok: false as const, code: 'permission-required' as const }
          }
          const picked = await host.pickDirectory()
          if (!picked) {
            setHomeError('Library folder was not selected.')
            return { ok: false as const, code: 'not-found' as const }
          }
          return regrantWithHandle(picked, {
            requireSameAsStored: peeked.value,
          })
        }
        setHomeError(
          'Could not find the stored library folder. Use Open to pick it again.',
        )
        setStatusError('not-found', 're-grant')
        return { ok: false as const, code: 'not-found' as const }
      }
      const handle = await host.pickDirectory()
      if (!handle) {
        setHomeError('Library folder was not selected.')
        return { ok: false as const, code: 'not-found' as const }
      }
      return regrantWithHandle(handle)
    })
    return result ?? { ok: false, code: 'not-found' }
  }

  async function holdExternalBookLock(
    nextBookId: string,
  ): Promise<StorageResult<void>> {
    await releaseHeldBookLock()
    if (externalBookLock) {
      await externalBookLock.release()
      externalBookLock = null
    }
    const acquired = await host.acquireBookLock(nextBookId)
    if (!acquired.ok) {
      return { ok: false, code: acquired.code }
    }
    externalBookLock = acquired.value
    return { ok: true, value: undefined }
  }

  async function releaseExternalBookLock(): Promise<void> {
    if (externalBookLock) {
      await externalBookLock.release()
      externalBookLock = null
    }
  }

  return {
    getBlockedBookId: () => host.store.get().blockedBookId,
    getPendingRegrantLibraryId: () => host.store.get().regrantLibraryId,
    getPendingRegrantBookId: () => host.store.get().regrantBookId,
    hasHeldBookLock: () => host.store.get().bookLock !== null,
    setPendingRegrant(libraryId, bookId): void {
      host.store.apply(regrantPending(libraryId, bookId))
    },
    clearBlockedAndPending(): void {
      host.store.apply(blockedAndPendingCleared())
    },
    releaseHeldBookLock,
    takeBookLock,
    regrantWithHandle,
    regrantLibrary,
    holdExternalBookLock,
    releaseExternalBookLock,
    setHost(next): void {
      host = next
    },
  }
}
