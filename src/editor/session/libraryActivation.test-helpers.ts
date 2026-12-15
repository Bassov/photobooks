import assert from 'node:assert/strict'
import { vi } from 'vitest'
import { makeBook } from '../../core/testing/fixtures'
import type {
  LibraryStorage,
  SessionDirectoryHandle,
  StorageFailureCode,
  StorageResult,
} from '../../project'
import type {
  LibraryActivationHost,
  LibraryActivationStore,
} from './libraryActivation'
import type {
  AccessPhase,
  ProjectSessionStatus,
  ProjectSessionSurface,
} from './sessionState'
import {
  createSessionStore,
  INITIAL_SESSION_VALUE,
  type SessionValue,
} from './sessionStore'

function success<T>(value: T): StorageResult<T> {
  return { ok: true, value }
}

function failure(code: StorageFailureCode): StorageResult<never> {
  return { ok: false, code }
}

function handleName(handle: SessionDirectoryHandle): string {
  if ('name' in handle && typeof handle.name === 'string') {
    return handle.name
  }
  return 'unnamed'
}

interface Ids {
  libraryId: string | null
  bookId: string | null
}

/** One spy per write the activation makes, named after the old host setters. */
function createWriteSpies() {
  return {
    resetAutosave: vi.fn<() => void>(),
    cancelAutosave: vi.fn<() => void>(),
    emit: vi.fn<() => void>(),
    clearAssetSources: vi.fn<() => void>(),
    setPendingRegrant:
      vi.fn<(libraryId: string | null, bookId: string | null) => void>(),
    clearBlockedAndPending: vi.fn<() => void>(),
    releaseHeldBookLock: vi.fn<() => void>(),
    persistIds: vi.fn<(ids: Ids) => void>(),
    setStatus: vi.fn<(next: ProjectSessionStatus) => void>(),
    setAccessPhase: vi.fn<(phase: AccessPhase) => void>(),
    setHomeError: vi.fn<(message: string | null) => void>(),
    setDirty: vi.fn<(next: boolean) => void>(),
    setSurface: vi.fn<(next: ProjectSessionSurface) => void>(),
    setBookId: vi.fn<(id: string | null) => void>(),
    setLibraryId: vi.fn<(id: string | null) => void>(),
    /** Active ids the persist effect writes when it clears them. */
    setActiveIds: vi.fn<(ids: Ids) => void>(),
    /** The persist effect cleared the stored ids. */
    clearPersistedIdKeys: vi.fn<() => void>(),
    setRestorePending: vi.fn<(next: boolean) => void>(),
  }
}

type WriteSpies = ReturnType<typeof createWriteSpies>

/** Fires the write spies for a patch, key by key. */
function recordPatch(spies: WriteSpies, patch: Partial<SessionValue>): void {
  if (patch.status !== undefined) spies.setStatus(patch.status)
  if (patch.accessPhase !== undefined) spies.setAccessPhase(patch.accessPhase)
  if ('homeError' in patch) spies.setHomeError(patch.homeError ?? null)
  if (patch.surface !== undefined) spies.setSurface(patch.surface)
  if ('bookId' in patch) spies.setBookId(patch.bookId ?? null)
  if (patch.restorePending !== undefined) {
    spies.setRestorePending(patch.restorePending)
  }
  if ('blockedBookId' in patch) {
    spies.clearBlockedAndPending()
  } else if ('regrantLibraryId' in patch) {
    spies.setPendingRegrant(
      patch.regrantLibraryId ?? null,
      patch.regrantBookId ?? null,
    )
  }
}

function createFakes() {
  return {
    book: makeBook({ id: 'session-book', gallery: [] }),
    dirty: false,
    editorStatus: null as string | null,
    heldLocks: new Set<string>(),
    flushResult: success(undefined) as StorageResult<void>,
    pickDirectory: (): Promise<FileSystemDirectoryHandle | null> =>
      Promise.resolve(null),
    storagesByHandle: new Map<string, LibraryStorage>(),
    resolveIdByHandle: new Map<string, string>(),
    remembered: new Map<string, SessionDirectoryHandle>(),
    recallResults: new Map<string, StorageResult<SessionDirectoryHandle>>(),
    recallThrows: new Set<string>(),
    /** IndexedDB labels by library id (remembered libraries). */
    labels: new Map<string, string>(),
    /** Handle names whose folder reads say `NotFoundError`. */
    goneFolders: new Set<string>(),
    activeIds: { libraryId: null, bookId: null } as Ids,
    persisted: { libraryId: null, bookId: null } as Ids,
    assetClears: 0,
    takeBookLockResult: null as StorageResult<void> | null,
    getActiveIdsImpl: null as (() => Promise<Ids>) | null,
  }
}

/**
 * Memory deps for `createLibraryActivation`: the real session store over
 * memory effects, fake ports and one spy per write. Read and arrange state
 * through the accessors (`deps.libraryId = 'x'`); arrange writes do not fire
 * the spies.
 */
