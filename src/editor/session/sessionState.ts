import type {
  BookLock,
  LibraryStorage,
  StorageFailureCode,
} from '../../project'
import type { SavePhase } from './autosaveController'

/**
 * The open session's state as one value (craft-session-state, design.md).
 * Pure: transitions return a new state, or the same object when the
 * transition does not apply to the current phase.
 */

export type AccessPhase = 'idle' | 'permission-required' | 'locked-elsewhere'

export type ProjectSessionSurface =
  'unsupported' | 'welcome' | 'library' | 'editor'

export type ProjectSessionStatus =
  | { kind: 'idle' }
  | { kind: 'open'; libraryId: string; bookId: string | null }
  | { kind: 'error'; code: StorageFailureCode; action: string }

export interface BoundLibrary {
  id: string
  storage: LibraryStorage
  label: string | null
  missing: boolean
}

/** The open library book; the held lock lives here (was `heldBookLock`). */
export interface OpenBook {
  id: string
  lock: BookLock
}

export interface RememberedLibrary {
  id: string
  label: string | null
  missing: boolean
}

/** Surface shown while no library is bound. */
export type HomeView = 'welcome' | 'library'
/** Surface shown while a library is bound and no book is open. */
export type LibraryView = 'welcome' | 'library' | 'editor'
/** Surface shown while a library book is open or blocked. */
export type BookView = 'library' | 'editor'

export type EditorSessionState =
  /** Before the initial `tryRestore` settles. */
  | { phase: 'restoring' }
  | { phase: 'unsupported' }
  | {
      phase: 'no-library'
      remembered: RememberedLibrary | null
      view: HomeView
    }
  /** Pending regrant; `libraryId` is null when no library id was recalled. */
  | {
      phase: 'access-required'
      libraryId: string | null
      bookId: string | null
      library: BoundLibrary | null
    }
  | { phase: 'library'; library: BoundLibrary; view: LibraryView }
  | {
      phase: 'book-blocked'
      library: BoundLibrary
      blockedBookId: string
      view: BookView
    }
  | {
      phase: 'book-open'
      library: BoundLibrary
      book: OpenBook
      view: BookView
    }
  /** `startSessionEditor` / `openSessionOnlyBook`: editor, no library book. */
  | { phase: 'session-only'; library: BoundLibrary | null }
  /** Flush + release of the open book in flight. */
  | { phase: 'switching'; library: BoundLibrary | null; from: OpenBook | null }

/** Session fields that do not depend on the phase. */
export interface SessionUi {
  status: ProjectSessionStatus
  homeError: string | null
  actionBusy: boolean
  preferredLibraryId: string | null
  recentsRevision: number
}

/** `ProjectSessionSnapshot` without `dirty` (owned by the save side). */
export interface SessionPhaseSnapshot {
  libraryOpen: boolean
  bookId: string | null
  libraryId: string | null
  status: ProjectSessionStatus
  savePhase: SavePhase
  saving: boolean
  accessPhase: AccessPhase
  blockedBookId: string | null
  surface: ProjectSessionSurface
  restorePending: boolean
  actionBusy: boolean
  recentsRevision: number
  homeError: string | null
  preferredLibraryId: string | null
  libraryLabel: string | null
  libraryMissing: boolean
}

export type SettledState = Extract<
  EditorSessionState,
  {
    phase:
      | 'no-library'
      | 'access-required'
      | 'library'
      | 'book-blocked'
      | 'book-open'
  }
>

export const INITIAL_SESSION_UI: SessionUi = {
  status: { kind: 'idle' },
  homeError: null,
  actionBusy: false,
  preferredLibraryId: null,
  recentsRevision: 0,
}

/**
 * The book-lock fields of the store's flat value (craft-session-state step 4).
 * On the union they are `OpenBook.lock` (`bookLock`), `book-blocked`
 * (`blockedBookId`) and `access-required` (`regrant*`).
 */
export interface SessionLockFields {
  bookLock: BookLock | null
  blockedBookId: string | null
  regrantLibraryId: string | null
  regrantBookId: string | null
}

export const INITIAL_SESSION_LOCK: SessionLockFields = {
  bookLock: null,
  blockedBookId: null,
  regrantLibraryId: null,
  regrantBookId: null,
}

/** A lock transition's writes, in the order today's setters made them. */
export type SessionLockPatch = Partial<SessionLockFields> & {
  accessPhase?: AccessPhase
  bookId?: string | null
}

/** The book's lock is held → book-open; nothing blocked. */
export function bookLockTaken(lock: BookLock): SessionLockPatch {
  return { bookLock: lock, accessPhase: 'idle', blockedBookId: null }
}

