/**
 * flush-manifest-on-leave: every public path that leaves or replaces the open
 * book awaits `flushFolderManifestPatches()` before it lets the book go, and a
 * failed manifest write stops that path with a visible message.
 * Needs the DOM project: the session's stores read `window.location`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
  type SessionDirectoryHandle,
  type StorageResult,
} from '../project'
import { flushFolderManifestPatches } from '../project/session/sourceRootEntryIndex'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
} from './bookStore'
import { getEditorStatus } from './editorStatus'
import {
  changeLibraryFolder,
  chooseLibraryFolder,
  configureProjectSession,
  createBookInLibrary,
  flushBeforeReload,
  getProjectSessionSnapshot,
  leaveEditorForLibrary,
  openBookFromHome,
  openBookFromLibrary,
  resetProjectSessionForTests,
  saveBeforePageLeave,
  saveBookNow,
  switchBackLibrary,
} from './projectSession'

vi.mock('../project/session/sourceRootEntryIndex', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../project/session/sourceRootEntryIndex')
    >()
  return { ...actual, flushFolderManifestPatches: vi.fn() }
})

const flush = vi.mocked(flushFolderManifestPatches)
const OK: StorageResult<void> = { ok: true, value: undefined }

function folderNamed(name: string): SessionDirectoryHandle {
  return { kind: 'directory', name }
}

function tabStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => {
      map.clear()
    },
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => {
      map.delete(key)
    },
    setItem: (key, value) => {
      map.set(key, value)
    },
  }
}

let picks: SessionDirectoryHandle[] = []

function configure(): void {
  let n = 0
  const storage = createMemoryLibraryStorage()
  configureProjectSession({
    session: createMemorySessionState(),
    createStorage: () => storage,
    pickDirectory: () =>
      Promise.resolve(
        (picks.shift() ?? folderNamed('Trip')) as FileSystemDirectoryHandle,
      ),
    requestReadwritePermission: () => Promise.resolve('granted'),
    storageKey: tabStorage(),
    nowId: () => `id-${String(++n)}`,
    autosaveDebounceMs: 60_000,
  })
}

function snap() {
  return getProjectSessionSnapshot()
}

function edit(): void {
  const spreadId = getBookStoreSnapshot().book.spreads[0]?.id
  if (spreadId !== undefined) {
    dispatchBookOp({ type: 'applyTemplate', spreadId, templateId: '2-up' })
  }
}

/** A library with one saved book open in the editor; returns its id. */
async function inEditor(): Promise<string> {
  await chooseLibraryFolder()
  const created = await createBookInLibrary('One')
  if (!created.ok) throw new Error('book not created')
  saveBookNow()
  await vi.waitFor(() => {
    expect(snap().saving).toBe(false)
  })
  return created.value.id
}

/** Later macrotasks: a path that does not wait on the flush finishes here. */
async function laterTasks(): Promise<void> {
  for (let i = 0; i < 5; i += 1) {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
  }
}

/** Hold the next flush open; resolve it by hand. */
function holdFlush(): (result: StorageResult<void>) => void {
  let release: (result: StorageResult<void>) => void = () => undefined
  flush.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve
      }),
  )
  return (result) => {
    release(result)
  }
}

interface LeavePath {
  name: string
  /** Puts the session where this path starts; returns the open book id. */
  arrange: () => Promise<string>
  run: (bookId: string) => Promise<unknown>
  /** What changes once the path is through (book left or replaced). */
  done: (bookId: string) => boolean
  /** Where this path's screen shows a failure. */
  shown: () => string | null
}

const MESSAGE = 'Could not save the photo list. Try again.'
const inEditorStatus = () => getEditorStatus()
const onShelf = () => snap().homeError

