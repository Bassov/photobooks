import { emptiedOnLoad, ensureDefaultParent, type Book } from '../../core'
import { listLostOnLoad } from '../../project/photoList'
import { openedStatus } from '../editorStatus'
import {
  DEFAULT_LIBRARY_ID,
  type BookSummary,
  type LibraryStorage,
  type SessionDirectoryHandle,
  type StorageFailureCode,
  type StorageResult,
} from '../../project'
import { handleDisplayLabel, LOCK_BANNER_MESSAGE } from './bookLockController'
import {
  accessCleared,
  permissionRequired,
  recentsBumped,
  regrantPending,
  type ProjectSessionStatus,
} from './sessionState'
import type { SessionStore } from './sessionStore'

/** Home error when browser site storage (IndexedDB) cannot be read; the welcome screen offers Retry. */
export const STORAGE_UNAVAILABLE_MESSAGE =
  'Browser storage is unavailable, so your saved library cannot be read. Check that site data is allowed, then retry.'

/** The message the home screen and editor status show for a failure code. */
export function humanMessageForCode(
  code: StorageFailureCode,
  fallback: string,
): string {
  switch (code) {
    case 'locked-elsewhere':
      return LOCK_BANNER_MESSAGE
    case 'storage-unavailable':
      return STORAGE_UNAVAILABLE_MESSAGE
    case 'permission-required':
      return 'Folder access is required. Use Grant access and allow write permission.'
    default:
      return fallback
  }
}

/** The session store's members the activation reads and writes. */
export type LibraryActivationStore = Pick<
  SessionStore<object>,
  | 'get'
  | 'apply'
  | 'setStorage'
  | 'setLibraryId'
  | 'persistIds'
  | 'bindLibrary'
  | 'unbindLibrary'
  | 'busy'
  | 'emit'
>

/** Autosave and the dirty flag behind named operations (design Decision 3 `save`). */
interface LibraryActivationSavePort {
  /** Saves pending edits before the open book is released. */
  flushBeforeRelease: () => Promise<StorageResult<void>>
  cancel: () => void
  /** The session is clean: dirty false, then autosave reset. */
  reset: () => void
}

/** The book-store bridge (design Decision 3 `doc`). */
interface LibraryActivationDocPort {
  getBook: () => Book
  withoutDirtyTrackingAsync: <T>(fn: () => Promise<T>) => Promise<T>
  /**
   * `resetOpenBookState` (f17) onto `book`, without dirty tracking; with no
   * book, onto an empty library book with a fresh id.
   */
  resetOpenBookState: (book?: Book) => void
  clearAssetSources: () => void
  /**
   * After a book is in the editor: leave copy and photo-folder restore. Runs
   * behind the open editor; the activation does not await it.
   */
  activated: () => Promise<void>
}

/** The book lock controller (direct dependency). */
interface LibraryActivationLocksPort {
  releaseHeldBookLock: () => Promise<void>
  takeBookLock: (bookId: string) => Promise<StorageResult<void>>
}

export interface LibraryActivationHost {
  pickDirectory: () => Promise<FileSystemDirectoryHandle | null>
  createStorageFromHandle: (handle: SessionDirectoryHandle) => LibraryStorage
  resolveLibraryIdForHandle: (handle: SessionDirectoryHandle) => Promise<string>
  getActiveIds: () => Promise<{
    libraryId: string | null
    bookId: string | null
  }>
  rememberLibraryHandle: (
    libraryId: string,
    handle: SessionDirectoryHandle,
    label: string | undefined,
  ) => Promise<StorageResult<void>>
  recallLibraryHandle: (
    libraryId: string,
  ) => Promise<StorageResult<SessionDirectoryHandle>>
  /** Stored handle without a permission check. */
  peekLibraryHandle: (
    libraryId: string,
  ) => Promise<StorageResult<SessionDirectoryHandle>>
  /** Label kept in IndexedDB; non-null means the library is remembered. */
  getLibraryLabel: (libraryId: string) => Promise<string | null>
  /** True when reading the folder's root says it is gone (deleted, unplugged). */
  libraryFolderMissing: (handle: SessionDirectoryHandle) => Promise<boolean>
  setEditorStatus: (message: string) => void
  upgradeSessionAssets: () => Promise<void>
  readPersistedIds: () => { libraryId: string | null; bookId: string | null }
  store: LibraryActivationStore
  save: LibraryActivationSavePort
  doc: LibraryActivationDocPort
  locks: LibraryActivationLocksPort
}

