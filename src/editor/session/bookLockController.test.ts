import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Book } from '../../core'
import { makeBook } from '../../core/testing/fixtures'
import { createFakeBrowserDirectory } from '../../project/fsa/browserDirectory.test-helpers'
import type {
  BookLock,
  LibraryStorage,
  SessionDirectoryHandle,
  StorageFailureCode,
  StorageResult,
} from '../../project'
import {
  createBookLockController,
  handleDisplayLabel,
  handlesReferToSameDirectory,
  LOCK_BANNER_MESSAGE,
  type BookLockController,
  type BookLockControllerHost,
  type BookLockStore,
} from './bookLockController'
import type { SavePhase } from './autosaveController'
import { INITIAL_SESSION_LOCK, type SessionLockFields } from './sessionState'
import { INITIAL_SESSION_VALUE, type SessionValue } from './sessionStore'

function success<T>(value: T): StorageResult<T> {
  return { ok: true, value }
}

function failure(code: StorageFailureCode): StorageResult<never> {
  return { ok: false, code }
}

function createLockTable(): {
  acquireBookLock: (bookId: string) => Promise<StorageResult<BookLock>>
  held: Set<string>
} {
  const held = new Set<string>()
  return {
    held,
    acquireBookLock(bookId) {
      if (held.has(bookId)) {
        return Promise.resolve(failure('locked-elsewhere'))
      }
      held.add(bookId)
      const lock: BookLock = {
        release() {
          held.delete(bookId)
          return Promise.resolve()
        },
      }
      return Promise.resolve(success(lock))
    },
  }
}