export function createTestDeps() {
  const real = createSessionStore<object>({
    initial: {
      ...INITIAL_SESSION_VALUE,
      restorePending: false,
      surface: 'library',
    },
    initialSnapshot: {},
    effects: {
      bindStorage: () => undefined,
      persistIds: (ids) => {
        deps.persistIds(ids)
        deps.persisted = { ...ids }
        deps.activeIds = { ...ids }
        if (ids.libraryId === null && ids.bookId === null) {
          deps.clearPersistedIdKeys()
          deps.setActiveIds({ ...ids })
        }
      },
      lookupLabel: (id) => Promise.resolve(deps.labels.get(id) ?? null),
    },
    snapshotOf: () => ({}),
  })

  const state = {
    get storage() {
      return real.get().storage
    },
    set storage(next: LibraryStorage | null) {
      real.apply({ storage: next })
    },
    get libraryId() {
      return real.get().libraryId
    },
    set libraryId(next: string | null) {
      real.apply({ libraryId: next })
    },
    get bookId() {
      return real.get().bookId
    },
    set bookId(next: string | null) {
      real.apply({ bookId: next })
    },
    get accessPhase() {
      return real.get().accessPhase
    },
    set accessPhase(next: AccessPhase) {
      real.apply({ accessPhase: next })
    },
    get surface() {
      return real.get().surface
    },
    set surface(next: ProjectSessionSurface) {
      real.apply({ surface: next })
    },
    get status() {
      return real.get().status
    },
    set status(next: ProjectSessionStatus) {
      real.apply({ status: next })
    },
    get homeError() {
      return real.get().homeError
    },
    set homeError(next: string | null) {
      real.apply({ homeError: next })
    },
    get restorePending() {
      return real.get().restorePending
    },
    set restorePending(next: boolean) {
      real.apply({ restorePending: next })
    },
    get preferredLibraryId() {
      return real.get().preferredLibraryId
    },
    get libraryMissing() {
      return real.get().libraryMissing
    },
    set libraryMissing(next: boolean) {
      real.apply({ libraryMissing: next })
    },
    /** The ids a regrant reopens, or null when none is pending. */
    get pendingRegrant(): Ids | null {
      const { regrantLibraryId, regrantBookId } = real.get()
      if (regrantLibraryId === null && regrantBookId === null) return null
      return { libraryId: regrantLibraryId, bookId: regrantBookId }
    },
  }
  const deps = Object.assign(state, createFakes(), createWriteSpies())

  const store: LibraryActivationStore = {
    get: () => real.get(),
    apply: (patch) => {
      real.apply(patch)
      recordPatch(deps, patch)
    },
    setStorage: (next) => {
      real.setStorage(next)
    },
    setLibraryId: (id) => {
      real.setLibraryId(id)
      deps.setLibraryId(id)
    },
    persistIds: () => {
      real.persistIds()
    },
    bindLibrary: (storage, id) => {
      real.bindLibrary(storage, id)
      deps.setLibraryId(id)
    },
    unbindLibrary: () => {
      deps.setLibraryId(null)
      deps.setBookId(null)
      real.unbindLibrary()
    },
    // No busy guard: every call runs.
    busy: (task) => task(),
    emit: () => {
      deps.emit()
      real.emit()
    },
  }

  const host: LibraryActivationHost = {
    pickDirectory: () => deps.pickDirectory(),
    createStorageFromHandle: (handle) => {
      const name = handleName(handle)
      const next = deps.storagesByHandle.get(name)
      assert(next, `missing storage for handle ${name}`)
      return next
    },
    resolveLibraryIdForHandle: (handle) =>
      Promise.resolve(
        deps.resolveIdByHandle.get(handleName(handle)) ?? handleName(handle),
      ),
    getActiveIds: () =>
      deps.getActiveIdsImpl
        ? deps.getActiveIdsImpl()
        : Promise.resolve(deps.activeIds),
    rememberLibraryHandle: (id, handle) => {
      deps.remembered.set(id, handle)
      return Promise.resolve(success(undefined))
    },
    recallLibraryHandle: (id) => {
      if (deps.recallThrows.has(id)) {
        return Promise.reject(new Error('recall boom'))
      }
      const forced = deps.recallResults.get(id)
      if (forced) {
        return Promise.resolve(forced)
      }
      const handle = deps.remembered.get(id)
      if (!handle) {
        return Promise.resolve(failure('not-found'))
      }
      return Promise.resolve(success(handle))
    },
    peekLibraryHandle: (id) => {
      const handle = deps.remembered.get(id)
      return Promise.resolve(handle ? success(handle) : failure('not-found'))
    },
    getLibraryLabel: (id) => Promise.resolve(deps.labels.get(id) ?? null),
    libraryFolderMissing: (handle) =>
      Promise.resolve(deps.goneFolders.has(handleName(handle))),
    setEditorStatus: (message) => {
      deps.editorStatus = message
    },
    upgradeSessionAssets: () => Promise.resolve(),
    readPersistedIds: () => deps.persisted,
    store,
    save: {
      flushBeforeRelease: () => Promise.resolve(deps.flushResult),
      cancel: () => {
        deps.cancelAutosave()
      },
      reset: () => {
        deps.setDirty(false)
        deps.dirty = false
        deps.resetAutosave()
      },
    },
    doc: {
      getBook: () => deps.book,
      withoutDirtyTrackingAsync: (fn) => fn(),
      resetOpenBookState: (next) => {
        deps.book = next ?? makeBook({ id: 'empty-book-id', gallery: [] })
      },
      clearAssetSources: () => {
        deps.clearAssetSources()
        deps.assetClears += 1
      },
      activated: () => Promise.resolve(),
    },
    locks: {
      releaseHeldBookLock: () => {
        deps.releaseHeldBookLock()
        deps.heldLocks.clear()
        return Promise.resolve()
      },
      takeBookLock: (id) => {
        if (deps.takeBookLockResult) {
          return Promise.resolve(deps.takeBookLockResult)
        }
        if (deps.heldLocks.has(id)) {
          return Promise.resolve(failure('locked-elsewhere'))
        }
        deps.heldLocks.add(id)
        return Promise.resolve(success(undefined))
      },
    },
  }

  return Object.assign(deps, { host })
}

export type TestDeps = ReturnType<typeof createTestDeps>
