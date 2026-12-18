import { vi } from 'vitest'

/** A test double of the session module the Start screens read: a snapshot
 *  store and the commands as spies. */
export function createSessionDouble() {
  const base = {
    surface: 'welcome',
    libraryOpen: false,
    restorePending: false,
    accessPhase: 'idle',
    libraryLabel: null as string | null,
    libraryMissing: false,
    homeError: null as string | null,
    actionBusy: false,
    libraryId: null as string | null,
    recentsRevision: 0,
  }
  let snapshot = { ...base }
  const listeners = new Set<() => void>()
  const emit = () => {
    for (const listener of listeners) {
      listener()
    }
  }
  const done = (): Promise<
    { ok: true; value: undefined } | { ok: false; code: string }
  > => Promise.resolve({ ok: true, value: undefined })
  return {
    patch(next: Partial<typeof base>) {
      snapshot = { ...snapshot, ...next }
      emit()
    },
    reset() {
      snapshot = { ...base }
    },
    STORAGE_UNAVAILABLE_MESSAGE: 'Browser storage is unavailable.',
    subscribeProjectSession: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getProjectSessionSnapshot: () => snapshot,
    chooseLibraryFolder: vi.fn(done),
    changeLibraryFolder: vi.fn(done),
    switchBackLibrary: vi.fn(done),
    regrantLibrary: vi.fn(done),
    retryLibrary: vi.fn(done),
    tryRestore: vi.fn(done),
    selectRecentLibrary: vi.fn(done),
    openBookFromLibrary: vi.fn(done),
    renameBookInLibrary: vi.fn(done),
    duplicateBookInLibrary: vi.fn(done),
    deleteBookInLibrary: vi.fn(done),
    listLibraryBooks: vi.fn(() =>
      Promise.resolve<
        { ok: true; value: readonly unknown[] } | { ok: false; code: string }
      >({ ok: true, value: [] }),
    ),
  }
}