describe('createBookLockController', () => {
  let locks: ReturnType<typeof createLockTable>
  let savePhase: SavePhase
  let saveEpoch: number
  let autosaveCancel: ReturnType<typeof vi.fn<() => void>>
  let autosaveReset: ReturnType<typeof vi.fn<() => void>>
  let clearDoc: ReturnType<typeof vi.fn<() => void>>
  let accessPhase: 'idle' | 'permission-required' | 'locked-elsewhere'
  let bookId: string | null
  let libraryId: string | null
  let storage: LibraryStorage | null
  let editorStatus: string | null
  let homeError: string | null
  let statusErrors: { code: StorageFailureCode; action: string }[]
  let emitCount: number
  let persistCount: number
  let runSaveCount: number
  let pickDirectory: () => Promise<FileSystemDirectoryHandle | null>
  let requestReadwritePermission: BookLockControllerHost['requestReadwritePermission']
  let peekedHandles: Map<string, SessionDirectoryHandle>
  let rememberResult: StorageResult<void>
  let bindResult: StorageResult<void>
  let libraryMeta: StorageResult<{ id: string }>
  let activateResult: StorageResult<Book>
  let loadedBooks: Map<string, Book>
  let busyResult: 'run' | 'skip'
  let resolveLibraryId: string
  let persisted: { libraryId: string | null; bookId: string | null }
  let boundCalls: {
    id: string
    mode: 'browse'
  }[]
  let surface: SessionValue['surface'] | null
  let emitHomeError: string | null | undefined
  let controller: BookLockController
  let host: BookLockControllerHost

  function fakeStorage(): LibraryStorage {
    return {
      getLibrary: () => Promise.resolve(libraryMeta),
      loadBook: (id: string) => {
        const book = loadedBooks.get(id)
        if (!book) {
          return Promise.resolve(failure('not-found'))
        }
        return Promise.resolve(success(book))
      },
    } as unknown as LibraryStorage
  }

  /**
   * The session store over the shared fake fields; the lock's own fields
   * are per store, as each tab has its own session.
   */
  function buildStore(): BookLockStore {
    let lock: SessionLockFields = INITIAL_SESSION_LOCK
    return {
      get: () => ({
        ...INITIAL_SESSION_VALUE,
        ...lock,
        storage,
        libraryId,
        bookId,
        accessPhase,
        homeError,
      }),
      apply: (patch) => {
        const next = { ...accessFields(), ...lock, ...patch }
        accessPhase = next.accessPhase
        bookId = next.bookId
        if (patch.surface !== undefined) {
          surface = patch.surface
        }
        if ('homeError' in patch) {
          homeError = next.homeError
          emitHomeError = next.homeError
        }
        if (patch.status?.kind === 'error') {
          statusErrors.push({
            code: patch.status.code,
            action: patch.status.action,
          })
        }
        lock = {
          bookLock: next.bookLock,
          blockedBookId: next.blockedBookId,
          regrantLibraryId: next.regrantLibraryId,
          regrantBookId: next.regrantBookId,
        }
      },
      setStorage: (next) => {
        storage = next
      },
      setLibraryId: (id) => {
        libraryId = id
      },
      persistIds: () => {
        persistCount += 1
      },
      busy: async (task) => {
        if (busyResult === 'skip') {
          return undefined
        }
        return task()
      },
      emit: () => {
        emitCount += 1
      },
    }
  }

  function accessFields(): Pick<
    SessionValue,
    'accessPhase' | 'bookId' | 'homeError' | 'status'
  > {
    return { accessPhase, bookId, homeError, status: { kind: 'idle' } }
  }

  function buildHost(): BookLockControllerHost {
    return {
      setEditorStatus: (message) => {
        editorStatus = message
      },
      createStorageFromHandle: () => fakeStorage(),
      rememberLibraryHandle: () => Promise.resolve(rememberResult),
      peekLibraryHandle: (id) => {
        const handle = peekedHandles.get(id)
        if (!handle) {
          return Promise.resolve(failure('not-found'))
        }
        return Promise.resolve(success(handle))
      },
      resolveLibraryIdForHandle: () => Promise.resolve(resolveLibraryId),
      readPersistedIds: () => persisted,
      humanMessageForCode: (code, fallback) => `${code}:${fallback}`,
      acquireBookLock: (id) => locks.acquireBookLock(id),
      pickDirectory: () => pickDirectory(),
      requestReadwritePermission: (handle) =>
        requestReadwritePermission(handle),
      store: buildStore(),
      save: {
        cancel: () => {
          autosaveCancel()
        },
        reset: () => {
          autosaveReset()
        },
        phase: () => savePhase,
        invalidate: () => {
          saveEpoch += 1
        },
        run: () => {
          runSaveCount += 1
        },
      },
      doc: {
        resetOpenBookState: () => {
          clearDoc()
        },
      },
      activation: {
        bindLibrary: (id, _h, nextStorage, mode) => {
          boundCalls.push({ id, mode })
          if (bindResult.ok) {
            storage = nextStorage
          }
          return Promise.resolve(bindResult)
        },
        activateLoadedBook: () => Promise.resolve(activateResult),
      },
    }
  }

  beforeEach(() => {
    locks = createLockTable()
    savePhase = 'idle'
    saveEpoch = 0
    autosaveCancel = vi.fn<() => void>()
    autosaveReset = vi.fn<() => void>()
    clearDoc = vi.fn<() => void>()
    accessPhase = 'idle'
    bookId = null
    libraryId = null
    storage = null
    editorStatus = null
    homeError = null
    surface = null
    statusErrors = []
    emitCount = 0
    persistCount = 0
    runSaveCount = 0
    pickDirectory = () => Promise.resolve(null)
    requestReadwritePermission = () => Promise.resolve('unavailable')
    peekedHandles = new Map()
    rememberResult = success(undefined)
    bindResult = success(undefined)
    libraryMeta = success({ id: 'lib' })
    activateResult = success(makeBook({ id: 'book-1' }))
    loadedBooks = new Map()
    busyResult = 'run'
    resolveLibraryId = 'resolved-lib'
    persisted = { libraryId: null, bookId: null }
    boundCalls = []
    emitHomeError = undefined
    host = buildHost()
    controller = createBookLockController(host)
  })

  it('acquires a book lock and clears blocked state', async () => {
    const taken = await controller.takeBookLock('book-a')

    expect(taken).toEqual(success(undefined))
    expect(controller.hasHeldBookLock()).toBe(true)
    expect(controller.getBlockedBookId()).toBeNull()
    expect(accessPhase).toBe('idle')
    expect(locks.held.has('book-a')).toBe(true)
  })

  it('reports locked-elsewhere when a second holder takes the same book', async () => {
    const first = await controller.takeBookLock('book-shared')
    expect(first.ok).toBe(true)

    const other = createBookLockController(buildHost())
    const second = await other.takeBookLock('book-shared')

    expect(second).toEqual(failure('locked-elsewhere'))
    expect(other.getBlockedBookId()).toBe('book-shared')
    expect(accessPhase).toBe('locked-elsewhere')
    expect(bookId).toBeNull()
    expect(persistCount).toBe(1)
    expect(clearDoc).toHaveBeenCalledOnce()
    expect(autosaveReset).toHaveBeenCalled()
    expect(editorStatus).toBe(LOCK_BANNER_MESSAGE)
    expect(emitCount).toBeGreaterThan(0)
  })

  it('propagates non-lock acquire failures without locked-elsewhere chrome', async () => {
    host.acquireBookLock = () => Promise.resolve(failure('permission-required'))
    controller.setHost(host)

    const result = await controller.takeBookLock('book-perm')

    expect(result).toEqual(failure('permission-required'))
    expect(controller.getBlockedBookId()).toBeNull()
    expect(accessPhase).toBe('idle')
    expect(clearDoc).not.toHaveBeenCalled()
  })

  it('releases the held lock so another controller can acquire it', async () => {
    await controller.takeBookLock('book-free')
    await controller.releaseHeldBookLock()

    expect(controller.hasHeldBookLock()).toBe(false)
    expect(locks.held.has('book-free')).toBe(false)

    const other = createBookLockController(buildHost())
    const taken = await other.takeBookLock('book-free')
    expect(taken.ok).toBe(true)
  })

  it('release cancels autosave, bumps epoch, and resets when saving', async () => {
    await controller.takeBookLock('book-epoch')
    savePhase = 'saving'
    const epochBefore = saveEpoch

    await controller.releaseHeldBookLock()

    expect(autosaveCancel).toHaveBeenCalled()
    expect(saveEpoch).toBe(epochBefore + 1)
    expect(autosaveReset).toHaveBeenCalled()
    expect(controller.hasHeldBookLock()).toBe(false)
  })

  it('release early-returns after cancel/epoch when no lock is held', async () => {
    savePhase = 'idle'
    const epochBefore = saveEpoch

    await controller.releaseHeldBookLock()

    expect(autosaveCancel).toHaveBeenCalledOnce()
    expect(saveEpoch).toBe(epochBefore + 1)
    expect(autosaveReset).not.toHaveBeenCalled()
  })

  it('holdExternalBookLock frees the tab lock then holds externally', async () => {
    await controller.takeBookLock('book-ext')
    const held = await controller.holdExternalBookLock('book-ext')

    expect(held.ok).toBe(true)
    expect(controller.hasHeldBookLock()).toBe(false)
    expect(locks.held.has('book-ext')).toBe(true)

    const other = createBookLockController(buildHost())
    const blocked = await other.takeBookLock('book-ext')
    expect(blocked).toEqual(failure('locked-elsewhere'))

    // Replacing an existing external hold must release the previous lock first.
    const replaced = await controller.holdExternalBookLock('book-ext')
    expect(replaced.ok).toBe(true)
    expect(locks.held.has('book-ext')).toBe(true)

    await controller.releaseExternalBookLock()
    const free = await other.takeBookLock('book-ext')
    expect(free.ok).toBe(true)
  })

  it('holdExternalBookLock propagates acquire failure', async () => {
    host.acquireBookLock = () => Promise.resolve(failure('not-found'))
    controller.setHost(host)

    await expect(controller.holdExternalBookLock('missing')).resolves.toEqual(
      failure('not-found'),
    )
  })

  it('setPendingRegrant and clearBlockedAndPending update owned ids', () => {
    controller.setPendingRegrant('lib-1', 'book-1')
    expect(controller.getPendingRegrantLibraryId()).toBe('lib-1')
    expect(controller.getPendingRegrantBookId()).toBe('book-1')

    controller.clearBlockedAndPending()
    expect(controller.getPendingRegrantLibraryId()).toBeNull()
    expect(controller.getPendingRegrantBookId()).toBeNull()
    expect(controller.getBlockedBookId()).toBeNull()
  })

  it('regrantLibrary grants when requestPermission succeeds', async () => {
    const handle = createFakeBrowserDirectory({ name: 'lib' })
    peekedHandles.set('lib-1', handle)
    controller.setPendingRegrant('lib-1', null)
    requestReadwritePermission = () => Promise.resolve('granted')
    bookId = 'book-open'
    storage = fakeStorage()
    libraryId = 'lib-1'

    const granted = await controller.regrantLibrary()

    expect(granted.ok).toBe(true)
    expect(runSaveCount).toBe(1)
    expect(accessPhase).toBe('idle')
    expect(controller.getPendingRegrantLibraryId()).toBeNull()
  })

  it('regrantLibrary reports denied without opening the picker', async () => {
    const handle = createFakeBrowserDirectory({ name: 'lib' })
    peekedHandles.set('lib-1', handle)
    controller.setPendingRegrant('lib-1', null)
    requestReadwritePermission = () => Promise.resolve('denied')
    let pickerCalls = 0
    pickDirectory = () => {
      pickerCalls += 1
      return Promise.resolve(null)
    }

    const denied = await controller.regrantLibrary()

    expect(denied).toEqual(failure('permission-required'))
    expect(pickerCalls).toBe(0)
    expect(homeError).toMatch(/denied/i)
    expect(statusErrors).toEqual([
      { code: 'permission-required', action: 're-grant' },
    ])
  })

  it('regrantLibrary uses picker with same-entry check when permission is unavailable', async () => {
    const stored = createFakeBrowserDirectory({ name: 'stored' })
    const picked = createFakeBrowserDirectory({ name: 'picked' })
    peekedHandles.set('lib-1', stored)
    controller.setPendingRegrant('lib-1', null)
    requestReadwritePermission = () => Promise.resolve('unavailable')
    // Distinct folders without `isSameEntry`: the real check says no match.
    pickDirectory = () => Promise.resolve(picked)

    const mismatch = await controller.regrantLibrary()

    expect(mismatch).toEqual(failure('not-found'))
    expect(homeError).toMatch(/does not match/i)
    expect(statusErrors).toEqual([{ code: 'not-found', action: 're-grant' }])
  })

  it('regrantLibrary picker cancel after unavailable returns not-found', async () => {
    const stored = createFakeBrowserDirectory({ name: 'stored' })
    peekedHandles.set('lib-1', stored)
    controller.setPendingRegrant('lib-1', null)
    requestReadwritePermission = () => Promise.resolve('unavailable')
    pickDirectory = () => Promise.resolve(null)

    const cancelled = await controller.regrantLibrary()

    expect(cancelled).toEqual(failure('not-found'))
    expect(homeError).toMatch(/not selected/i)
  })

  it('regrantLibrary refuses when peek fails for a known library id', async () => {
    controller.setPendingRegrant('missing-lib', null)
    let pickerCalls = 0
    pickDirectory = () => {
      pickerCalls += 1
      return Promise.resolve(createFakeBrowserDirectory({ name: 'fresh' }))
    }
    libraryId = null
    bookId = null
    storage = null

    const result = await controller.regrantLibrary()

    expect(result).toEqual(failure('not-found'))
    expect(homeError).toMatch(/stored library folder/i)
    expect(statusErrors).toEqual([{ code: 'not-found', action: 're-grant' }])
    expect(pickerCalls).toBe(0)
  })

  it('regrantLibrary bare picker cancel returns not-found', async () => {
    pickDirectory = () => Promise.resolve(null)

    const cancelled = await controller.regrantLibrary()

    expect(cancelled).toEqual(failure('not-found'))
    expect(homeError).toMatch(/not selected/i)
  })

  it('regrantLibrary returns not-found when withActionBusy skips', async () => {
    busyResult = 'skip'
    controller.setHost(buildHost())

    await expect(controller.regrantLibrary()).resolves.toEqual(
      failure('not-found'),
    )
  })

  it('regrantWithHandle mid-session remembers handle and retries save', async () => {
    bookId = 'book-mid'
    libraryId = 'lib-mid'
    const previousStorage = fakeStorage()
    storage = previousStorage
    homeError = 'stale'
    const emitBefore = emitCount
    const handle = createFakeBrowserDirectory({ name: 'mid' })

    const result = await controller.regrantWithHandle(handle)

    expect(result.ok).toBe(true)
    expect(runSaveCount).toBe(1)
    expect(accessPhase).toBe('idle')
    expect(libraryId).toBe('lib-mid')
    expect(storage).not.toBe(previousStorage)
    expect(homeError).toBeNull()
    expect(emitHomeError).toBeNull()
    expect(emitCount).toBeGreaterThan(emitBefore)
  })

  it('regrantWithHandle uses home path when only bookId is set without storage', async () => {
    bookId = 'book-only'
    storage = null
    libraryId = null
    persisted = { libraryId: null, bookId: null }
    resolveLibraryId = 'from-resolve'

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'home-only-book' }),
    )

    expect(result.ok).toBe(true)
    expect(runSaveCount).toBe(0)
    expect(boundCalls).toEqual([{ id: 'from-resolve', mode: 'browse' }])
  })

  it('regrantWithHandle uses home path when only storage is set without bookId', async () => {
    bookId = null
    storage = fakeStorage()
    libraryId = 'lib-only-storage'
    persisted = { libraryId: null, bookId: null }

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'home-only-storage' }),
    )

    expect(result.ok).toBe(true)
    expect(runSaveCount).toBe(0)
    expect(boundCalls).toEqual([{ id: 'lib-only-storage', mode: 'browse' }])
  })

  it('regrantWithHandle mid-session uses default library id when unset', async () => {
    bookId = 'book-mid'
    libraryId = null
    storage = fakeStorage()
    let rememberedId: string | null = null
    host.rememberLibraryHandle = (id) => {
      rememberedId = id
      return Promise.resolve(rememberResult)
    }
    controller.setHost(host)

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'mid-default' }),
    )

    expect(result.ok).toBe(true)
    expect(rememberedId).toBe('library')
    expect(libraryId).toBe('library')
  })

  it('regrantWithHandle mid-session surfaces remember failure', async () => {
    bookId = 'book-mid'
    libraryId = 'lib-mid'
    storage = fakeStorage()
    rememberResult = failure('not-found')

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'mid-fail' }),
    )

    expect(result).toEqual(failure('not-found'))
    expect(statusErrors).toEqual([{ code: 'not-found', action: 're-grant' }])
    expect(runSaveCount).toBe(0)
  })

  it('regrantWithHandle home path fails when library meta cannot open', async () => {
    libraryMeta = failure('permission-required')
    bookId = null
    storage = null

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'meta-fail' }),
    )

    expect(result).toEqual(failure('permission-required'))
    expect(homeError).toBe(
      'permission-required:Could not open the library after grant.',
    )
    expect(statusErrors).toEqual([
      { code: 'permission-required', action: 're-grant' },
    ])
  })

  it('regrantWithHandle home path prefers pending library id over persisted', async () => {
    bookId = null
    libraryId = null
    storage = null
    controller.setPendingRegrant('pending-lib', null)
    persisted = { libraryId: 'persisted-lib', bookId: null }

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'pending-id' }),
    )

    expect(result.ok).toBe(true)
    expect(boundCalls).toEqual([{ id: 'pending-lib', mode: 'browse' }])
  })

  it('regrantWithHandle home path prefers persisted library id over resolve', async () => {
    bookId = null
    libraryId = null
    storage = null
    persisted = { libraryId: 'persisted-lib', bookId: null }
    resolveLibraryId = 'should-not-use'

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'persisted-id' }),
    )

    expect(result.ok).toBe(true)
    expect(boundCalls).toEqual([{ id: 'persisted-lib', mode: 'browse' }])
  })

  it('regrantWithHandle home path resolves library id and reports bind failure', async () => {
    bookId = null
    libraryId = null
    storage = null
    persisted = { libraryId: null, bookId: null }
    bindResult = failure('not-found')

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'bind-fail' }),
    )

    expect(result).toEqual(failure('not-found'))
    expect(boundCalls).toEqual([{ id: 'resolved-lib', mode: 'browse' }])
  })

  it('regrantWithHandle home path activates pending book after bind', async () => {
    const handle = createFakeBrowserDirectory({ name: 'home' })
    const book = makeBook({ id: 'pending-book' })
    loadedBooks.set('pending-book', book)
    activateResult = success(book)
    controller.setPendingRegrant('lib-home', 'pending-book')
    persisted = { libraryId: 'lib-home', bookId: 'pending-book' }
    bookId = null
    libraryId = null
    storage = null
    homeError = 'stale'

    const result = await controller.regrantWithHandle(handle)

    expect(result.ok).toBe(true)
    expect(controller.getPendingRegrantBookId()).toBeNull()
    expect(homeError).toBeNull()
    expect(boundCalls).toEqual([{ id: 'lib-home', mode: 'browse' }])
  })

  it('regrantWithHandle opens the book this tab remembers when none is pending', async () => {
    const book = makeBook({ id: 'tab-book' })
    loadedBooks.set('tab-book', book)
    persisted = { libraryId: 'lib-home', bookId: 'tab-book' }
    const activated: string[] = []
    host.activation.activateLoadedBook = (next) => {
      activated.push(next.id)
      return Promise.resolve(success(next))
    }
    controller.setHost(host)

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'tab-book' }),
    )

    expect(result.ok).toBe(true)
    expect(activated).toEqual(['tab-book'])
    expect(boundCalls).toEqual([{ id: 'lib-home', mode: 'browse' }])
    expect(surface).toBe('editor')
  })

  it('regrantWithHandle with no remembered book opens none: the shelf', async () => {
    loadedBooks.set('book-a', makeBook({ id: 'book-a' }))
    persisted = { libraryId: 'lib-home', bookId: null }
    let activateCalls = 0
    host.activation.activateLoadedBook = () => {
      activateCalls += 1
      return Promise.resolve(activateResult)
    }
    controller.setHost(host)
    homeError = 'stale'

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'shelf' }),
    )

    expect(result.ok).toBe(true)
    expect(activateCalls).toBe(0)
    expect(boundCalls).toEqual([{ id: 'lib-home', mode: 'browse' }])
    expect(homeError).toBeNull()
    expect(controller.getPendingRegrantLibraryId()).toBeNull()
    expect(emitCount).toBeGreaterThan(0)
  })

  it('regrantWithHandle shows the shelf with a message when the remembered book is gone', async () => {
    controller.setPendingRegrant('lib-home', 'missing-book')
    persisted = { libraryId: 'lib-home', bookId: 'missing-book' }
    bookId = null
    libraryId = null
    storage = null
    let activateCalls = 0
    host.activation.activateLoadedBook = () => {
      activateCalls += 1
      return Promise.resolve(activateResult)
    }
    controller.setHost(host)

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'missing-book' }),
    )

    expect(result).toEqual(failure('not-found'))
    expect(activateCalls).toBe(0)
    expect(surface).toBe('library')
    expect(homeError).toBe('not-found:Could not open the book after grant.')
  })

  it('regrantWithHandle home path reports activate failure after load', async () => {
    const book = makeBook({ id: 'pending-book' })
    loadedBooks.set('pending-book', book)
    activateResult = failure('locked-elsewhere')
    controller.setPendingRegrant('lib-home', 'pending-book')
    persisted = { libraryId: 'lib-home', bookId: 'pending-book' }
    bookId = null
    libraryId = null
    storage = null

    const result = await controller.regrantWithHandle(
      createFakeBrowserDirectory({ name: 'activate-fail' }),
    )

    expect(result).toEqual(failure('locked-elsewhere'))
    expect(homeError).toBe(
      'locked-elsewhere:Could not open the book after grant.',
    )
    expect(surface).toBe('library')
    expect(editorStatus).toBe('')
  })

  it('setHost switches acquireBookLock dependency for later calls', async () => {
    const nextHost = buildHost()
    nextHost.acquireBookLock = () =>
      Promise.resolve(failure('permission-required'))
    controller.setHost(nextHost)

    await expect(controller.takeBookLock('switched')).resolves.toEqual(
      failure('permission-required'),
    )
  })

  it('regrantLibrary clears home error before starting', async () => {
    homeError = 'previous'
    pickDirectory = () => Promise.resolve(null)

    await controller.regrantLibrary()

    expect(emitHomeError).toBe('Library folder was not selected.')
  })

  describe('on the store and ports (craft-session-state step 4)', () => {
    it('a status error writes the editor status line and emits once', async () => {
      peekedHandles.set('lib-1', createFakeBrowserDirectory({ name: 'lib' }))
      controller.setPendingRegrant('lib-1', null)
      requestReadwritePermission = () => Promise.resolve('denied')

      await controller.regrantLibrary()

      expect(editorStatus).toBe('permission-required:Could not re-grant.')
      // Home error cleared, home error set, status error: one emit each.
      expect(emitCount).toBe(3)
    })

    it('a mid-session regrant emits for the home error and once after', async () => {
      bookId = 'book-mid'
      libraryId = 'lib-mid'
      storage = fakeStorage()

      await controller.regrantWithHandle(
        createFakeBrowserDirectory({ name: 'mid' }),
      )

      expect(emitCount).toBe(2)
    })

    it('regrantLibrary clears a stale home error even when the bind fails', async () => {
      peekedHandles.set('lib-1', createFakeBrowserDirectory({ name: 'lib' }))
      controller.setPendingRegrant('lib-1', null)
      requestReadwritePermission = () => Promise.resolve('granted')
      bindResult = failure('not-found')
      homeError = 'stale'

      const result = await controller.regrantLibrary()

      expect(result).toEqual(failure('not-found'))
      expect(homeError).toBeNull()
    })

    it('opens the pending book when no book id was persisted', async () => {
      const book = makeBook({ id: 'pending-book' })
      loadedBooks.set('pending-book', book)
      controller.setPendingRegrant('lib-home', 'pending-book')
      persisted = { libraryId: null, bookId: null }
      let activated: Book | null = null
      host.activation.activateLoadedBook = (next) => {
        activated = next
        return Promise.resolve(success(next))
      }

      await controller.regrantWithHandle(
        createFakeBrowserDirectory({ name: 'pending-only' }),
      )

      expect(activated).toBe(book)
    })

    // The bind closed the tab's book, so the pending one opens again.
    it('opens the pending book even when it was the open one', async () => {
      loadedBooks.set('pending-book', makeBook({ id: 'pending-book' }))
      controller.setPendingRegrant('lib-home', 'pending-book')
      bookId = 'pending-book'
      let activateCalls = 0
      host.activation.activateLoadedBook = () => {
        activateCalls += 1
        return Promise.resolve(activateResult)
      }

      const result = await controller.regrantWithHandle(
        createFakeBrowserDirectory({ name: 'already-open-loadable' }),
      )

      expect(result.ok).toBe(true)
      expect(activateCalls).toBe(1)
    })

    it('loads nothing without a book to open or without bound storage', async () => {
      const loads: string[] = []
      const counting = fakeStorage()
      counting.loadBook = (id: string) => {
        loads.push(id)
        return Promise.resolve(failure('not-found'))
      }
      host.createStorageFromHandle = () => counting
      await controller.regrantWithHandle(
        createFakeBrowserDirectory({ name: 'no-book' }),
      )

      storage = null
      controller.setPendingRegrant('lib-home', 'pending-book')
      host.activation.bindLibrary = () => Promise.resolve(success(undefined))
      const unbound = await controller.regrantWithHandle(
        createFakeBrowserDirectory({ name: 'unbound' }),
      )

      expect(unbound.ok).toBe(true)
      expect(loads).toEqual([])
    })
  })
})

