import type { AssetSource } from '../assets'
import type {
  PhotoWorkerRequest,
  PhotoWorkerResponse,
} from '../photo/processPhoto'
import {
  addSpread,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_PRINT_PROFILE_ID,
  defaultCover,
  defaultEndpapers,
  defaultPrintProfileRef,
  ensureDefaultParent,
  setPrintProfile,
  type Asset,
  type Book,
  type BookOp,
  type GridPatch,
} from '../core'
import {
  clearRegisteredAssetSources,
  getRegisteredAssetSource as getRegisteredFromRegistry,
  registerAssetSource as registerInRegistry,
} from './assetSourceRegistry'
import {
  createFsaLibraryStorage,
  createMemoryLibraryStorage,
  createMemorySessionState,
  displayBookTitle,
  normalizeBookTitleInput,
  DEFAULT_LIBRARY_ID,
  type BookSummary,
  type LibraryStorage,
  type SessionDirectoryHandle,
  type SessionState,
  type StorageFailureCode,
  type StorageResult,
} from '../project'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  subscribeBookStore,
} from './bookStore'
import { resetOpenBookState } from './session/openBookState'
import {
  isEditorGestureActive,
  resetEditorGestureForTests,
  subscribeEditorGesture,
} from './editorGesture'
import {
  getEditorStatus,
  isStatusPillVisible,
  setEditorStatus,
} from './editorStatus'
import {
  clearLeaveCopy,
  readLeaveCopy,
  writeLeaveCopy,
} from './session/leaveCopy'
import { clearThumbsAndDerivedCacheForTests } from './clearThumbsForTests'
import { getBackgroundWarmStatsForTests } from './thumbBackgroundWarm'
import {
  getThumbBulkHydrateStatsForTests,
  getThumbCacheStatsForTests,
  type ThumbBulkHydrateStats,
} from './thumbCache'
import { awaitPendingHashes, resetPendingHashesForTests } from './pendingHashes'
import {
  createAutosaveController,
  type SavePhase,
} from './session/autosaveController'
import type {
  AccessPhase,
  ProjectSessionStatus,
  ProjectSessionSurface,
} from './session/sessionState'
import {
  createSessionStore,
  INITIAL_SESSION_VALUE,
  type SessionStore,
  type SessionValue,
} from './session/sessionStore'
import {
  createBookLockController,
  LOCK_BANNER_MESSAGE,
  type BookLockController,
  type BookLockControllerHost,
} from './session/bookLockController'
import {
  browserPickDirectory,
  browserRequestReadPermission,
  browserRequestReadwritePermission,
  browserTimers,
  createDefaultSession,
  defaultStorageFromHandle,
  type ProjectSessionTimers,
  type RequestReadwritePermission,
} from './session/browserProjectSessionPlatform'
import {
  cancelFolderRescan,
  getPhotoRootSessionSnapshot,
  regrantPhotoFolder as regrantPhotoFolderSession,
  resetPhotoRootSessionForTests,
  restorePhotoFolderForActiveBook,
} from './photoRootSession'
import {
  createLibraryActivation,
  type LibraryActivation,
  type LibraryActivationHost,
} from './session/libraryActivation'
import { upgradeSessionAssetsForLibrary } from './upgradeSessionAssets'
import { bindSavedTemplatesLibrary } from './savedTemplates'
import {
  bindPrintProfilesLibrary,
  printProfilesSettled,
} from './printProfilesStore'
import { bindSiteSettingsLibrary } from './siteSettingsStore'
import { exposeDerivativesTestApi } from '../derivatives/pool'

const DEFAULT_AUTOSAVE_DEBOUNCE_MS = 1000

const ACTIVE_BOOK_KEY = 'photobooks.activeBookId'
const LIBRARY_ID_KEY = 'photobooks.libraryId'

type Listener = () => void

export interface ProjectSessionSnapshot {
  libraryOpen: boolean
  bookId: string | null
  libraryId: string | null
  status: ProjectSessionStatus
  dirty: boolean
  savePhase: SavePhase
  /** True while `savePhase === 'saving'` (manual or autosave). */
  saving: boolean
  accessPhase: AccessPhase
  blockedBookId: string | null
  surface: ProjectSessionSurface
  /** True until the initial `tryRestore` settles. */
  restorePending: boolean
  /** True while a home/editor library action is in flight. */
  actionBusy: boolean
  /** Bumped when library binding changes so library UI can refresh. */
  recentsRevision: number
  /** Last session error message for the UI (human-readable). */
  homeError: string | null
  /** Last active library id from session state. */
  preferredLibraryId: string | null
  /** Folder-name label for the remembered library. */
  libraryLabel: string | null
  /** A remembered library whose folder was not found (deleted, unplugged). */
  libraryMissing: boolean
}

export interface ProjectSessionDeps {
  session?: SessionState
  createStorage?: (root: SessionDirectoryHandle) => LibraryStorage
  pickDirectory?: () => Promise<FileSystemDirectoryHandle | null>
  requestReadwritePermission?: RequestReadwritePermission
  timers?: ProjectSessionTimers
  storageKey?: Storage
  /** Leave copies of unsaved edits (`localStorage`). */
  leaveCopyStorage?: Storage
  nowId?: () => string
  autosaveDebounceMs?: number
}

let session: SessionState = createDefaultSession()
let createStorageFromHandle: (root: SessionDirectoryHandle) => LibraryStorage =
  defaultStorageFromHandle
let pickDirectory: () => Promise<FileSystemDirectoryHandle | null> =
  browserPickDirectory
let requestReadwritePermission: RequestReadwritePermission =
  browserRequestReadwritePermission
let storageKey: Storage | null =
  typeof sessionStorage === 'undefined' ? null : sessionStorage
let nowId: () => string = () => crypto.randomUUID()
/** Where leave copies go (`localStorage` in the browser). */
let leaveCopyStore: Storage | null = null
/** Edit generation the newest leave copy holds; a save from it on clears it. */
let leaveCopyGeneration = 0

let dirty = false
let editGeneration = 0
let ignoreBookStoreDirty = false
let lastBookRef: Book | null = getBookStoreSnapshot().book
let autosave = createAutosaveController({
  timers: browserTimers,
  debounceMs: DEFAULT_AUTOSAVE_DEBOUNCE_MS,
  isGestureActive: isEditorGestureActive,
  awaitPendingHashes,
})
/** Bumped to invalidate in-flight saves before releasing a book lock. */
let saveEpoch = 0

/**
 * The session phase (library, book, access, surface, home UI fields) in one
 * store; it emits per changed snapshot and runs the id / storage / label
 * effects.
 */
const sessionStore: SessionStore<ProjectSessionSnapshot> = createSessionStore({
  initial: INITIAL_SESSION_VALUE,
  initialSnapshot: {
    libraryOpen: false,
    bookId: null,
    libraryId: null,
    status: { kind: 'idle' },
    dirty: false,
    savePhase: autosave.getSavePhase(),
    saving: autosave.getSavePhase() === 'saving',
    accessPhase: 'idle',
    blockedBookId: null,
    surface: 'welcome',
    restorePending: true,
    actionBusy: false,
    recentsRevision: 0,
    homeError: null,
    preferredLibraryId: null,
    libraryLabel: null,
    libraryMissing: false,
  },
  effects: {
    // Every library switch goes here: My templates, print profiles and site
    // settings follow `library.json`.
    bindStorage: (next) => {
      void bindSavedTemplatesLibrary(next)
      void bindPrintProfilesLibrary(next)
      void bindSiteSettingsLibrary(next)
    },
    persistIds: ({ libraryId, bookId }) => {
      if (storageKey) {
        if (libraryId) {
          storageKey.setItem(LIBRARY_ID_KEY, libraryId)
        } else {
          storageKey.removeItem(LIBRARY_ID_KEY)
        }
        if (bookId) {
          storageKey.setItem(ACTIVE_BOOK_KEY, bookId)
        } else {
          storageKey.removeItem(ACTIVE_BOOK_KEY)
        }
      }
      void session.setActiveIds({
        libraryId,
        bookId,
      })
    },
    lookupLabel: (id) => session.getLibraryLabel(id),
  },
  snapshotOf: (value) => {
    const savePhase = autosave.getSavePhase()
    return {
      libraryOpen: value.storage !== null,
      bookId: value.bookId,
      libraryId: value.libraryId,
      status: value.status,
      dirty,
      savePhase,
      saving: savePhase === 'saving',
      accessPhase: value.accessPhase,
      blockedBookId: bookLocks.getBlockedBookId(),
      surface: value.surface,
      restorePending: value.restorePending,
      actionBusy: value.actionBusy,
      recentsRevision: value.recentsRevision,
      homeError: value.homeError,
      preferredLibraryId: value.preferredLibraryId,
      libraryLabel: value.libraryLabel,
      libraryMissing: value.libraryMissing,
    }
  },
})