/** The held lock is let go (switch, leave, external hold). */
export function bookLockReleased(): SessionLockPatch {
  return { bookLock: null }
}

/** Another tab holds `bookId` → book-blocked; no open book. */
export function bookLockBlocked(bookId: string): SessionLockPatch {
  return {
    accessPhase: 'locked-elsewhere',
    blockedBookId: bookId,
    bookId: null,
  }
}

/** access-required: the ids a regrant reopens. */
export function regrantPending(
  libraryId: string | null,
  bookId: string | null,
): SessionLockPatch {
  return { regrantLibraryId: libraryId, regrantBookId: bookId }
}

/** The regrant settled: nothing left to reopen. */
export function regrantSettled(): SessionLockPatch {
  return { regrantLibraryId: null, regrantBookId: null }
}

/** Out of book-blocked and access-required. */
export function blockedAndPendingCleared(): SessionLockPatch {
  return { blockedBookId: null, ...regrantSettled() }
}

/** Access idle; out of book-blocked and access-required. */
export function accessCleared(): SessionLockPatch {
  return { accessPhase: 'idle', ...blockedAndPendingCleared() }
}

/** → access-required: the ids a regrant reopens; access needs a grant. */
export function permissionRequired(
  libraryId: string | null,
  bookId: string | null,
): SessionLockPatch {
  return {
    ...regrantPending(libraryId, bookId),
    accessPhase: 'permission-required',
  }
}

/**
 * A `projectSession.ts` path's writes to the store's flat fields
 * (craft-session-state step 6), in the order today's setters made them.
 */
export type SessionPathPatch = SessionLockPatch &
  Partial<SessionUi> & {
    libraryId?: string | null
    libraryLabel?: string | null
    surface?: ProjectSessionSurface
    restorePending?: boolean
  }

/** Any → unsupported; nothing left to restore. */
export function unsupportedEntered(): SessionPathPatch {
  return { surface: 'unsupported', restorePending: false }
}

/** → the editor surface (session-only editor, new book, sample book). */
export function editorEntered(): SessionPathPatch {
  return { surface: 'editor' }
}

/** The open book is left or deleted: no book id. */
export function bookClosed(): SessionPathPatch {
  return { bookId: null }
}

/** A new library book is created and locked: it is the open book. */
export function bookCreated(bookId: string): SessionPathPatch {
  return { bookId }
}

/** Leaving the book keeps (or rebinds) the library under `libraryId`. */
export function libraryKept(libraryId: string): SessionPathPatch {
  return { libraryId }
}

/** The kept library's label, read after the rebind. */
export function libraryLabelRead(label: string | null): SessionPathPatch {
  return { libraryLabel: label }
}

/**
 * The leave settles: no home error, the library screen when a library id is
 * kept (else welcome), recents re-read.
 */
export function bookLeftToLibrary(
  libraryId: string | null,
  recentsRevision: number,
): SessionPathPatch {
  return {
    homeError: null,
    surface: libraryId !== null ? 'library' : 'welcome',
    recentsRevision: recentsRevision + 1,
  }
}

/** The library's book list changed: recents re-read. */
export function recentsBumped(recentsRevision: number): SessionPathPatch {
  return { recentsRevision: recentsRevision + 1 }
}

/** Test seam: force the surface; off the editor nothing is restoring. */
export function surfaceForced(
  surface: ProjectSessionSurface,
): SessionPathPatch {
  if (surface === 'editor') return { surface }
  return { surface, restorePending: false }
}

/** Test seam: force the access phase. */
export function accessForced(accessPhase: AccessPhase): SessionPathPatch {
  return { accessPhase }
}

/** Test seam: the given snapshot fields only, in this order. */
export function snapshotPatched(patch: {
  restorePending?: boolean
  libraryLabel?: string | null
  homeError?: string | null
  actionBusy?: boolean
}): SessionPathPatch {
  const next: SessionPathPatch = {}
  if (patch.restorePending !== undefined) {
    next.restorePending = patch.restorePending
  }
  if (patch.libraryLabel !== undefined) next.libraryLabel = patch.libraryLabel
  if (patch.homeError !== undefined) next.homeError = patch.homeError
  if (patch.actionBusy !== undefined) next.actionBusy = patch.actionBusy
  return next
}

/** Test seam: a seeded library on its library screen, no book, access idle. */
export function librarySeeded(
  libraryId: string,
  libraryLabel: string,
): SessionPathPatch {
  return {
    libraryId,
    libraryLabel,
    bookId: null,
    surface: 'library',
    accessPhase: 'idle',
  }
}