export interface LibraryActivation {
  createLibrary: () => Promise<StorageResult<void>>
  openLibrary: () => Promise<StorageResult<void>>
  /** Rebind the library the last change of folder left (`Switch back`). */
  switchBackLibrary: () => Promise<StorageResult<void>>
  bindLibrary: (
    nextLibraryId: string,
    handle: SessionDirectoryHandle,
    nextStorage: LibraryStorage,
    mode?: 'adopt' | 'open' | 'browse',
  ) => Promise<StorageResult<void>>
  adoptCurrentBookInLibrary: () => Promise<StorageResult<Book>>
  activateLoadedBook: (book: Book) => Promise<StorageResult<Book>>
  selectRecentLibrary: (
    recentLibraryId: string,
  ) => Promise<StorageResult<readonly BookSummary[]>>
  openBookFromHome: (
    recentLibraryId: string,
    nextBookId: string,
  ) => Promise<StorageResult<Book>>
  tryRestore: () => Promise<StorageResult<Book | null>>
  /** Settles once every restore started so far has landed (test seams wait on it). */
  whenRestoreSettled: () => Promise<void>
  /** Settles once every folder check started behind an opened book has landed (test seams wait on it). */
  whenFolderCheckSettled: () => Promise<void>
  /** After a `not-found` read of the open library: flag it missing when its folder is gone. */
  checkLibraryFolder: () => Promise<void>
  setHost: (next: LibraryActivationHost) => void
}

interface BoundLibrary {
  libraryId: string
  handle: SessionDirectoryHandle
}