/** The session fields, read live (as the module `let`s were). */
function current(): Readonly<SessionValue> {
  return sessionStore.get()
}

/**
 * The bound storage, read live after the caller's awaits (checked before
 * them); unbound in between throws, as the `let` read did.
 */
function liveStorage(): LibraryStorage {
  const { storage } = current()
  if (storage === null) {
    throw new TypeError('Library storage was released mid-action.')
  }
  return storage
}

/** `remember` the library's handle; the open library's label follows. */
async function rememberLibraryHandle(
  id: string,
  handle: SessionDirectoryHandle,
  label?: string,
): Promise<StorageResult<void>> {
  const remembered = await session.rememberLibraryHandle(id, handle, label)
  if (remembered.ok && current().libraryId === id) {
    sessionStore.apply({
      libraryLabel:
        label ??
        (await session.getLibraryLabel(id)) ??
        handleDisplayLabel(handle) ??
        null,
    })
  }
  return remembered
}

function buildBookLockHost(): BookLockControllerHost {
  return {
    cancelAutosave: () => {
      autosave.cancel()
    },
    resetAutosave: () => {
      autosave.reset()
    },
    getSavePhase: () => autosave.getSavePhase(),
    bumpSaveEpoch: () => {
      saveEpoch += 1
    },
    clearLockedPlaceholderDocument: () => {
      withoutDirtyTracking(() => {
        resetOpenBookState({
          book: createEmptyLibraryBook('locked-placeholder'),
          sessionMeta: new Map(),
          importRunning: false,
          importExpectedCount: 0,
        })
      })
      dirty = false
    },
    setAccessPhase: (phase) => {
      sessionStore.apply({ accessPhase: phase })
    },
    setBookId: (id) => {
      sessionStore.apply({ bookId: id })
    },
    getBookId: () => current().bookId,
    persistIds: () => {
      sessionStore.persistIds()
    },
    setEditorStatus: (message) => {
      setEditorStatus(message)
    },
    emit: () => {
      emit()
    },
    getStorage: () => current().storage,
    setStorage: (next) => {
      sessionStore.setStorage(next)
    },
    getLibraryId: () => current().libraryId,
    setLibraryId: (id) => {
      sessionStore.setLibraryId(id)
    },
    setHomeError: (message) => {
      setHomeError(message)
    },
    setStatusError: (code, action) => {
      setStatus({ kind: 'error', code, action })
    },
    runSave: () => {
      runSave(false)
    },
    createStorageFromHandle: (handle) => createStorageFromHandle(handle),
    rememberLibraryHandle: (id, handle, label) =>
      rememberLibraryHandle(id, handle, label),
    peekLibraryHandle: (id) => session.peekLibraryHandle(id),
    handlesReferToSameDirectory: (left, right) =>
      handlesReferToSameDirectory(left, right),
    handleDisplayLabel: (handle) => handleDisplayLabel(handle),
    bindLibrary: (id, handle, nextStorage, mode) =>
      libraryActivation.bindLibrary(id, handle, nextStorage, mode),
    resolveLibraryIdForHandle: (handle) => resolveLibraryIdForHandle(handle),
    readPersistedIds: () => readPersistedIds(),
    activateLoadedBook: (book) => libraryActivation.activateLoadedBook(book),
    withActionBusy: (task) => withActionBusy(task),
    humanMessageForCode: (code, fallback) =>
      humanMessageForCode(code, fallback),
    acquireBookLock: (id) => session.acquireBookLock(id),
    pickDirectory: () => pickDirectory(),
    requestReadwritePermission: (handle) => requestReadwritePermission(handle),
  }
}

let bookLocks: BookLockController =
  createBookLockController(buildBookLockHost())