/** The bound library of any phase, or `null`. */
export function boundLibraryOf(state: EditorSessionState): BoundLibrary | null {
  switch (state.phase) {
    case 'access-required':
    case 'library':
    case 'book-blocked':
    case 'book-open':
    case 'session-only':
    case 'switching':
      return state.library
    case 'restoring':
    case 'unsupported':
    case 'no-library':
      return null
  }
}

function withLibrary(
  state: EditorSessionState,
  update: (library: BoundLibrary) => BoundLibrary,
): EditorSessionState {
  const library = boundLibraryOf(state)
  if (library === null) return state
  return { ...state, library: update(library) } as EditorSessionState
}

/** Any → restoring (prod) or no-library (tests). */
export function reset(to: 'restoring' | 'no-library'): EditorSessionState {
  if (to === 'restoring') return { phase: 'restoring' }
  return { phase: 'no-library', remembered: null, view: 'welcome' }
}

/** restoring / no-library (retry) → the settled state. */
export function restoreSettled(
  state: EditorSessionState,
  next: SettledState,
): EditorSessionState {
  if (state.phase !== 'restoring' && state.phase !== 'no-library') return state
  return next
}

/** Any → unsupported. */
export function unsupported(): EditorSessionState {
  return { phase: 'unsupported' }
}

/** no-library / library / access-required / session-only → library. */
export function libraryBound(
  state: EditorSessionState,
  library: BoundLibrary,
  view: LibraryView,
): EditorSessionState {
  switch (state.phase) {
    case 'no-library':
    case 'library':
    case 'access-required':
    case 'session-only':
      return { phase: 'library', library, view }
    default:
      return state
  }
}

/** Bind rollback: any but unsupported → no-library. */
export function libraryBindFailed(
  state: EditorSessionState,
  view: HomeView,
): EditorSessionState {
  if (state.phase === 'unsupported') return state
  return { phase: 'no-library', remembered: null, view }
}

/** A bound library (or the one in flight) is let go → no-library (welcome). */
export function libraryReleased(state: EditorSessionState): EditorSessionState {
  if (boundLibraryOf(state) === null) return state
  return { phase: 'no-library', remembered: null, view: 'welcome' }
}

/** no-library / library / session-only / restoring → access-required. */
export function accessRequired(
  state: EditorSessionState,
  libraryId: string | null,
  bookId: string | null,
): EditorSessionState {
  switch (state.phase) {
    case 'restoring':
    case 'no-library':
    case 'library':
    case 'session-only':
    case 'access-required':
      return {
        phase: 'access-required',
        libraryId,
        bookId,
        library: boundLibraryOf(state),
      }
    default:
      return state
  }
}

/** access-required → library. */
export function regranted(
  state: EditorSessionState,
  library: BoundLibrary,
  view: LibraryView,
): EditorSessionState {
  if (state.phase !== 'access-required') return state
  return { phase: 'library', library, view }
}

/** library / switching / book-blocked / book-open / session-only → book-open. */
export function bookOpened(
  state: EditorSessionState,
  book: OpenBook,
  view: BookView,
): EditorSessionState {
  if (state.phase === 'access-required') return state
  const library = boundLibraryOf(state)
  if (library === null) return state
  return { phase: 'book-open', library, book, view }
}

/** library / switching / book-open / book-blocked → book-blocked. */
export function bookBlocked(
  state: EditorSessionState,
  blockedBookId: string,
  view: BookView,
): EditorSessionState {
  switch (state.phase) {
    case 'library':
    case 'switching':
    case 'book-open':
    case 'book-blocked': {
      const library = boundLibraryOf(state)
      if (library === null) return state
      return { phase: 'book-blocked', library, blockedBookId, view }
    }
    default:
      return state
  }
}

/** book-open → switching (flush + release in flight). */
export function leavingBook(state: EditorSessionState): EditorSessionState {
  if (state.phase !== 'book-open') return state
  return { phase: 'switching', library: state.library, from: state.book }
}

/** switching → library. */
export function bookLeft(state: EditorSessionState): EditorSessionState {
  if (state.phase !== 'switching' || state.library === null) return state
  return { phase: 'library', library: state.library, view: 'library' }
}

/** book-open(id) → library on the same surface; else unchanged. */
export function bookDeleted(
  state: EditorSessionState,
  bookId: string,
): EditorSessionState {
  if (state.phase !== 'book-open' || state.book.id !== bookId) return state
  return { phase: 'library', library: state.library, view: state.view }
}