export function createLibraryActivation(
  initialHost: LibraryActivationHost,
): LibraryActivation {
  let host = initialHost
  // Settles when the last `tryRestore` lands; binds wait so it cannot clear them.
  let restoreSettled: Promise<unknown> = Promise.resolve()
  // Settles when every folder check started behind an opened book has landed.
  let folderCheckSettled: Promise<unknown> = Promise.resolve()
  // The library the last change of folder left (`Switch back`).
  let leftLibrary: BoundLibrary | null = null

  function setHomeError(message: string | null): void {
    host.store.apply({ homeError: message })
    host.store.emit()
  }

  function setStatus(next: ProjectSessionStatus): void {
    host.store.apply({ status: next })
    if (next.kind === 'error') {
      host.setEditorStatus(
        humanMessageForCode(next.code, `Could not ${next.action}.`),
      )
    }
    host.store.emit()
  }

  /** Writes access-required (regrant ids + permission), then emits. */
  function setPermissionRequired(
    libraryId: string | null,
    bookId: string | null,
  ): void {
    host.store.apply(permissionRequired(libraryId, bookId))
    host.store.emit()
  }

  function bookHasContent(book: Book): boolean {
    if (book.gallery.length > 0) {
      return true
    }
    return book.spreads.some((spread) =>
      spread.frames.some((frame) => frame.assetId !== undefined),
    )
  }

  async function activateLoadedBook(
    loaded: Book,
  ): Promise<StorageResult<Book>> {
    // Every opened book has a default master; an added one is empty, so the
    // book looks the same and saves with the next edit.
    const book = ensureDefaultParent(loaded)
    const libraryId = host.store.get().libraryId
    if (!libraryId) {
      return { ok: false, code: 'not-found' }
    }
    const locked = await host.locks.takeBookLock(book.id)
    if (!locked.ok) {
      return { ok: false, code: locked.code }
    }
    host.store.apply({ bookId: book.id })
    host.store.persistIds()
    host.doc.resetOpenBookState(book)
    host.save.reset()
    setStatus({ kind: 'open', libraryId, bookId: book.id })
    host.store.apply({ surface: 'editor' })
    host.setEditorStatus(
      openedStatus(emptiedOnLoad(loaded), listLostOnLoad(loaded)),
    )
    // The folder is restored and re-scanned behind the open editor: a caller
    // (and its busy gate) never waits on the walk; its findings emit their
    // own notices (reopen-before-folder-check). The restore reports what it
    // finds through results (missing, access asked again); a throw is a fault
    // of its own, which once rejected the open of a book already shown.
    const check = host.doc.activated().catch(() => undefined)
    folderCheckSettled = Promise.allSettled([folderCheckSettled, check])
    return { ok: true, value: book }
  }

  async function adoptCurrentBookInLibrary(): Promise<StorageResult<Book>> {
    const { storage, libraryId } = host.store.get()
    if (!storage || !libraryId) {
      const failure = { ok: false as const, code: 'not-found' as const }
      setStatus({ kind: 'error', code: 'not-found', action: 'adopt book' })
      return failure
    }
    await host.upgradeSessionAssets()
    const current = host.doc.getBook()
    const existing = await storage.loadBook(current.id)
    if (existing.ok) {
      if (!bookHasContent(current)) {
        return activateLoadedBook(existing.value)
      }
      const locked = await host.locks.takeBookLock(current.id)
      if (!locked.ok) {
        return { ok: false, code: locked.code }
      }
      host.store.apply({ bookId: current.id })
      host.store.persistIds()
      setStatus({ kind: 'open', libraryId, bookId: current.id })
      return existing
    }
    const created = await storage.createBook(current)
    if (!created.ok) {
      setStatus({
        kind: 'error',
        code: created.code,
        action: 'adopt book',
      })
      return created
    }
    const locked = await host.locks.takeBookLock(created.value.id)
    if (!locked.ok) {
      return { ok: false, code: locked.code }
    }
    host.store.apply({ bookId: created.value.id })
    host.store.persistIds()
    setStatus({
      kind: 'open',
      libraryId,
      bookId: created.value.id,
    })
    host.setEditorStatus('Book created in library')
    return created
  }

  async function pickAndActivateLibraryBook(
    summaries: readonly { id: string }[],
  ): Promise<StorageResult<Book>> {
    const { storage } = host.store.get()
    if (!storage) {
      return { ok: false, code: 'not-found' }
    }
    const currentId = host.doc.getBook().id
    let first: Book | null = null
    let withContent: Book | null = null
    for (const summary of summaries) {
      const loaded = await storage.loadBook(summary.id)
      if (!loaded.ok) {
        continue
      }
      first ??= loaded.value
      if (!bookHasContent(loaded.value)) {
        continue
      }
      if (summary.id === currentId) {
        return await activateLoadedBook(loaded.value)
      }
      withContent ??= loaded.value
    }
    const chosen = withContent ?? first
    if (!chosen) {
      return adoptCurrentBookInLibrary()
    }
    return activateLoadedBook(chosen)
  }

  async function activateLibraryAfterBind(
    mode: 'adopt' | 'open' | 'browse',
  ): Promise<StorageResult<void>> {
    if (mode === 'browse') {
      // Bind only — library screen lists books / empty create.
      if (bookHasContent(host.doc.getBook())) {
        host.doc.resetOpenBookState()
        host.doc.clearAssetSources()
      }
      return { ok: true, value: undefined }
    }
    if (mode === 'open') {
      const { storage } = host.store.get()
      if (!storage) {
        return { ok: false, code: 'not-found' }
      }
      const listed = await storage.listBooks()
      if (!listed.ok) {
        setStatus({
          kind: 'error',
          code: listed.code,
          action: 'open library',
        })
        return listed
      }
      if (listed.value.length > 0) {
        const opened = await pickAndActivateLibraryBook(listed.value)
        if (!opened.ok) {
          return { ok: false, code: opened.code }
        }
        return { ok: true, value: undefined }
      }
      // Empty library: never import a foreign in-memory document.
      if (bookHasContent(host.doc.getBook())) {
        host.doc.resetOpenBookState()
        host.doc.clearAssetSources()
      }
    }
    const adopted = await adoptCurrentBookInLibrary()
    if (!adopted.ok) {
      return { ok: false, code: adopted.code }
    }
    return { ok: true, value: undefined }
  }

  async function bindLibrary(
    nextLibraryId: string,
    handle: SessionDirectoryHandle,
    nextStorage: LibraryStorage,
    mode: 'adopt' | 'open' | 'browse' = 'adopt',
  ): Promise<StorageResult<void>> {
    // A restore still recalling the stored handle would clear this library
    // (and its new book) when it lands; bind after it instead.
    await restoreSettled
    await host.locks.releaseHeldBookLock()
    host.store.bindLibrary(nextStorage, nextLibraryId)
    host.store.apply({ bookId: null })
    host.store.persistIds()
    setStatus({
      kind: 'open',
      libraryId: nextLibraryId,
      bookId: null,
    })
    // Before the book opens, not after: a leave copy it takes is unsaved, and
    // a reset after it would show "Saved" while the copy is not on disk.
    host.save.reset()
    const activated = await host.doc.withoutDirtyTrackingAsync(() =>
      activateLibraryAfterBind(mode),
    )
    if (!activated.ok) {
      host.store.unbindLibrary()
      setStatus({
        kind: 'error',
        code: activated.code,
        action: 'open library',
      })
      host.store.emit()
      return activated
    }
    const remembered = await host.rememberLibraryHandle(
      nextLibraryId,
      handle,
      handleDisplayLabel(handle),
    )
    if (!remembered.ok) {
      await host.locks.releaseHeldBookLock()
      host.store.unbindLibrary()
      host.store.apply(accessCleared())
      host.doc.resetOpenBookState()
      host.doc.clearAssetSources()
      host.save.reset()
      host.store.apply({ surface: 'library' })
      setHomeError(
        humanMessageForCode(
          remembered.code,
          'Could not remember this library. Try again.',
        ),
      )
      setStatus({
        kind: 'error',
        code: remembered.code,
        action: 'open library',
      })
      host.store.emit()
      return remembered
    }
    leftLibrary = null
    if (host.store.get().accessPhase === 'permission-required') {
      host.store.apply({ accessPhase: 'idle' })
    }
    // Folders share the default id, so the id alone does not change on a
    // switch: the shelf's listing reads again on the revision.
    host.store.apply({
      ...recentsBumped(host.store.get().recentsRevision),
      surface: mode === 'browse' ? 'library' : 'editor',
    })
    host.store.emit()
    return { ok: true, value: undefined }
  }

  async function releaseOpenBookForNewLibrary(): Promise<void> {
    if (host.store.get().storage === null && host.store.get().bookId === null) {
      return
    }
    await host.locks.releaseHeldBookLock()
    // The persist effect clears the stored and active ids (ids are null now).
    host.store.unbindLibrary()
    host.store.apply(accessCleared())
    host.doc.resetOpenBookState()
    host.save.reset()
    setStatus({ kind: 'idle' })
  }

  async function createLibrary(): Promise<StorageResult<void>> {
    const result = await host.store.busy(async () => {
      setHomeError(null)
      const handle = await host.pickDirectory()
      if (!handle) {
        setHomeError('Library folder was not selected.')
        return { ok: false as const, code: 'not-found' as const }
      }
      const flushed = await host.save.flushBeforeRelease()
      if (!flushed.ok) {
        return flushed
      }
      await releaseOpenBookForNewLibrary()
      const nextStorage = host.createStorageFromHandle(handle)
      // An existing library.json keeps its publish statuses and templates
      // (rewritten as read, under the library lock); a new one is created.
      const written = await nextStorage.updateLibrary((stored) => stored)
      if (!written.ok) {
        const message = humanMessageForCode(
          written.code,
          'Could not create the library folder.',
        )
        setHomeError(message)
        setStatus({
          kind: 'error',
          code: written.code,
          action: 'create library',
        })
        return written
      }
      const nextId = await host.resolveLibraryIdForHandle(handle)
      return bindChangedFolder(nextId, handle, nextStorage)
    })
    return result ?? { ok: false, code: 'not-found' }
  }

  // The library current now, however it came in (bind, restore, recent,
  // regrant). Read before a bind: it may overwrite the same id's handle.
  async function currentLibrary(): Promise<BoundLibrary | null> {
    await restoreSettled
    const currentId = host.store.get().libraryId
    if (host.store.get().storage === null || currentId === null) {
      return null
    }
    const peeked = await host.peekLibraryHandle(currentId)
    return peeked.ok ? { libraryId: currentId, handle: peeked.value } : null
  }

  // A change of folder that leaves a bound library keeps it for `Switch back`.
  async function bindChangedFolder(
    nextLibraryId: string,
    handle: SessionDirectoryHandle,
    nextStorage: LibraryStorage,
  ): Promise<StorageResult<void>> {
    const leaving = await currentLibrary()
    const bound = await bindLibrary(
      nextLibraryId,
      handle,
      nextStorage,
      'browse',
    )
    leftLibrary = leaving
    return bound
  }

  async function switchBackLibrary(): Promise<StorageResult<void>> {
    const result = await host.store.busy(async () => {
      const target = leftLibrary
      if (target === null) {
        return { ok: false as const, code: 'not-found' as const }
      }
      setHomeError(null)
      const flushed = await host.save.flushBeforeRelease()
      if (!flushed.ok) {
        return flushed
      }
      const nextStorage = host.createStorageFromHandle(target.handle)
      return bindLibrary(target.libraryId, target.handle, nextStorage, 'browse')
    })
    return result ?? { ok: false, code: 'not-found' }
  }

  async function openLibrary(): Promise<StorageResult<void>> {
    const result = await host.store.busy(async () => {
      setHomeError(null)
      const handle = await host.pickDirectory()
      if (!handle) {
        setHomeError('Library folder was not selected.')
        return { ok: false as const, code: 'not-found' as const }
      }
      const flushed = await host.save.flushBeforeRelease()
      if (!flushed.ok) {
        return flushed
      }
      const nextStorage = host.createStorageFromHandle(handle)
      const meta = await nextStorage.getLibrary()
      if (!meta.ok) {
        const message = humanMessageForCode(
          meta.code,
          'Could not open the library folder.',
        )
        setHomeError(message)
        setStatus({
          kind: 'error',
          code: meta.code,
          action: 'open library',
        })
        return meta
      }
      const nextId = await host.resolveLibraryIdForHandle(handle)
      return bindChangedFolder(nextId, handle, nextStorage)
    })
    return result ?? { ok: false, code: 'not-found' }
  }

  async function selectRecentLibrary(
    recentLibraryId: string,
  ): Promise<StorageResult<readonly BookSummary[]>> {
    const result = await host.store.busy(async () => {
      setHomeError(null)
      let recalled: StorageResult<SessionDirectoryHandle>
      try {
        recalled = await host.recallLibraryHandle(recentLibraryId)
      } catch {
        return { ok: false as const, code: 'not-found' as const }
      }
      if (!recalled.ok) {
        if (recalled.code === 'permission-required') {
          setPermissionRequired(recentLibraryId, null)
          setStatus({
            kind: 'error',
            code: 'permission-required',
            action: 'open recent library',
          })
        } else {
          setHomeError(
            humanMessageForCode(
              recalled.code,
              'Could not open that recent library.',
            ),
          )
        }
        return { ok: false as const, code: recalled.code }
      }
      const nextStorage = host.createStorageFromHandle(recalled.value)
      const listed = await nextStorage.listBooks()
      if (!listed.ok) {
        setHomeError(humanMessageForCode(listed.code, 'Could not list books.'))
        setStatus({
          kind: 'error',
          code: listed.code,
          action: 'list books',
        })
        return listed
      }
      if (host.store.get().accessPhase === 'permission-required') {
        host.store.apply({ accessPhase: 'idle' })
        host.store.emit()
      }
      return listed
    })
    return result ?? { ok: false, code: 'not-found' }
  }

  async function openBoundLibraryBook(
    libraryKey: string,
    nextBookId: string,
    nextStorage: LibraryStorage,
  ): Promise<StorageResult<Book>> {
    await host.locks.releaseHeldBookLock()
    host.store.apply({ bookId: null })
    if (host.store.get().accessPhase === 'permission-required') {
      host.store.apply({ accessPhase: 'idle' })
    }
    setStatus({
      kind: 'open',
      libraryId: libraryKey,
      bookId: null,
    })
    const loaded = await nextStorage.loadBook(nextBookId)
    if (!loaded.ok) {
      if (loaded.code === 'not-found') {
        await checkLibraryFolder()
      }
      host.store.apply(accessCleared())
      setHomeError(
        humanMessageForCode(loaded.code, 'Could not open that book.'),
      )
      setStatus({
        kind: 'error',
        code: loaded.code,
        action: 'open book',
      })
      host.store.apply({ surface: 'library' })
      host.store.emit()
      return loaded
    }
    const activated = await activateLoadedBook(loaded.value)
    if (!activated.ok) {
      host.store.apply(accessCleared())
      host.doc.resetOpenBookState()
      host.doc.clearAssetSources()
      host.store.apply({ surface: 'library' })
      host.setEditorStatus('')
      setHomeError(
        humanMessageForCode(activated.code, 'Could not open that book.'),
      )
      host.store.emit()
      return activated
    }
    host.store.apply({ surface: 'editor' })
    setHomeError(null)
    host.store.emit()
    return activated
  }

  async function openBookFromHome(
    recentLibraryId: string,
    nextBookId: string,
  ): Promise<StorageResult<Book>> {
    const result = await host.store.busy(async () => {
      setHomeError(null)
      const boundStorage = host.store.get().storage
      if (
        boundStorage !== null &&
        host.store.get().libraryId === recentLibraryId
      ) {
        return openBoundLibraryBook(recentLibraryId, nextBookId, boundStorage)
      }
      let recalled: StorageResult<SessionDirectoryHandle>
      try {
        recalled = await host.recallLibraryHandle(recentLibraryId)
      } catch {
        return { ok: false as const, code: 'not-found' as const }
      }
      if (!recalled.ok) {
        if (recalled.code === 'permission-required') {
          setPermissionRequired(recentLibraryId, nextBookId)
          setStatus({
            kind: 'error',
            code: 'permission-required',
            action: 'open book',
          })
        } else {
          setHomeError(
            humanMessageForCode(recalled.code, 'Could not open that book.'),
          )
        }
        return { ok: false as const, code: recalled.code }
      }
      const nextStorage = host.createStorageFromHandle(recalled.value)
      host.store.bindLibrary(nextStorage, recentLibraryId)
      const opened = await openBoundLibraryBook(
        recentLibraryId,
        nextBookId,
        nextStorage,
      )
      if (!opened.ok) {
        host.store.unbindLibrary()
        host.store.apply(accessCleared())
        host.store.apply({ surface: 'library' })
        host.store.emit()
        return opened
      }
      const remembered = await host.rememberLibraryHandle(
        recentLibraryId,
        recalled.value,
        handleDisplayLabel(recalled.value),
      )
      if (!remembered.ok) {
        await host.locks.releaseHeldBookLock()
        host.store.unbindLibrary()
        host.store.apply(accessCleared())
        host.doc.resetOpenBookState()
        host.doc.clearAssetSources()
        host.save.reset()
        host.store.apply({ surface: 'library' })
        setHomeError(
          humanMessageForCode(
            remembered.code,
            'Could not remember this library. Try again.',
          ),
        )
        setStatus({
          kind: 'error',
          code: remembered.code,
          action: 'open book',
        })
        host.store.emit()
        return remembered
      }
      return opened
    })
    return result ?? { ok: false, code: 'not-found' }
  }

  async function clearStaleRestoreState(): Promise<void> {
    await host.locks.releaseHeldBookLock()
    // The persist effect clears the stored and active ids (ids are null now).
    host.store.unbindLibrary()
    host.save.reset()
    host.store.apply(accessCleared())
    setStatus({ kind: 'idle' })
  }

  /** A remembered library whose folder is gone: keep its id and label, show welcome. */
  async function keepMissingLibrary(id: string): Promise<void> {
    await host.locks.releaseHeldBookLock()
    host.store.setStorage(null)
    host.store.setLibraryId(id)
    host.store.apply({ bookId: null })
    host.save.reset()
    host.store.apply(accessCleared())
    setStatus({ kind: 'idle' })
    host.store.apply({ surface: 'welcome' })
  }

  async function checkLibraryFolder(): Promise<void> {
    const id = host.store.get().libraryId
    if (host.store.get().storage === null || id === null) {
      return
    }
    const peeked = await host.peekLibraryHandle(id)
    if (!peeked.ok || !(await host.libraryFolderMissing(peeked.value))) {
      return
    }
    host.store.apply({ libraryMissing: true })
    host.store.emit()
  }

  async function tryRestore(): Promise<StorageResult<Book | null>> {
    let missing = false
    const running = host.store.busy(async () => {
      host.store.apply({ restorePending: true })
      setHomeError(null)
      host.store.emit()
      try {
        host.save.cancel()
        const id = host.readPersistedIds().libraryId ?? DEFAULT_LIBRARY_ID
        let recalled: StorageResult<SessionDirectoryHandle>
        try {
          recalled = await host.recallLibraryHandle(id)
        } catch {
          await clearStaleRestoreState()
          host.store.apply({ surface: 'welcome' })
          host.store.emit()
          return { ok: true as const, value: null }
        }
        if (!recalled.ok) {
          if (recalled.code === 'storage-unavailable') {
            // Keep persisted ids: the browser store is only unreachable, not stale.
            await host.locks.releaseHeldBookLock()
            host.store.setStorage(null)
            host.store.apply({ bookId: null })
            host.save.reset()
            host.store.apply({ surface: 'welcome' })
            setHomeError(
              humanMessageForCode(
                'storage-unavailable',
                'Could not read saved folder access.',
              ),
            )
            setStatus({
              kind: 'error',
              code: 'storage-unavailable',
              action: 'restore library',
            })
            return { ok: true as const, value: null }
          }
          if (recalled.code === 'permission-required') {
            await host.locks.releaseHeldBookLock()
            host.store.setStorage(null)
            host.store.apply({ bookId: null })
            host.store.setLibraryId(id)
            host.store.apply(regrantPending(id, host.readPersistedIds().bookId))
            host.save.reset()
            host.store.apply({ surface: 'welcome' })
            host.store.apply({ accessPhase: 'permission-required' })
            host.store.emit()
            setStatus({
              kind: 'error',
              code: 'permission-required',
              action: 'restore library',
            })
            return { ok: true as const, value: null }
          }
          // Remembered (a label is stored) but the handle is not found: keep it.
          if (
            recalled.code === 'not-found' &&
            (await host.getLibraryLabel(id)) !== null
          ) {
            missing = true
            await keepMissingLibrary(id)
            return { ok: true as const, value: null }
          }
          await clearStaleRestoreState()
          host.store.apply({ surface: 'welcome' })
          host.store.emit()
          return { ok: true as const, value: null }
        }
        // Chromium keeps `granted` on a deleted folder; only a read tells.
        if (await host.libraryFolderMissing(recalled.value)) {
          missing = true
          await keepMissingLibrary(id)
          return { ok: true as const, value: null }
        }
        const nextStorage = host.createStorageFromHandle(recalled.value)
        host.store.setStorage(nextStorage)
        host.store.setLibraryId(id)
        const persistedBookId = host.readPersistedIds().bookId
        if (!persistedBookId) {
          host.store.apply({ surface: 'library', accessPhase: 'idle' })
          host.store.emit()
          return { ok: true as const, value: null }
        }
        // the editor surface comes with the loaded book (`activateLoadedBook`), never before: a surface shown while
        // the book loads draws the session's stand-in book, 300 × 300 mm (whole-book-page-shape)
        const loaded = await nextStorage.loadBook(persistedBookId)
        if (!loaded.ok) {
          await clearStaleRestoreState()
          host.store.setStorage(nextStorage)
          host.store.setLibraryId(id)
          host.store.apply({ surface: 'library' })
          setHomeError(
            humanMessageForCode(
              loaded.code,
              'Could not restore the previous book.',
            ),
          )
          setStatus({
            kind: 'error',
            code: loaded.code,
            action: 'restore book',
          })
          return loaded
        }
        const activated = await activateLoadedBook(loaded.value)
        if (!activated.ok) {
          // the book is held elsewhere: its editor says so (`locked-elsewhere`), as a restore always has
          host.store.apply({ surface: 'editor' })
        }
        return activated
      } finally {
        try {
          const active = await host.getActiveIds()
          host.store.apply({ preferredLibraryId: active.libraryId })
        } catch {
          host.store.apply({ preferredLibraryId: null })
        }
        host.store.apply({ libraryMissing: missing, restorePending: false })
        host.store.emit()
      }
    })
    // Chain: a call dropped by the busy guard must not shorten the wait.
    restoreSettled = Promise.allSettled([restoreSettled, running])
    const result = await running
    return result ?? { ok: true, value: null }
  }

  return {
    createLibrary,
    openLibrary,
    switchBackLibrary,
    bindLibrary,
    adoptCurrentBookInLibrary,
    activateLoadedBook,
    selectRecentLibrary,
    openBookFromHome,
    tryRestore,
    async whenRestoreSettled(): Promise<void> {
      await restoreSettled
    },
    async whenFolderCheckSettled(): Promise<void> {
      await folderCheckSettled
    },
    checkLibraryFolder,
    setHost(next): void {
      host = next
    },
  }
}