describe('handleDisplayLabel', () => {
  it('trims the folder name; blank or missing names give undefined', () => {
    expect(
      handleDisplayLabel(createFakeBrowserDirectory({ name: '  Trip  ' })),
    ).toBe('Trip')
    expect(
      handleDisplayLabel(createFakeBrowserDirectory({ name: '   ' })),
    ).toBeUndefined()
    expect(handleDisplayLabel({})).toBeUndefined()
    expect(handleDisplayLabel({ name: 7 })).toBeUndefined()
  })
})

describe('handlesReferToSameDirectory', () => {
  const other = createFakeBrowserDirectory({ name: 'other' })

  function withSameEntry(
    isSameEntry: () => Promise<boolean>,
  ): SessionDirectoryHandle {
    return { name: 'left', isSameEntry }
  }

  it('the same handle is the same folder', async () => {
    await expect(handlesReferToSameDirectory(other, other)).resolves.toBe(true)
  })

  it('asks isSameEntry when the handle has it', async () => {
    await expect(
      handlesReferToSameDirectory(
        withSameEntry(() => Promise.resolve(true)),
        other,
      ),
    ).resolves.toBe(true)
  })

  it('a throwing isSameEntry, or none, is not the same folder', async () => {
    await expect(
      handlesReferToSameDirectory(
        withSameEntry(() => Promise.reject(new Error('gone'))),
        other,
      ),
    ).resolves.toBe(false)
    await expect(
      handlesReferToSameDirectory(
        createFakeBrowserDirectory({ name: 'left' }),
        other,
      ),
    ).resolves.toBe(false)
  })
})