function buildLibraryActivationHost(): LibraryActivationHost {
  return {
    withActionBusy: (task) => withActionBusy(task),
    pickDirectory: () => pickDirectory(),
    createStorageFromHandle: (handle) => createStorageFromHandle(handle),
    resolveLibraryIdForHandle: (handle) => resolveLibraryIdForHandle(handle),
    flushPendingSaveBeforeRelease: () => flushPendingSaveBeforeRelease(),
    releaseHeldBookLock: () => bookLocks.releaseHeldBookLock(),
    takeBookLock: (id) => bookLocks.takeBookLock(id),
    setPendingRegrant: (nextLibraryId, nextBookId) => {
      bookLocks.setPendingRegrant(nextLibraryId, nextBookId)
    },
    clearBlockedAndPending: () => {
      bookLocks.clearBlockedAndPending()
    },
    resetAutosave: () => {
      autosave.reset()
    },
    cancelAutosave: () => {
      autosave.cancel()
    },
    persistIds: () => {
      sessionStore.persistIds()
    },
    clearPersistedIdKeys: () => {
      if (storageKey) {
        storageKey.removeItem(ACTIVE_BOOK_KEY)
        storageKey.removeItem(LIBRARY_ID_KEY)
      }
    },
    setActiveIds: (ids) => {
      void session.setActiveIds(ids)
    },
    getActiveIds: () => session.getActiveIds(),
    rememberLibraryHandle: (id, handle, label) =>
      rememberLibraryHandle(id, handle, label),
    recallLibraryHandle: (id) => session.recallLibraryHandle(id),
    peekLibraryHandle: (id) => session.peekLibraryHandle(id),
    getLibraryLabel: (id) => session.getLibraryLabel(id),
    libraryFolderMissing: (handle) => libraryFolderMissing(handle),
    setLibraryMissing: (next) => {
      sessionStore.apply({ libraryMissing: next })
    },
    handleDisplayLabel: (handle) => handleDisplayLabel(handle),
    humanMessageForCode: (code, fallback) =>
      humanMessageForCode(code, fallback),
    setHomeError: (message) => {
      setHomeError(message)
    },
    setStatus: (next) => {
      setStatus(next)
    },
    setEditorStatus: (message) => {
      setEditorStatus(message)
    },
    setPermissionRequiredAccess: () => {
      setPermissionRequiredAccess()
    },
    getAccessPhase: () => current().accessPhase,
    setAccessPhase: (phase) => {
      sessionStore.apply({ accessPhase: phase })
    },
    setSurface: (next) => {
      sessionStore.apply({ surface: next })
    },
    emit: () => {
      emit()
    },
    getStorage: () => current().storage,
    setStorage: (next) => {
      sessionStore.setStorage(next)
    },
    getLibraryId: () => current().libraryId,
    setLibraryId: (id) => {
      sessionStore.setLibraryId(id)
    },
    getBookId: () => current().bookId,
    setBookId: (id) => {
      sessionStore.apply({ bookId: id })
    },
    setDirty: (next) => {
      dirty = next
    },
    getBook: () => getBookStoreSnapshot().book,
    resetBookStore: (book) => {
      resetOpenBookState({
        book,
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    },
    withoutDirtyTracking: (fn) => {
      withoutDirtyTracking(fn)
    },
    withoutDirtyTrackingAsync: (fn) => withoutDirtyTrackingAsync(fn),
    clearAssetSources: () => {
      clearRegisteredAssetSources()
    },
    createEmptyLibraryBook: (id) => createEmptyLibraryBook(id),
    nowId: () => nowId(),
    upgradeSessionAssets: () =>
      upgradeSessionAssetsForLibrary(registerAssetSource),
    readPersistedIds: () => readPersistedIds(),
    setRestorePending: (next) => {
      sessionStore.apply({ restorePending: next })
    },
    setPreferredLibraryId: (id) => {
      sessionStore.apply({ preferredLibraryId: id })
    },
    defaultLibraryId: () => DEFAULT_LIBRARY_ID,
    onBookActivated: () => {
      recoverLeaveCopy()
      return restorePhotoFolderForActiveBook()
    },
  }
}

let libraryActivation: LibraryActivation = createLibraryActivation(
  buildLibraryActivationHost(),
)
bookLocks.setHost(buildBookLockHost())

/** Home error when browser site storage (IndexedDB) cannot be read; the welcome screen offers Retry. */
export const STORAGE_UNAVAILABLE_MESSAGE =
  'Browser storage is unavailable, so your saved library cannot be read. Check that site data is allowed, then retry.'

function humanMessageForCode(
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
    case 'not-found':
      return fallback
    default:
      return fallback
  }
}

/**
 * Chromium keeps `granted` on a deleted or unplugged folder and throws
 * `NotFoundError` on every read of it, so the first entry read tells.
 */
async function libraryFolderMissing(
  handle: SessionDirectoryHandle,
): Promise<boolean> {
  const root = handle as Partial<FileSystemDirectoryHandle>
  if (typeof root.values !== 'function') {
    return false
  }
  try {
    await root.values().next()
    return false
  } catch (error) {
    return error instanceof DOMException && error.name === 'NotFoundError'
  }
}

function setHomeError(message: string | null): void {
  sessionStore.apply({ homeError: message })
  emit()
}

function withActionBusy<T>(task: () => Promise<T>): Promise<T | undefined> {
  return sessionStore.busy(task)
}

async function flushPendingSaveBeforeRelease(): Promise<StorageResult<void>> {
  const phase = autosave.getSavePhase()
  if (phase === 'error') {
    setEditorStatus(
      'Could not save changes. Fix the save error before leaving the editor.',
    )
    emit()
    return { ok: false, code: 'not-found' }
  }
  const { storage } = current()
  if (
    storage === null ||
    current().bookId === null ||
    !bookLocks.hasHeldBookLock() ||
    (!dirty && phase !== 'pending' && phase !== 'saving')
  ) {
    return { ok: true, value: undefined }
  }
  const generationAtStart = editGeneration
  const epochAtStart = saveEpoch
  autosave.ensureSaving()
  emit()
  await persistBookSnapshot(storage, generationAtStart, epochAtStart, false)
  if (epochAtStart !== saveEpoch) {
    return { ok: false, code: 'not-found' }
  }
  if (dirty) {
    autosave.failSaving()
    setEditorStatus(
      'Could not save changes. Fix the save error before leaving the editor.',
    )
    emit()
    return { ok: false, code: 'not-found' }
  }
  autosave.reset()
  emit()
  return { ok: true, value: undefined }
}

function releaseHeldBookLock(): Promise<void> {
  return bookLocks.releaseHeldBookLock()
}

function takeBookLock(nextBookId: string): Promise<StorageResult<void>> {
  return bookLocks.takeBookLock(nextBookId)
}

function setPermissionRequiredAccess(): void {
  sessionStore.apply({ accessPhase: 'permission-required' })
  emit()
}

function canArmAutosave(): boolean {
  return current().storage !== null && current().bookId !== null && dirty
}

function runBackgroundSave(): void {
  runSave(false)
}

function armAutosaveDebounce(): void {
  if (autosave.arm(canArmAutosave(), () => dirty, runBackgroundSave)) {
    emit()
  }
}

function markDirtyFromUserEdit(): void {
  const { storage, bookId, accessPhase } = current()
  if (
    storage === null ||
    bookId === null ||
    accessPhase === 'locked-elsewhere'
  ) {
    return
  }
  dirty = true
  editGeneration += 1
  autosave.markPendingFromError()
  if (autosave.getSavePhase() !== 'saving') {
    armAutosaveDebounce()
  } else {
    emit()
  }
}

function withoutDirtyTracking(fn: () => void): void {
  ignoreBookStoreDirty = true
  try {
    fn()
  } finally {
    ignoreBookStoreDirty = false
    lastBookRef = getBookStoreSnapshot().book
  }
}

async function withoutDirtyTrackingAsync<T>(fn: () => Promise<T>): Promise<T> {
  ignoreBookStoreDirty = true
  try {
    return await fn()
  } finally {
    ignoreBookStoreDirty = false
    lastBookRef = getBookStoreSnapshot().book
  }
}

function onBookStoreChanged(): void {
  const book = getBookStoreSnapshot().book
  if (book === lastBookRef) {
    return
  }
  lastBookRef = book
  if (ignoreBookStoreDirty) {
    return
  }
  markDirtyFromUserEdit()
}

function onGestureChanged(): void {
  if (isEditorGestureActive()) {
    return
  }
  if (
    autosave.onGestureIdle(canArmAutosave(), () => dirty, runBackgroundSave)
  ) {
    emit()
  }
}

subscribeBookStore(onBookStoreChanged)
subscribeEditorGesture(onGestureChanged)

function emit(): void {
  sessionStore.emit()
}

function setStatus(next: ProjectSessionStatus): void {
  sessionStore.apply({ status: next })
  if (next.kind === 'error') {
    setEditorStatus(humanMessageForCode(next.code, `Could not ${next.action}.`))
  }
  emit()
}

function persistIds(): void {
  sessionStore.persistIds()
}

async function handlesReferToSameDirectory(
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

async function resolveLibraryIdForHandle(
  handle: SessionDirectoryHandle,
): Promise<string> {
  // The id remembered for this folder (the bound one first); a folder never
  // seen before gets the default id.
  const candidates = new Set([
    current().libraryId ?? DEFAULT_LIBRARY_ID,
    DEFAULT_LIBRARY_ID,
  ])
  for (const candidate of candidates) {
    const peeked = await session.peekLibraryHandle(candidate)
    if (
      peeked.ok &&
      (await handlesReferToSameDirectory(peeked.value, handle))
    ) {
      return candidate
    }
  }
  return DEFAULT_LIBRARY_ID
}

function handleDisplayLabel(
  handle: SessionDirectoryHandle,
): string | undefined {
  if ('name' in handle && typeof handle.name === 'string') {
    const name = handle.name.trim()
    return name.length > 0 ? name : undefined
  }
  return undefined
}

function enterEditorSurface(): void {
  sessionStore.apply({ surface: 'editor' })
  emit()
}

/** Unsupported browser: block on the unsupported screen; nothing to restore. */
export function enterUnsupportedSurface(): void {
  sessionStore.apply({ surface: 'unsupported', restorePending: false })
  emit()
}

function readPersistedIds(): {
  libraryId: string | null
  bookId: string | null
} {
  if (!storageKey) {
    return { libraryId: null, bookId: null }
  }
  return {
    libraryId: storageKey.getItem(LIBRARY_ID_KEY),
    bookId: storageKey.getItem(ACTIVE_BOOK_KEY),
  }
}

function scheduleBackground(task: () => Promise<void>): void {
  // TS 6+ types scheduler as always present; still probe at runtime for older engines.
  const candidate = Reflect.get(globalThis, 'scheduler') as
    { postTask?: Scheduler['postTask'] } | undefined
  if (typeof candidate?.postTask === 'function') {
    void candidate.postTask(
      () => {
        void task()
      },
      { priority: 'background' },
    )
    return
  }
  void Promise.resolve().then(task)
}

export interface CreateBookInLibraryOptions {
  trim?: { widthMm: number; heightMm: number }
}

function createEmptyLibraryBook(
  id: string,
  title?: string,
  trim?: { widthMm: number; heightMm: number },
): Book {
  const empty: Book = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id,
    ...(title !== undefined ? { title } : {}),
    cover: defaultCover(title ?? ''),
    endpapers: defaultEndpapers(),
    settings: {
      bleedMm: 3,
      safeMarginMm: 5,
      endpapers: { enabled: true, same: true },
      trim: {
        widthMm: trim?.widthMm ?? 300,
        heightMm: trim?.heightMm ?? 300,
      },
    },
    layoutGrid: {
      columns: 2,
      rows: 2,
      columnGutterMm: 5,
      rowGutterMm: 5,
      margins: { top: 15, bottom: 15, inside: 15, outside: 15 },
    },
    guides: [],
    frameStyles: {},
    assets: {},
    gallery: [],
    spreads: [],
    printProfile: defaultPrintProfileRef(),
  }
  return ensureDefaultParent(
    ['spread-1', 'spread-2', 'spread-3'].reduce<Book>(
      (book, spreadId) => addSpread(book, { id: spreadId }),
      empty,
    ),
  )
}

export function configureProjectSession(deps: ProjectSessionDeps): void {
  if (deps.session) {
    session = deps.session
  }
  if (deps.createStorage) {
    createStorageFromHandle = deps.createStorage
  }
  if (deps.pickDirectory) {
    pickDirectory = deps.pickDirectory
  }
  if (deps.requestReadwritePermission) {
    requestReadwritePermission = deps.requestReadwritePermission
  }
  bookLocks.setHost(buildBookLockHost())
  libraryActivation.setHost(buildLibraryActivationHost())
  if (deps.timers) {
    autosave.setTimers(deps.timers)
  }
  if (deps.storageKey) {
    storageKey = deps.storageKey
  }
  if (deps.leaveCopyStorage) {
    leaveCopyStore = deps.leaveCopyStorage
  }
  if (deps.nowId) {
    nowId = deps.nowId
  }
  if (deps.autosaveDebounceMs !== undefined) {
    autosave.setDebounceMs(deps.autosaveDebounceMs)
  }
}

/** Reset module singletons (unit tests). */
export function resetProjectSessionForTests(): void {
  autosave.reset()
  void bookLocks.releaseHeldBookLock()
  void bookLocks.releaseExternalBookLock()
  session = createMemorySessionState()
  createStorageFromHandle = defaultStorageFromHandle
  pickDirectory = () => Promise.resolve(null)
  requestReadwritePermission = browserRequestReadwritePermission
  storageKey = createMemoryStorageKey()
  nowId = () => crypto.randomUUID()
  autosave = createAutosaveController({
    timers: browserTimers,
    debounceMs: DEFAULT_AUTOSAVE_DEBOUNCE_MS,
    isGestureActive: isEditorGestureActive,
    awaitPendingHashes,
  })
  sessionStore.setStorage(null)
  dirty = false
  editGeneration = 0
  leaveSaveGeneration = -1
  leaveCopyStore = null
  leaveCopyGeneration = 0
  ignoreBookStoreDirty = false
  saveEpoch = 0
  sessionStore.apply({ ...INITIAL_SESSION_VALUE, restorePending: false })
  bookLocks = createBookLockController(buildBookLockHost())
  libraryActivation = createLibraryActivation(buildLibraryActivationHost())
  bookLocks.setHost(buildBookLockHost())
  clearRegisteredAssetSources()
  resetPendingHashesForTests()
  resetEditorGestureForTests()
  resetPhotoRootSessionForTests()
  lastBookRef = getBookStoreSnapshot().book
  sessionStore.refresh()
}

function createMemoryStorageKey(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key) {
      return map.get(key) ?? null
    },
    key(index) {
      return [...map.keys()][index] ?? null
    },
    removeItem(key) {
      map.delete(key)
    },
    setItem(key, value) {
      map.set(key, value)
    },
  }
}

