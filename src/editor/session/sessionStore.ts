import type { LibraryStorage } from '../../project'
import type {
  AccessPhase,
  ProjectSessionSurface,
  SessionLockFields,
  SessionUi,
} from './sessionState'
import { INITIAL_SESSION_LOCK, INITIAL_SESSION_UI } from './sessionState'

/**
 * The open session's fields behind one store (craft-session-state step 3).
 * The controller hosts still write field by field with awaits in between
 * (`restorePending` stays true while restore binds a library id), so the
 * value is the flat field record; the book lock's fields joined it in step 4
 * (`SessionLockFields`); step 5 moves it onto `EditorSessionState`
 * transitions.
 */
interface SessionPhaseFields {
  storage: LibraryStorage | null
  libraryId: string | null
  bookId: string | null
  accessPhase: AccessPhase
  surface: ProjectSessionSurface
  restorePending: boolean
  libraryLabel: string | null
  libraryMissing: boolean
}

export type SessionValue = SessionPhaseFields & SessionLockFields & SessionUi

export const INITIAL_SESSION_VALUE: SessionValue = {
  storage: null,
  libraryId: null,
  bookId: null,
  accessPhase: 'idle',
  surface: 'welcome',
  restorePending: true,
  libraryLabel: null,
  libraryMissing: false,
  ...INITIAL_SESSION_LOCK,
  ...INITIAL_SESSION_UI,
}

/** The side effects the store runs for a write; each fires once per call. */
export interface SessionStoreEffects {
  /** Templates, print profiles and site settings follow the library. */
  bindStorage: (storage: LibraryStorage | null) => void
  persistIds: (ids: { libraryId: string | null; bookId: string | null }) => void
  lookupLabel: (libraryId: string) => Promise<string | null>
}

export interface SessionStoreOptions<Snapshot extends object> {
  initial: SessionValue
  initialSnapshot: Snapshot
  effects: SessionStoreEffects
  /** Read at each `refresh`; may fold in state the store does not own. */
  snapshotOf: (value: Readonly<SessionValue>) => Snapshot
}

export interface SessionStore<Snapshot extends object> {
  get: () => Readonly<SessionValue>
  /** Writes fields; never emits (callers `emit` where they did before). */
  apply: (patch: Partial<SessionValue>) => void
  /** Writes `storage`, then binds it (effect). */
  setStorage: (next: LibraryStorage | null) => void
  /** Writes `libraryId`; null clears the label, else looks it up (effect). */
  setLibraryId: (id: string | null) => void
  /** Persists the current library and book ids (effect). */
  persistIds: () => void
  /**
   * Binds `storage` under `id`: `setStorage`, folder found, `setLibraryId`
   * (in that order, with their effects).
   */
  bindLibrary: (storage: LibraryStorage, id: string) => void
  /**
   * Unbinds the library and its book: `setStorage(null)`,
   * `setLibraryId(null)`, no book, then the persisted ids are cleared (effect).
   */
  unbindLibrary: () => void
  /**
   * Back to the initial value with nothing restoring (tests):
   * `setStorage(null)` (effect), then every field; never emits.
   */
  reset: () => void
  /** Runs `task` with `actionBusy` set; `undefined` while one already runs. */
  busy: <T>(task: () => Promise<T>) => Promise<T | undefined>
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => Snapshot
  /** Recomputes the snapshot; true when a field changed. */
  refresh: () => boolean
  /** `refresh`, then notifies subscribers when the snapshot changed. */
  emit: () => void
}

function sameFields(left: object, right: object): boolean {
  const next = left as Record<string, unknown>
  const previous = right as Record<string, unknown>
  return Object.keys(next).every((key) => next[key] === previous[key])
}

export function createSessionStore<Snapshot extends object>(
  options: SessionStoreOptions<Snapshot>,
): SessionStore<Snapshot> {
  const { effects, snapshotOf } = options
  const listeners = new Set<() => void>()
  let value: SessionValue = options.initial
  let snapshot = options.initialSnapshot

  const apply = (patch: Partial<SessionValue>): void => {
    value = { ...value, ...patch }
  }

  const refresh = (): boolean => {
    const next = snapshotOf(value)
    if (sameFields(next, snapshot)) {
      return false
    }
    snapshot = next
    return true
  }

  const emit = (): void => {
    if (!refresh()) {
      return
    }
    for (const listener of listeners) {
      listener()
    }
  }

  const setStorage = (next: LibraryStorage | null): void => {
    apply({ storage: next })
    effects.bindStorage(next)
  }

  const setLibraryId = (id: string | null): void => {
    if (id === null) {
      apply({ libraryId: null, libraryLabel: null })
      return
    }
    apply({ libraryId: id })
    void effects.lookupLabel(id).then((label) => {
      if (value.libraryId === id) {
        apply({ libraryLabel: label })
        emit()
      }
    })
  }

  const persistIds = (): void => {
    effects.persistIds({ libraryId: value.libraryId, bookId: value.bookId })
  }

  return {
    get: () => value,
    apply,
    setStorage,
    setLibraryId,
    persistIds,
    bindLibrary: (storage, id) => {
      setStorage(storage)
      apply({ libraryMissing: false })
      setLibraryId(id)
    },
    unbindLibrary: () => {
      setStorage(null)
      setLibraryId(null)
      apply({ bookId: null })
      persistIds()
    },
    reset: () => {
      setStorage(null)
      apply({ ...options.initial, restorePending: false })
    },
    busy: async (task) => {
      if (value.actionBusy) {
        return undefined
      }
      apply({ actionBusy: true })
      emit()
      try {
        return await task()
      } finally {
        apply({ actionBusy: false })
        emit()
      }
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => snapshot,
    refresh,
    emit,
  }
}