function setMissing(
  state: EditorSessionState,
  missing: boolean,
): EditorSessionState {
  if (state.phase === 'no-library') {
    if (state.remembered === null) return state
    return { ...state, remembered: { ...state.remembered, missing } }
  }
  return withLibrary(state, (library) => ({ ...library, missing }))
}

/** The bound (or remembered) library's folder is gone. */
export function libraryMissing(state: EditorSessionState): EditorSessionState {
  return setMissing(state, true)
}

/** The bound (or remembered) library's folder is back. */
export function libraryFound(state: EditorSessionState): EditorSessionState {
  return setMissing(state, false)
}

/** Any with library `libraryId` (bound or remembered) → same, new label. */
export function labelResolved(
  state: EditorSessionState,
  libraryId: string,
  label: string | null,
): EditorSessionState {
  if (state.phase === 'no-library') {
    if (state.remembered?.id !== libraryId) return state
    return { ...state, remembered: { ...state.remembered, label } }
  }
  if (boundLibraryOf(state)?.id !== libraryId) return state
  return withLibrary(state, (library) => ({ ...library, label }))
}

/** restoring / no-library / library / session-only → session-only. */
export function sessionOnlyOpened(
  state: EditorSessionState,
): EditorSessionState {
  switch (state.phase) {
    case 'restoring':
    case 'no-library':
    case 'library':
    case 'session-only':
      return { phase: 'session-only', library: boundLibraryOf(state) }
    default:
      return state
  }
}

interface PhaseFields {
  libraryId: string | null
  bookId: string | null
  accessPhase: AccessPhase
  blockedBookId: string | null
  surface: ProjectSessionSurface
  libraryLabel: string | null
  libraryMissing: boolean
}

const NO_LIBRARY_FIELDS: PhaseFields = {
  libraryId: null,
  bookId: null,
  accessPhase: 'idle',
  blockedBookId: null,
  surface: 'welcome',
  libraryLabel: null,
  libraryMissing: false,
}

function libraryFields(library: BoundLibrary | null): PhaseFields {
  return {
    ...NO_LIBRARY_FIELDS,
    libraryId: library?.id ?? null,
    libraryLabel: library?.label ?? null,
    libraryMissing: library?.missing ?? false,
  }
}

function phaseFields(state: EditorSessionState): PhaseFields {
  switch (state.phase) {
    case 'restoring':
      return NO_LIBRARY_FIELDS
    case 'unsupported':
      return { ...NO_LIBRARY_FIELDS, surface: 'unsupported' }
    case 'no-library':
      return {
        ...NO_LIBRARY_FIELDS,
        libraryId: state.remembered?.id ?? null,
        libraryLabel: state.remembered?.label ?? null,
        libraryMissing: state.remembered?.missing ?? false,
        surface: state.view,
      }
    case 'access-required':
      return {
        ...libraryFields(state.library),
        libraryId: state.libraryId ?? state.library?.id ?? null,
        accessPhase: 'permission-required',
      }
    case 'library':
      return { ...libraryFields(state.library), surface: state.view }
    case 'book-blocked':
      return {
        ...libraryFields(state.library),
        accessPhase: 'locked-elsewhere',
        blockedBookId: state.blockedBookId,
        surface: state.view,
      }
    case 'book-open':
      return {
        ...libraryFields(state.library),
        bookId: state.book.id,
        surface: state.view,
      }
    case 'session-only':
      return { ...libraryFields(state.library), surface: 'editor' }
    case 'switching':
      return {
        ...libraryFields(state.library),
        bookId: state.from?.id ?? null,
        surface: state.from ? 'editor' : 'library',
      }
  }
}

/** The snapshot fields `projectSession.ts` publishes, from one state value. */
export function toSnapshot(
  state: EditorSessionState,
  ui: SessionUi,
  savePhase: SavePhase,
): SessionPhaseSnapshot {
  const fields = phaseFields(state)
  return {
    libraryOpen: boundLibraryOf(state) !== null,
    bookId: fields.bookId,
    libraryId: fields.libraryId,
    status: ui.status,
    savePhase,
    saving: savePhase === 'saving',
    accessPhase: fields.accessPhase,
    blockedBookId: fields.blockedBookId,
    surface: fields.surface,
    restorePending: state.phase === 'restoring',
    actionBusy: ui.actionBusy,
    recentsRevision: ui.recentsRevision,
    homeError: ui.homeError,
    preferredLibraryId: ui.preferredLibraryId,
    libraryLabel: fields.libraryLabel,
    libraryMissing: fields.libraryMissing,
  }
}