export function subscribeProjectSession(listener: Listener): () => void {
  return sessionStore.subscribe(listener)
}

export function getProjectSessionSnapshot(): ProjectSessionSnapshot {
  return sessionStore.getSnapshot()
}

export function isLibraryBacked(): boolean {
  return current().storage !== null && current().bookId !== null
}

/** The bound library while a library book is open (else `null`). */
export function getOpenLibrary(): {
  storage: LibraryStorage
  libraryId: string
} | null {
  const { storage, bookId, libraryId } = current()
  return storage !== null && bookId !== null && libraryId !== null
    ? { storage, libraryId }
    : null
}

/**
 * The open library's folder handle (readwrite since the bind), for writes
 * outside `LibraryStorage` such as `exports/` (pdf-export D8); else `null`.
 */
export async function getOpenLibraryHandle(): Promise<SessionDirectoryHandle | null> {
  const open = getOpenLibrary()
  if (open === null) {
    return null
  }
  const peeked = await session.peekLibraryHandle(open.libraryId)
  return peeked.ok ? peeked.value : null
}

/** Register an in-session AssetSource root for a library-backed import. */
export function registerAssetSource(rootId: string, source: AssetSource): void {
  registerInRegistry(rootId, source)
}

export function getRegisteredAssetSource(
  rootId: string,
): AssetSource | undefined {
  return getRegisteredFromRegistry(rootId)
}

function bindLibrary(
  nextLibraryId: string,
  handle: SessionDirectoryHandle,
  nextStorage: LibraryStorage,
  mode: 'adopt' | 'open' | 'browse' = 'adopt',
): Promise<StorageResult<void>> {
  return libraryActivation.bindLibrary(nextLibraryId, handle, nextStorage, mode)
}

export async function createLibrary(): Promise<StorageResult<void>> {
  return libraryActivation.createLibrary()
}

export async function openLibrary(): Promise<StorageResult<void>> {
  return libraryActivation.openLibrary()
}