const paths: LeavePath[] = [
  {
    name: 'leaveEditorForLibrary',
    arrange: inEditor,
    run: () => leaveEditorForLibrary(),
    done: () => snap().bookId === null,
    shown: inEditorStatus,
  },
  {
    name: 'createBookInLibrary (a new book replaces the open one)',
    arrange: inEditor,
    run: () => createBookInLibrary('Two'),
    done: (bookId) => snap().bookId !== bookId,
    shown: inEditorStatus,
  },
  {
    name: 'chooseLibraryFolder (create a library)',
    arrange: inEditor,
    run: () => chooseLibraryFolder(),
    done: (bookId) => snap().bookId !== bookId,
    shown: inEditorStatus,
  },
  {
    name: 'changeLibraryFolder (open another library)',
    arrange: inEditor,
    run: () => changeLibraryFolder(),
    done: (bookId) => snap().bookId !== bookId,
    shown: inEditorStatus,
  },
  {
    name: 'switchBackLibrary',
    arrange: async () => {
      await inEditor()
      picks = [folderNamed('Other')]
      await changeLibraryFolder()
      // Back in the editor on a book of the second library.
      const created = await createBookInLibrary('Other one')
      if (!created.ok) throw new Error('book not created')
      return created.value.id
    },
    run: () => switchBackLibrary(),
    done: (bookId) => snap().bookId !== bookId,
    shown: inEditorStatus,
  },
  {
    name: 'openBookFromLibrary',
    arrange: async () => {
      const first = await inEditor()
      await leaveEditorForLibrary()
      return first
    },
    run: (bookId) => openBookFromLibrary(bookId),
    done: (bookId) => snap().bookId === bookId,
    shown: onShelf,
  },
  {
    name: 'openBookFromHome',
    arrange: async () => {
      const first = await inEditor()
      await leaveEditorForLibrary()
      return first
    },
    run: (bookId) => openBookFromHome(snap().libraryId ?? '-', bookId),
    done: (bookId) => snap().bookId === bookId,
    shown: onShelf,
  },
]

describe('projectSession: manifest patches flush before the book goes', () => {
  beforeEach(() => {
    picks = []
    flush.mockReset()
    flush.mockResolvedValue(OK)
    resetBookStore()
    resetProjectSessionForTests()
    configure()
  })

  afterEach(() => {
    resetProjectSessionForTests()
    resetBookStore()
  })

  it.each(paths)('$name awaits the flush first', async (path) => {
    const bookId = await path.arrange()
    flush.mockClear()
    const release = holdFlush()
    let settled = false
    const running = path.run(bookId).then(() => {
      settled = true
    })
    await vi.waitFor(() => {
      expect(flush).toHaveBeenCalledTimes(1)
    })
    await laterTasks()
    expect(settled).toBe(false)
    expect(path.done(bookId)).toBe(false)

    release(OK)
    await running
    expect(path.done(bookId)).toBe(true)
    expect(getEditorStatus()).not.toBe(MESSAGE)
    expect(snap().homeError).not.toBe(MESSAGE)
  })

  it.each(paths)('$name stops on a failed flush and says so', async (path) => {
    const bookId = await path.arrange()
    flush.mockResolvedValueOnce({ ok: false, code: 'storage-unavailable' })
    await path.run(bookId)
    expect(path.done(bookId)).toBe(false)
    expect(path.shown()).toBe(MESSAGE)
  })

  it('flushBeforeReload awaits the flush and is false when it fails', async () => {
    await inEditor()
    flush.mockClear()
    const release = holdFlush()
    let settled = false
    const running = flushBeforeReload().then((ok) => {
      settled = true
      return ok
    })
    await vi.waitFor(() => {
      expect(flush).toHaveBeenCalledTimes(1)
    })
    await laterTasks()
    expect(settled).toBe(false)
    release(OK)
    expect(await running).toBe(true)

    flush.mockResolvedValueOnce({ ok: false, code: 'storage-unavailable' })
    expect(await flushBeforeReload()).toBe(false)
    flush.mockRejectedValueOnce(new Error('idb gone'))
    expect(await flushBeforeReload()).toBe(false)
  })

  it('saveBeforePageLeave with unsaved edits starts the flush', async () => {
    await inEditor()
    edit()
    flush.mockClear()
    saveBeforePageLeave()
    await vi.waitFor(() => {
      expect(flush).toHaveBeenCalledTimes(1)
    })
  })

  it('a flush that throws stops the leave like a failed one', async () => {
    const bookId = await inEditor()
    flush.mockRejectedValueOnce(new Error('idb gone'))
    await leaveEditorForLibrary()
    expect(snap().bookId).toBe(bookId)
    expect(getEditorStatus()).toBe(MESSAGE)
  })
})