/** Leave the editor: release lock, clear in-tab book id, show library. */
export async function leaveEditorForLibrary(): Promise<void> {
  await withActionBusy(async () => {
    const flushed = await flushPendingSaveBeforeRelease()
    if (!flushed.ok) {
      return
    }
    // The book's folder re-scan must not keep writing into the library's
    // empty book or the next book opened.
    cancelFolderRescan()
    await releaseHeldBookLock()
    sessionStore.apply({ bookId: null })
    if (storageKey) {
      storageKey.removeItem(ACTIVE_BOOK_KEY)
    }
    const active = await session.getActiveIds()
    const keepLibraryId = current().libraryId ?? active.libraryId
    void session.setActiveIds({
      libraryId: keepLibraryId,
      bookId: null,
    })
    // Keep storage + libraryId bound so library screen can list/rename books.
    if (current().storage === null && keepLibraryId !== null) {
      const recalled = await session.recallLibraryHandle(keepLibraryId)
      if (recalled.ok) {
        sessionStore.setStorage(createStorageFromHandle(recalled.value))
        sessionStore.apply({ libraryId: keepLibraryId })
        sessionStore.apply({
          libraryLabel: await session.getLibraryLabel(keepLibraryId),
        })
      }
    } else if (keepLibraryId !== null) {
      sessionStore.apply({ libraryId: keepLibraryId })
      sessionStore.apply({
        libraryLabel: await session.getLibraryLabel(keepLibraryId),
      })
    }
    sessionStore.apply({ accessPhase: 'idle' })
    bookLocks.clearBlockedAndPending()
    withoutDirtyTracking(() => {
      resetOpenBookState({
        book: createEmptyLibraryBook(nowId()),
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    })
    clearRegisteredAssetSources()
    dirty = false
    autosave.reset()
    setStatus({ kind: 'idle' })
    sessionStore.apply({
      homeError: null,
      surface: current().libraryId !== null ? 'library' : 'welcome',
      recentsRevision: current().recentsRevision + 1,
    })
    emit()
  })
}

/** Test / e2e seam: attach an already-built storage without a directory picker. */
export async function attachLibraryForTests(options: {
  storage: LibraryStorage
  session?: SessionState
  libraryId?: string
  handle?: SessionDirectoryHandle
  mode?: 'adopt' | 'open' | 'browse'
}): Promise<StorageResult<void>> {
  if (options.session) {
    session = options.session
  }
  const id = options.libraryId ?? DEFAULT_LIBRARY_ID
  const handle = options.handle ?? { id: 'test-library-handle' }
  return bindLibrary(id, handle, options.storage, options.mode ?? 'adopt')
}

/** Test / e2e seam: memory library without a directory picker. */
export async function attachMemoryLibraryForTests(): Promise<
  StorageResult<void>
> {
  const next = createMemoryLibraryStorage()
  const memSession = createMemorySessionState()
  configureProjectSession({
    session: memSession,
    createStorage: () => next,
  })
  return attachLibraryForTests({
    storage: next,
    session: memSession,
    handle: { id: 'test-library-handle', name: 'Memory Library' },
  })
}

export async function adoptCurrentBookInLibrary(): Promise<
  StorageResult<Book>
> {
  return libraryActivation.adoptCurrentBookInLibrary()
}

export async function createBookInLibrary(
  title?: string,
  options?: CreateBookInLibraryOptions,
): Promise<StorageResult<Book>> {
  if (!current().storage || !current().libraryId) {
    const failure = { ok: false as const, code: 'not-found' as const }
    setStatus({ kind: 'error', code: 'not-found', action: 'create book' })
    return failure
  }
  const id = nowId()
  const normalized =
    title === undefined ? undefined : normalizeBookTitleInput(title)
  // Spec D6: the library's default profile (unknown → Generic) and its
  // bleed / safe margin, after the Settings writes still queued.
  await printProfilesSettled()
  const library = await liveStorage().getLibrary()
  const meta = library.ok ? library.value : {}
  const book = setPrintProfile(
    createEmptyLibraryBook(id, normalized, options?.trim),
    meta.defaultPrintProfileId ?? DEFAULT_PRINT_PROFILE_ID,
    meta.printProfiles,
  )
  const created = await liveStorage().createBook(book)
  if (!created.ok) {
    setStatus({ kind: 'error', code: created.code, action: 'create book' })
    return created
  }
  const locked = await takeBookLock(created.value.id)
  if (!locked.ok) {
    return { ok: false, code: locked.code }
  }
  sessionStore.apply({ bookId: created.value.id })
  persistIds()
  withoutDirtyTracking(() => {
    resetOpenBookState({
      book: created.value,
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  })
  dirty = false
  autosave.reset()
  setStatus({
    kind: 'open',
    libraryId: current().libraryId,
    bookId: current().bookId,
  } as ProjectSessionStatus)
  setEditorStatus('Book created')
  sessionStore.apply({ surface: 'editor' })
  emit()
  return created
}

function finishSaveAttempt(epochAtStart: number): void {
  if (epochAtStart === saveEpoch) {
    autosave.completeSavingIfSaving(dirty)
  }
  emit()
  if (
    epochAtStart === saveEpoch &&
    dirty &&
    autosave.getSavePhase() === 'pending'
  ) {
    armAutosaveDebounce()
  }
}

/** `manual`: the user asked to save (Save / Ctrl+S), so "Book saved" always shows. */
function runSave(manual: boolean): void {
  if (!current().storage) {
    setStatus({ kind: 'error', code: 'not-found', action: 'save' })
    return
  }
  if (current().accessPhase === 'locked-elsewhere') {
    setEditorStatus(LOCK_BANNER_MESSAGE)
    return
  }
  if (!autosave.beginSaving()) {
    return
  }
  if (current().bookId === null) {
    // Manual Save may still adopt; autosave never calls this path without bookId.
    const epochAtStart = saveEpoch
    emit()
    const activeStorage = liveStorage()
    scheduleBackground(async () => {
      try {
        if (epochAtStart !== saveEpoch) {
          return
        }
        const adopted = await withoutDirtyTrackingAsync(() =>
          adoptCurrentBookInLibrary(),
        )
        if (!adopted.ok) {
          if (epochAtStart === saveEpoch) {
            autosave.failSaving()
            dirty = true
          }
          return
        }
        await persistBookSnapshot(
          activeStorage,
          editGeneration,
          epochAtStart,
          manual,
        )
      } finally {
        finishSaveAttempt(epochAtStart)
      }
    })
    return
  }
  const generationAtStart = editGeneration
  const epochAtStart = saveEpoch
  emit()
  const activeStorage = liveStorage()
  scheduleBackground(async () => {
    try {
      await persistBookSnapshot(
        activeStorage,
        generationAtStart,
        epochAtStart,
        manual,
      )
    } finally {
      finishSaveAttempt(epochAtStart)
    }
  })
}

/**
 * A platform write error (disk full, file locked, revoked permission) thrown
 * by the adapter becomes a typed failure, so the save reports "Save failed"
 * instead of cycling "Saving…" / "Unsaved" or sticking at "Saving…".
 */
async function saveBookOrFailure(
  activeStorage: LibraryStorage,
  book: Book,
): Promise<StorageResult<Book>> {
  try {
    return await activeStorage.saveBook(book)
  } catch {
    return { ok: false, code: 'corrupted' }
  }
}

async function persistBookSnapshot(
  activeStorage: LibraryStorage,
  generationAtStart: number,
  epochAtStart: number,
  manual: boolean,
): Promise<void> {
  // During progressive folder import, hashes keep enqueueing; waiting for the
  // full pending set blocks mid-import durability. Persist gallery/assets now;
  // a later idle save awaits hashes for DerivedCache thumb hydrate.
  if (!getBookStoreSnapshot().importRunning) {
    await autosave.waitForPendingHashes()
  }
  if (
    epochAtStart !== saveEpoch ||
    !bookLocks.hasHeldBookLock() ||
    current().bookId === null ||
    current().accessPhase === 'locked-elsewhere'
  ) {
    return
  }
  const bookSnapshot = getBookStoreSnapshot().book
  if (bookSnapshot.id !== current().bookId) {
    return
  }
  const result = await saveBookOrFailure(activeStorage, bookSnapshot)
  if (epochAtStart !== saveEpoch) {
    return
  }
  if (!result.ok) {
    autosave.failSaving()
    dirty = true
    if (result.code === 'permission-required') {
      setPermissionRequiredAccess()
    }
    setStatus({ kind: 'error', code: result.code, action: 'save' })
    return
  }
  withoutDirtyTracking(() => {
    // Keep lastBookRef aligned if save path ever rewrites the book.
    lastBookRef = getBookStoreSnapshot().book
  })
  sessionStore.apply({ bookId: result.value.id })
  persistIds()
  setStatus({
    kind: 'open',
    libraryId: current().libraryId ?? DEFAULT_LIBRARY_ID,
    bookId: result.value.id,
  })
  // A background save leaves the pill of the user's last action (placed
  // badge cycle, clipboard, Fill book, guide) in place; the book-size
  // "· saved" still reports it.
  if (manual || !isStatusPillVisible(getEditorStatus())) {
    setEditorStatus('Book saved')
  }
  if (leaveCopyStore !== null && generationAtStart >= leaveCopyGeneration) {
    clearLeaveCopy(leaveCopyStore, result.value.id)
  }
  if (editGeneration === generationAtStart) {
    dirty = false
    autosave.settleAfterPersist(false)
  } else {
    dirty = true
    autosave.settleAfterPersist(true)
  }
}

/**
 * Awaitable save before a page reload. False when the book could not be
 * saved, or has no library to save into (a reload would lose a session book).
 */
export async function flushBeforeReload(): Promise<boolean> {
  if (current().storage === null) {
    return false
  }
  return (await flushPendingSaveBeforeRelease()).ok
}

export function saveBookNow(): void {
  if (!current().storage) {
    setStatus({ kind: 'error', code: 'not-found', action: 'save' })
    return
  }
  if (current().accessPhase === 'locked-elsewhere') {
    setEditorStatus(LOCK_BANNER_MESSAGE)
    return
  }
  runSave(true)
}

/** Edit generation whose leave-save is in flight (one per generation). */
let leaveSaveGeneration = -1

/**
 * The page is being hidden or closed with edits not on disk: keep a leave
 * copy (synchronous, it outlives the page) and start the save now (no
 * debounce, no background queue). True when the edits could still be lost,
 * so closing should ask first.
 */
export function saveBeforePageLeave(): boolean {
  const phase = autosave.getSavePhase()
  if (
    current().bookId === null ||
    current().accessPhase === 'locked-elsewhere' ||
    (!dirty && phase !== 'pending' && phase !== 'saving' && phase !== 'error')
  ) {
    return false
  }
  const kept =
    leaveCopyStore !== null &&
    writeLeaveCopy(leaveCopyStore, getBookStoreSnapshot().book)
  if (kept) {
    leaveCopyGeneration = editGeneration
  }
  if (phase !== 'error' && leaveSaveGeneration !== editGeneration) {
    leaveSaveGeneration = editGeneration
    void flushPendingSaveBeforeRelease()
  }
  return !kept || phase === 'error'
}

/**
 * A just-opened book left with unsaved edits last time: take its leave copy
 * and save it (the copy goes once that save lands).
 */
function recoverLeaveCopy(): void {
  const { bookId } = current()
  if (bookId === null || leaveCopyStore === null) {
    return
  }
  const copy = readLeaveCopy(leaveCopyStore, bookId)
  if (copy === null) {
    return
  }
  withoutDirtyTracking(() => {
    resetOpenBookState({
      book: copy,
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  })
  leaveCopyGeneration = editGeneration + 1
  markDirtyFromUserEdit()
}

/**
 * One-step re-grant: requestPermission on the stored handle first; folder
 * picker only when that fails, with isSameEntry before bind.
 */
export function regrantLibrary(): Promise<StorageResult<void>> {
  return bookLocks.regrantLibrary()
}

/** Test seam: complete re-grant without a real directory picker. */
export function regrantLibraryWithHandleForTests(
  handle: SessionDirectoryHandle = { id: 'regrant-test-handle' },
): Promise<StorageResult<void>> {
  return bookLocks.regrantWithHandle(handle)
}

async function opfsTestLibraryHandle(
  folderName = 'photobooks-e2e-library',
): Promise<FileSystemDirectoryHandle | null> {
  if (typeof navigator.storage.getDirectory !== 'function') {
    return null
  }
  const root = await navigator.storage.getDirectory()
  return root.getDirectoryHandle(folderName, { create: true })
}

/** E2E seam: attach an OPFS library folder without a directory picker. */
export async function attachOpfsTestLibrary(
  folderName?: string,
): Promise<StorageResult<void>> {
  if (!(import.meta.env.DEV || import.meta.env.VITE_TEST_FIXTURES === '1')) {
    return { ok: false, code: 'not-found' }
  }
  const dir = await opfsTestLibraryHandle(folderName)
  if (!dir) {
    return { ok: false, code: 'not-found' }
  }
  return attachLibraryForTests({
    storage: createFsaLibraryStorage({ root: dir }),
    handle: dir,
    mode: 'adopt',
  })
}

/** E2E seam: open an existing OPFS library (load books; do not adopt empty session). */
async function openOpfsTestLibrary(
  folderName?: string,
): Promise<StorageResult<void>> {
  const dir = await opfsTestLibraryHandle(folderName)
  if (!dir) {
    return { ok: false, code: 'not-found' }
  }
  return attachLibraryForTests({
    storage: createFsaLibraryStorage({ root: dir }),
    handle: dir,
    mode: 'open',
  })
}

/** Test seam: set the book-wide layout grid (book settings has no grid UI). */
export function setBookGridForTests(patch: GridPatch): void {
  dispatchBookOp({ type: 'setBookGrid', patch })
}

/** Test seam: one book op with no UI yet (e.g. text frames before the Text tool). */
function dispatchBookOpForTests(op: BookOp): void {
  dispatchBookOp(op)
}

/** Test seam: force access chrome phase without a real FSA denial. */
export function setSurfaceForTests(next: ProjectSessionSurface): void {
  sessionStore.apply({ surface: next })
  if (next !== 'editor') {
    sessionStore.apply({ restorePending: false })
  }
  emit()
}

/** Test seam: patch snapshot fields for screen RTL without full session setup. */
export function patchProjectSessionSnapshotForTests(
  patch: Partial<
    Pick<
      ProjectSessionSnapshot,
      'restorePending' | 'libraryLabel' | 'homeError' | 'actionBusy'
    >
  >,
): void {
  if (patch.restorePending !== undefined) {
    sessionStore.apply({ restorePending: patch.restorePending })
  }
  if (patch.libraryLabel !== undefined) {
    sessionStore.apply({ libraryLabel: patch.libraryLabel })
  }
  if (patch.homeError !== undefined) {
    sessionStore.apply({ homeError: patch.homeError })
  }
  if (patch.actionBusy !== undefined) {
    sessionStore.apply({ actionBusy: patch.actionBusy })
  }
  emit()
}

export function setAccessPhaseForTests(phase: AccessPhase): void {
  sessionStore.apply({ accessPhase: phase })
  if (phase === 'permission-required') {
    setStatus({
      kind: 'error',
      code: 'permission-required',
      action: 'restore library',
    })
    return
  }
  if (phase === 'locked-elsewhere') {
    setEditorStatus(LOCK_BANNER_MESSAGE)
    emit()
    return
  }
  emit()
}

/** Test seam: release this tab's book lock, then hold it externally. */
export function holdExternalBookLockForTests(
  nextBookId: string,
): Promise<StorageResult<void>> {
  return bookLocks.holdExternalBookLock(nextBookId)
}

/** Test seam: try to activate a stored book (exercises lock acquire). */
export async function tryActivateLibraryBookForTests(
  nextBookId: string,
): Promise<StorageResult<Book>> {
  const { storage, libraryId } = current()
  if (!storage || !libraryId) {
    return { ok: false, code: 'not-found' }
  }
  const loaded = await storage.loadBook(nextBookId)
  if (!loaded.ok) {
    return loaded
  }
  return libraryActivation.activateLoadedBook(loaded.value)
}

/** Test seam: memory library with many books (library scrollport smoke). */
async function seedHomeRecentsForTests(count: number): Promise<void> {
  const next = createMemorySessionState()
  const label = `Library overflow label for scrollport smoke testing path (${String(count)})`
  await next.rememberLibraryHandle(DEFAULT_LIBRARY_ID, {
    name: label,
  })
  const memStorage = createMemoryLibraryStorage()
  const n = Math.max(0, Math.floor(count))
  for (let i = 0; i < n; i += 1) {
    const created = await memStorage.createBook(
      createEmptyLibraryBook(nowId(), `Book ${String(i + 1)}`),
    )
    if (!created.ok) {
      throw new Error(created.code)
    }
  }
  session = next
  sessionStore.setStorage(memStorage)
  sessionStore.apply({
    libraryId: DEFAULT_LIBRARY_ID,
    libraryLabel: label,
    bookId: null,
    surface: 'library',
    accessPhase: 'idle',
  })
  bookLocks.setPendingRegrant(null, null)
  if (storageKey) {
    storageKey.removeItem(LIBRARY_ID_KEY)
    storageKey.removeItem(ACTIVE_BOOK_KEY)
  }
  sessionStore.apply({ recentsRevision: current().recentsRevision + 1 })
  emit()
}

/** Compile-time gated: dead-code eliminated from the deploy build. */
export function exposeProjectSessionTestApi(
  win: Window | undefined = typeof window !== 'undefined' ? window : undefined,
): void {
  // Literal `import.meta.env` check: Rollup folds it before tree-shaking
  // (an imported constant is only folded by the minifier, too late).
  if (!(import.meta.env.DEV || import.meta.env.VITE_TEST_FIXTURES === '1')) {
    return
  }
  if (win === undefined) {
    return
  }
  win.__photobooksThumbs = {
    clearThumbsAndDerivedCacheForTests,
    getBackgroundWarmStatsForTests,
    getThumbCacheStatsForTests,
    getThumbBulkHydrateStatsForTests,
  }
  exposeDerivativesTestApi(win)
  win.__photobooksProject = {
    attachLibraryForTests,
    attachMemoryLibraryForTests,
    attachOpfsTestLibrary,
    openOpfsTestLibrary,
    adoptCurrentBookInLibrary,
    saveBookNow,
    createBookInLibrary,
    renameBookInLibrary,
    duplicateBookInLibrary,
    deleteBookInLibrary,
    createLibrary,
    openLibrary,
    tryRestore,
    retryLibrary,
    selectRecentLibrary,
    openBookFromHome,
    startSessionEditor,
    leaveEditorForLibrary,
    chooseLibraryFolder,
    changeLibraryFolder,
    listLibraryBooks,
    openBookFromLibrary,
    seedHomeRecentsForTests,
    regrantLibrary,
    regrantLibraryWithHandleForTests,
    setAccessPhaseForTests,
    setBookGridForTests,
    dispatchBookOpForTests,
    holdExternalBookLockForTests,
    tryActivateLibraryBookForTests,
    configureProjectSession,
    getSnapshot: getProjectSessionSnapshot,
    restorePhotoFolderForActiveBook,
    regrantPhotoFolder,
    getPhotoRootSessionSnapshot,
    getBookStoreSnapshot,
    setFolderRescanProgressForTests: () => undefined,
    // Dynamic: bookFromFolder imports this module.
    makeBookFromFiles: async (name, files) =>
      (await import('./session/bookFromFolder')).makeBookFromFiles(name, files),
  }
  void import('./relink').then((relink) => {
    relink.exposeRelinkTestApi(win)
  })
  void import('./photoRootSession').then((photoRoot) => {
    if (win.__photobooksProject !== undefined) {
      win.__photobooksProject.setFolderRescanProgressForTests =
        photoRoot.setFolderRescanProgressForTests
    }
  })
  void import('../photo/processPhoto').then((photo) => {
    win.__photobooksDecode = { processPhotoRequest: photo.processPhotoRequest }
  })
}

declare global {
  interface Window {
    __photobooksProject?: {
      attachLibraryForTests: typeof attachLibraryForTests
      attachMemoryLibraryForTests: typeof attachMemoryLibraryForTests
      attachOpfsTestLibrary: typeof attachOpfsTestLibrary
      openOpfsTestLibrary: typeof openOpfsTestLibrary
      adoptCurrentBookInLibrary: typeof adoptCurrentBookInLibrary
      saveBookNow: typeof saveBookNow
      createBookInLibrary: typeof createBookInLibrary
      renameBookInLibrary: typeof renameBookInLibrary
      duplicateBookInLibrary: typeof duplicateBookInLibrary
      deleteBookInLibrary: typeof deleteBookInLibrary
      createLibrary: typeof createLibrary
      openLibrary: typeof openLibrary
      tryRestore: typeof tryRestore
      retryLibrary: typeof retryLibrary
      selectRecentLibrary: typeof selectRecentLibrary
      openBookFromHome: typeof openBookFromHome
      startSessionEditor: typeof startSessionEditor
      leaveEditorForLibrary: typeof leaveEditorForLibrary
      chooseLibraryFolder: typeof chooseLibraryFolder
      changeLibraryFolder: typeof changeLibraryFolder
      listLibraryBooks: typeof listLibraryBooks
      openBookFromLibrary: typeof openBookFromLibrary
      seedHomeRecentsForTests: typeof seedHomeRecentsForTests
      regrantLibrary: typeof regrantLibrary
      regrantLibraryWithHandleForTests: typeof regrantLibraryWithHandleForTests
      setAccessPhaseForTests: typeof setAccessPhaseForTests
      setBookGridForTests: typeof setBookGridForTests
      dispatchBookOpForTests: typeof dispatchBookOpForTests
      holdExternalBookLockForTests: typeof holdExternalBookLockForTests
      tryActivateLibraryBookForTests: typeof tryActivateLibraryBookForTests
      configureProjectSession: typeof configureProjectSession
      getSnapshot: typeof getProjectSessionSnapshot
      restorePhotoFolderForActiveBook: typeof restorePhotoFolderForActiveBook
      regrantPhotoFolder: typeof regrantPhotoFolder
      getPhotoRootSessionSnapshot: typeof getPhotoRootSessionSnapshot
      getBookStoreSnapshot: typeof getBookStoreSnapshot
      makeBookFromFiles: typeof import('./session/bookFromFolder').makeBookFromFiles
      setFolderRescanProgressForTests: (
        state: {
          total: number
          completed: number
          running: boolean
          phase: 'priority' | 'lazy'
        } | null,
      ) => void
    }
    __photobooksThumbs?: {
      clearThumbsAndDerivedCacheForTests: () => Promise<void>
      getBackgroundWarmStatsForTests: () => {
        encoded: number
        inFlight: number
      }
      getThumbCacheStatsForTests: () => {
        entries: number
        bytes: number
        pending: number
      }
      getThumbBulkHydrateStatsForTests: () => ThumbBulkHydrateStats
    }
    /** Worker decode entry on the main thread (e2e/perf thumb-decode bench). */
    __photobooksDecode?: {
      processPhotoRequest: (
        request: PhotoWorkerRequest,
      ) => Promise<PhotoWorkerResponse>
    }
    __photobooksRelink?: {
      detectMissingAssets: (options?: { openDialog?: boolean }) => {
        missing: number
      }
      rescanRelinkFiles: (
        files: readonly File[],
        options?: { sourceRootId?: string },
      ) => Promise<unknown>
      resolvePendingRelink: () => Promise<number>
      resetRelinkStore: () => void
      setRelinkDialogOpen: (open: boolean) => void
      setRelinkProgress: (
        next: {
          total: number
          completed: number
          running: boolean
        } | null,
      ) => void
      replaceRelinkStatuses: (
        next:
          | ReadonlyMap<string, 'missing' | 'modified' | 'ok'>
          | Iterable<[string, 'missing' | 'modified' | 'ok']>,
      ) => void
      problemAssetIds: () => string[]
      clearLiveAssetSources: () => void
    }
  }
}

export async function listLibraryBooks(): Promise<
  StorageResult<readonly BookSummary[]>
> {
  const { storage } = current()
  if (storage !== null) {
    let listed: StorageResult<readonly BookSummary[]>
    try {
      listed = await storage.listBooks()
    } catch {
      listed = { ok: false, code: 'not-found' }
    }
    // The FSA listing reads a vanished root as an empty library.
    if (listed.ok ? listed.value.length === 0 : listed.code === 'not-found') {
      await libraryActivation.checkLibraryFolder()
    }
    return listed
  }
  return libraryActivation.selectRecentLibrary(
    current().libraryId ?? current().preferredLibraryId ?? DEFAULT_LIBRARY_ID,
  )
}

/** Load a library book document (used for cross-book photo-root priority). */
export async function loadLibraryBook(
  targetBookId: string,
): Promise<StorageResult<Book>> {
  const { storage } = current()
  if (storage === null || targetBookId === '') {
    return { ok: false, code: 'not-found' }
  }
  let loaded: StorageResult<Book>
  try {
    loaded = await storage.loadBook(targetBookId)
  } catch {
    loaded = { ok: false, code: 'not-found' }
  }
  if (!loaded.ok && loaded.code === 'not-found') {
    await libraryActivation.checkLibraryFolder()
  }
  return loaded
}

export async function chooseLibraryFolder(): Promise<StorageResult<void>> {
  return libraryActivation.createLibrary()
}

export async function changeLibraryFolder(): Promise<StorageResult<void>> {
  return libraryActivation.openLibrary()
}

/** `Switch back` after a change of folder: rebind the library it left. */
export async function switchBackLibrary(): Promise<StorageResult<void>> {
  return libraryActivation.switchBackLibrary()
}

export async function selectRecentLibrary(
  recentLibraryId: string,
): Promise<StorageResult<readonly BookSummary[]>> {
  return libraryActivation.selectRecentLibrary(recentLibraryId)
}

export async function openBookFromLibrary(
  nextBookId: string,
): Promise<StorageResult<Book>> {
  return libraryActivation.openBookFromHome(
    current().libraryId ?? DEFAULT_LIBRARY_ID,
    nextBookId,
  )
}

/** `<title> (copy)`, then `(copy 2)`, `(copy 3)`…: the first one no book has. */
function freeCopyTitle(title: string, taken: ReadonlySet<string>): string {
  let candidate = `${title} (copy)`
  for (let n = 2; taken.has(candidate); n += 1) {
    candidate = `${title} (copy ${String(n)})`
  }
  return candidate
}

/** Duplicate a library book in place (new id); stay on the library surface. */
export async function duplicateBookInLibrary(
  targetBookId: string,
): Promise<StorageResult<Book>> {
  if (current().storage === null) {
    const failure = { ok: false as const, code: 'not-found' as const }
    setStatus({ kind: 'error', code: 'not-found', action: 'duplicate book' })
    setHomeError('Could not duplicate book.')
    return failure
  }
  const loaded = await liveStorage().loadBook(targetBookId)
  if (!loaded.ok) {
    setStatus({ kind: 'error', code: loaded.code, action: 'duplicate book' })
    setHomeError(humanMessageForCode(loaded.code, 'Could not duplicate book.'))
    return { ok: false, code: loaded.code }
  }
  const listed = await listLibraryBooks()
  const copyTitle = freeCopyTitle(
    displayBookTitle(loaded.value.title),
    new Set(listed.ok ? listed.value.map((book) => book.title.trim()) : []),
  )
  const duplicated: Book = {
    ...structuredClone(loaded.value),
    id: nowId(),
    title: copyTitle,
  }
  const created = await liveStorage().createBook(duplicated)
  if (!created.ok) {
    setStatus({ kind: 'error', code: created.code, action: 'duplicate book' })
    setHomeError(humanMessageForCode(created.code, 'Could not duplicate book.'))
    return created
  }
  setEditorStatus('Book duplicated')
  sessionStore.apply({ recentsRevision: current().recentsRevision + 1 })
  emit()
  return created
}

/** Remove a book directory from the bound library. */
export async function deleteBookInLibrary(
  targetBookId: string,
): Promise<StorageResult<void>> {
  const { storage } = current()
  if (storage === null) {
    const failure = { ok: false as const, code: 'not-found' as const }
    setStatus({ kind: 'error', code: 'not-found', action: 'remove book' })
    setHomeError('Could not remove book.')
    return failure
  }
  const deleted = await storage.deleteBook(targetBookId)
  if (!deleted.ok) {
    setStatus({ kind: 'error', code: deleted.code, action: 'remove book' })
    setHomeError(humanMessageForCode(deleted.code, 'Could not remove book.'))
    return deleted
  }
  if (current().bookId === targetBookId) {
    sessionStore.apply({ bookId: null })
    persistIds()
  }
  setEditorStatus('Book removed')
  sessionStore.apply({ recentsRevision: current().recentsRevision + 1 })
  emit()
  return deleted
}

export async function renameBookInLibrary(
  targetBookId: string,
  title: string,
  recentLibraryId?: string,
): Promise<StorageResult<void>> {
  const normalized = normalizeBookTitleInput(title)
  const { storage, bookId } = current()
  if (storage !== null && bookId === targetBookId) {
    // Local string update; autosave persists (same dirty path as other edits).
    dispatchBookOp({ type: 'setTitle', title: normalized })
    return { ok: true, value: undefined }
  }

  let targetStorage = storage
  if (targetStorage === null) {
    if (recentLibraryId === undefined) {
      const failure = { ok: false as const, code: 'not-found' as const }
      setStatus({ kind: 'error', code: 'not-found', action: 'rename book' })
      setHomeError('Could not rename book.')
      return failure
    }
    let recalled: StorageResult<SessionDirectoryHandle>
    try {
      recalled = await session.recallLibraryHandle(recentLibraryId)
    } catch {
      recalled = { ok: false, code: 'not-found' }
    }
    if (!recalled.ok) {
      setStatus({
        kind: 'error',
        code: recalled.code,
        action: 'rename book',
      })
      setHomeError(humanMessageForCode(recalled.code, 'Could not rename book.'))
      return { ok: false, code: recalled.code }
    }
    targetStorage = createStorageFromHandle(recalled.value)
  }

  // Same book lock as open: load+save without it races another tab's autosave.
  const lockResult = await session.acquireBookLock(targetBookId)
  if (!lockResult.ok) {
    setStatus({
      kind: 'error',
      code: lockResult.code,
      action: 'rename book',
    })
    setHomeError(humanMessageForCode(lockResult.code, 'Could not rename book.'))
    return { ok: false, code: lockResult.code }
  }
  try {
    const loaded = await targetStorage.loadBook(targetBookId)
    if (!loaded.ok) {
      setStatus({ kind: 'error', code: loaded.code, action: 'rename book' })
      setHomeError(humanMessageForCode(loaded.code, 'Could not rename book.'))
      return { ok: false, code: loaded.code }
    }
    if ((loaded.value.title ?? '') === normalized) {
      return { ok: true, value: undefined }
    }
    const next = { ...loaded.value, title: normalized }
    const saved = await targetStorage.saveBook(next)
    if (!saved.ok) {
      setStatus({ kind: 'error', code: saved.code, action: 'rename book' })
      setHomeError(humanMessageForCode(saved.code, 'Could not rename book.'))
      return { ok: false, code: saved.code }
    }
    setEditorStatus('Book renamed')
    return { ok: true, value: undefined }
  } finally {
    await lockResult.value.release()
  }
}

export async function openBookFromHome(
  recentLibraryId: string,
  nextBookId: string,
): Promise<StorageResult<Book>> {
  return libraryActivation.openBookFromHome(recentLibraryId, nextBookId)
}

/** Enter the editor without a library (session-only editing). */
export function startSessionEditor(): void {
  enterEditorSurface()
  void restorePhotoFolderForActiveBook()
}

/** A book that belongs to no library: its photos come from `source` under `rootId`. */
export interface SessionOnlyBook {
  title: string
  trim: { widthMm: number; heightMm: number }
  /** Asset records in tray order (each names `rootId`; no size/mtime/hash). */
  assets: readonly (readonly [assetId: string, asset: Asset])[]
  rootId: string
  source: AssetSource
}

export type OpenSessionOnlyBookResult =
  { ok: true } | { ok: false; code: 'book-open' }

/**
 * Open a book that belongs to no library (the kit's sample trip) on the
 * editor surface. Nothing of it is ever written: `bookId` stays null, so no
 * lock, no active ids, no autosave and no leave copy; a reload shows Start.
 * The library (if any) stays bound so leaving returns to it. Refused while a
 * library book is open (its lock and pending save belong to that book).
 */
export function openSessionOnlyBook(
  next: SessionOnlyBook,
): OpenSessionOnlyBookResult {
  if (current().bookId !== null) {
    return { ok: false, code: 'book-open' }
  }
  const empty = createEmptyLibraryBook(nowId(), next.title, next.trim)
  const book: Book = {
    ...empty,
    assets: Object.fromEntries(next.assets),
    gallery: next.assets.map(([assetId]) => assetId),
  }
  withoutDirtyTracking(() => {
    resetOpenBookState({
      book,
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  })
  clearRegisteredAssetSources()
  registerInRegistry(next.rootId, next.source)
  sessionStore.apply({ surface: 'editor' })
  emit()
  return { ok: true }
}

/** One-click photo-folder re-grant (`requestPermission` read). */
export async function regrantPhotoFolder(): Promise<
  'granted' | 'denied' | 'unavailable' | 'missing'
> {
  return regrantPhotoFolderSession((handle) =>
    browserRequestReadPermission(handle),
  )
}

export async function tryRestore(): Promise<StorageResult<Book | null>> {
  return libraryActivation.tryRestore()
}

/** A04 "Folder not found" → Try again: restore once more; found clears `libraryMissing`. */
export async function retryLibrary(): Promise<StorageResult<Book | null>> {
  return libraryActivation.tryRestore()
}
