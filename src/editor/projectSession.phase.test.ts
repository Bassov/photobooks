/**
 * craft-session-state step 1: today's session behaviour, recorded before its
 * state moves. Each row runs public `projectSession.ts` entries over memory
 * fakes and records the snapshot tuple after every call; the PBT runs random
 * public-call sequences and checks `checkSessionInvariants` after each one.
 * Later steps must keep this file green with no edits.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import fc from 'fast-check'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryAssetSource } from '../assets'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
  type MemoryLibraryStorage,
  type MemorySessionState,
  type SessionDirectoryHandle,
} from '../project'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
} from './bookStore'
import {
  adoptCurrentBookInLibrary,
  attachLibraryForTests,
  attachMemoryLibraryForTests,
  changeLibraryFolder,
  chooseLibraryFolder,
  configureProjectSession,
  createBookInLibrary,
  createLibrary,
  deleteBookInLibrary,
  duplicateBookInLibrary,
  enterUnsupportedSurface,
  flushBeforeReload,
  getOpenLibrary,
  getOpenLibraryHandle,
  getProjectSessionSnapshot,
  holdExternalBookLockForTests,
  isLibraryBacked,
  leaveEditorForLibrary,
  listLibraryBooks,
  loadLibraryBook,
  openBookFromHome,
  openBookFromLibrary,
  openLibrary,
  openSessionOnlyBook,
  regrantLibrary,
  regrantLibraryWithHandleForTests,
  regrantPhotoFolder,
  renameBookInLibrary,
  resetProjectSessionForTests,
  retryLibrary,
  saveBeforePageLeave,
  saveBookNow,
  selectRecentLibrary,
  startSessionEditor,
  tryActivateLibraryBookForTests,
  tryRestore,
} from './projectSession'
import { checkSessionInvariants } from './session/testing/sessionInvariants'

const gates = JSON.parse(
  readFileSync(resolve(process.cwd(), 'quality/gates.json'), 'utf8'),
) as {
  pbt: { seed: number; numRuns: number }
}

type Permission = 'granted' | 'denied' | 'unavailable'

interface World {
  storage: MemoryLibraryStorage
  session: MemorySessionState
  /** Next picker results (front first); empty → `folder`. */
  picks: (SessionDirectoryHandle | null)[]
  permission: Permission
  /** Book ids this world created, in order. */
  books: string[]
  /** Reload: module state resets; storage, session and tab ids survive. */
  reboot: () => void
}

const folder = {
  kind: 'directory',
  name: 'Trip',
} as unknown as SessionDirectoryHandle

/** A remembered folder that is gone (deleted / unplugged). */
const goneFolder = {
  kind: 'directory',
  name: 'Gone',
  values: () => ({
    next: () => Promise.reject(new DOMException('gone', 'NotFoundError')),
  }),
} as unknown as SessionDirectoryHandle

function createTabStorage(): Storage {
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

function createWorld(): World {
  let n = 0
  const tabStorage = createTabStorage()
  const world: World = {
    storage: createMemoryLibraryStorage(),
    session: createMemorySessionState(),
    picks: [],
    permission: 'granted',
    books: [],
    reboot: () => {
      resetBookStore()
      resetProjectSessionForTests()
      configure()
    },
  }
  function configure() {
    configureProjectSession({
      session: world.session,
      createStorage: () => world.storage,
      pickDirectory: () =>
        Promise.resolve(
          (world.picks.length > 0
            ? world.picks.shift()
            : folder) as FileSystemDirectoryHandle | null,
        ),
      requestReadwritePermission: () => Promise.resolve(world.permission),
      storageKey: tabStorage,
      nowId: () => `id-${String(++n)}`,
      autosaveDebounceMs: 60_000,
    })
  }
  configure()
  return world
}

function snap() {
  return getProjectSessionSnapshot()
}

/** The design.md tuple, one line. */
function tuple(): string {
  const s = snap()
  return [
    s.libraryOpen ? 'open' : 'shut',
    `lib=${s.libraryId ?? '-'}`,
    `book=${s.bookId ?? '-'}`,
    s.accessPhase,
    `blocked=${s.blockedBookId ?? '-'}`,
    s.surface,
    s.status.kind,
    `restore=${s.restorePending ? '1' : '0'}`,
    `missing=${s.libraryMissing ? '1' : '0'}`,
  ].join(' ')
}

function outcome(result: unknown): string {
  if (typeof result === 'object' && result !== null && 'ok' in result) {
    return result.ok ? 'ok' : String((result as { code?: unknown }).code)
  }
  if (typeof result === 'boolean') return result ? 'true' : 'false'
  return typeof result === 'string' ? result : '-'
}

async function settleSave() {
  await vi.waitFor(() => {
    expect(snap().saving).toBe(false)
  })
}

function edit() {
  const spreadId = getBookStoreSnapshot().book.spreads[0]?.id
  if (spreadId !== undefined) {
    dispatchBookOp({ type: 'applyTemplate', spreadId, templateId: '2-up' })
  }
}

function failNextSave(w: World) {
  vi.spyOn(w.storage, 'saveBook').mockResolvedValueOnce({
    ok: false,
    code: 'corrupted',
  })
}

async function createBook(w: World, title?: string) {
  const created = await createBookInLibrary(title)
  if (created.ok) w.books.push(created.value.id)
  return created
}

function bookAt(w: World, index: number): string {
  return w.books[index] ?? 'none'
}

const sessionOnlyBook = {
  title: 'Sample',
  trim: { widthMm: 200, heightMm: 200 },
  assets: [],
  rootId: 'sample-root',
  source: createMemoryAssetSource(),
}

// ── arranges ─────────────────────────────────────────────────────────────

/** A library bound in browse mode: library home, no book. */
async function inLibrary() {
  await createLibrary()
}

/** A library with one saved book open in the editor. */
async function inEditor(w: World) {
  await createLibrary()
  await createBook(w, 'One')
  saveBookNow()
  await settleSave()
}

/** A library with one saved book, back on the library home. */
async function bookOnHome(w: World) {
  await inEditor(w)
  await leaveEditorForLibrary()
}

/** A reload after `bookOnHome`: welcome, library + book remembered. */
async function rebootedWithBook(w: World) {
  await inEditor(w)
  w.reboot()
}

/** Restore found no permission: permission-required on welcome. */
async function permissionRequired(w: World) {
  await rebootedWithBook(w)
  w.session.setPermissionRequired(true)
  await tryRestore()
  w.session.setPermissionRequired(false)
}

/** The open book has an unsaved edit and its next save fails. */
async function dirtyEditorSaveFails(w: World) {
  await inEditor(w)
  edit()
  failNextSave(w)
}

// ── rows ─────────────────────────────────────────────────────────────────

type Step = readonly [label: string, run: (w: World) => unknown]

interface Row {
  entry: string
  branch: string
  arrange?: (w: World) => Promise<void>
  steps: readonly Step[]
}

/** `createLibrary` binds the picked folder under the default library id. */
const REMEMBERED_LIBRARY = 'library'

const ROWS: readonly Row[] = [
  // createLibrary / chooseLibraryFolder
  {
    entry: 'createLibrary',
    branch: 'ok',
    steps: [['createLibrary', () => createLibrary()]],
  },
  {
    entry: 'createLibrary',
    branch: 'picker cancel',
    steps: [
      [
        'createLibrary',
        (w) => {
          w.picks.push(null)
          return createLibrary()
        },
      ],
    ],
  },
  {
    entry: 'createLibrary',
    branch: 'permission denied',
    steps: [
      [
        'createLibrary',
        (w) => {
          w.storage.setPermissionRequired(true)
          return createLibrary()
        },
      ],
    ],
  },
  {
    entry: 'createLibrary',
    branch: 'session cannot remember the folder',
    steps: [
      [
        'createLibrary',
        (w) => {
          w.session.setPermissionRequired(true)
          return createLibrary()
        },
      ],
    ],
  },
  {
    entry: 'createLibrary',
    branch: 'flush error',
    arrange: dirtyEditorSaveFails,
    steps: [['createLibrary', () => createLibrary()]],
  },
  {
    entry: 'chooseLibraryFolder',
    branch: 'ok',
    steps: [['chooseLibraryFolder', () => chooseLibraryFolder()]],
  },
  // openLibrary / changeLibraryFolder
  {
    entry: 'openLibrary',
    branch: 'ok',
    arrange: async (w) => {
      await inLibrary()
      w.reboot()
    },
    steps: [['openLibrary', () => openLibrary()]],
  },
  {
    entry: 'openLibrary',
    branch: 'picker cancel',
    steps: [
      [
        'openLibrary',
        (w) => {
          w.picks.push(null)
          return openLibrary()
        },
      ],
    ],
  },
  {
    entry: 'openLibrary',
    branch: 'permission denied',
    steps: [
      [
        'openLibrary',
        (w) => {
          w.storage.setPermissionRequired(true)
          return openLibrary()
        },
      ],
    ],
  },
  {
    entry: 'openLibrary',
    branch: 'flush error',
    arrange: dirtyEditorSaveFails,
    steps: [['openLibrary', () => openLibrary()]],
  },
  {
    entry: 'changeLibraryFolder',
    branch: 'ok (from the editor)',
    arrange: inEditor,
    steps: [['changeLibraryFolder', () => changeLibraryFolder()]],
  },
  // selectRecentLibrary
  {
    entry: 'selectRecentLibrary',
    branch: 'ok',
    arrange: rebootedWithBook,
    steps: [
      ['selectRecentLibrary', () => selectRecentLibrary(REMEMBERED_LIBRARY)],
    ],
  },
  {
    entry: 'selectRecentLibrary',
    branch: 'permission denied',
    arrange: rebootedWithBook,
    steps: [
      [
        'selectRecentLibrary',
        (w) => {
          w.session.setPermissionRequired(true)
          return selectRecentLibrary(REMEMBERED_LIBRARY)
        },
      ],
    ],
  },
  {
    entry: 'selectRecentLibrary',
    branch: 'unknown library',
    steps: [['selectRecentLibrary', () => selectRecentLibrary('nope')]],
  },
  // openBookFromHome / openBookFromLibrary
  {
    entry: 'openBookFromHome',
    branch: 'ok (recent library after reload)',
    arrange: rebootedWithBook,
    steps: [
      [
        'openBookFromHome',
        (w) => openBookFromHome(REMEMBERED_LIBRARY, bookAt(w, 0)),
      ],
    ],
  },
  {
    entry: 'openBookFromHome',
    branch: 'permission denied',
    arrange: rebootedWithBook,
    steps: [
      [
        'openBookFromHome',
        (w) => {
          w.session.setPermissionRequired(true)
          return openBookFromHome(REMEMBERED_LIBRARY, bookAt(w, 0))
        },
      ],
    ],
  },
  {
    entry: 'openBookFromHome',
    branch: 'locked elsewhere',
    arrange: bookOnHome,
    steps: [
      [
        'holdExternalBookLockForTests',
        (w) => holdExternalBookLockForTests(bookAt(w, 0)),
      ],
      [
        'openBookFromHome',
        (w) => openBookFromHome(snap().libraryId ?? '-', bookAt(w, 0)),
      ],
    ],
  },
  {
    entry: 'openBookFromHome',
    branch: 'book not found',
    arrange: bookOnHome,
    steps: [
      [
        'openBookFromHome',
        () => openBookFromHome(snap().libraryId ?? '-', 'missing-book'),
      ],
    ],
  },
  {
    entry: 'openBookFromHome',
    branch: 'unknown library',
    steps: [
      ['openBookFromHome', () => openBookFromHome('nope', 'missing-book')],
    ],
  },
  {
    entry: 'openBookFromLibrary',
    branch: 'ok',
    arrange: bookOnHome,
    steps: [['openBookFromLibrary', (w) => openBookFromLibrary(bookAt(w, 0))]],
  },
  {
    entry: 'openBookFromLibrary',
    branch: 'unsaved edit, next save fails (no flush on this path)',
    arrange: async (w) => {
      await bookOnHome(w)
      await createBook(w, 'Two')
      edit()
      failNextSave(w)
    },
    steps: [['openBookFromLibrary', (w) => openBookFromLibrary(bookAt(w, 0))]],
  },
  // createBookInLibrary / adoptCurrentBookInLibrary
  {
    entry: 'createBookInLibrary',
    branch: 'ok',
    arrange: inLibrary,
    steps: [['createBookInLibrary', (w) => createBook(w)]],
  },
  {
    entry: 'createBookInLibrary',
    branch: 'no library',
    steps: [['createBookInLibrary', (w) => createBook(w)]],
  },
  {
    entry: 'createBookInLibrary',
    branch: 'permission denied',
    arrange: inLibrary,
    steps: [
      [
        'createBookInLibrary',
        (w) => {
          w.storage.setPermissionRequired(true)
          return createBook(w)
        },
      ],
    ],
  },
  {
    entry: 'createBookInLibrary',
    branch: 'unsaved edit, its save fails (the open book stays)',
    arrange: dirtyEditorSaveFails,
    steps: [['createBookInLibrary', (w) => createBook(w)]],
  },
  {
    entry: 'adoptCurrentBookInLibrary',
    branch: 'ok',
    arrange: inLibrary,
    steps: [['adoptCurrentBookInLibrary', () => adoptCurrentBookInLibrary()]],
  },
  {
    entry: 'adoptCurrentBookInLibrary',
    branch: 'no library',
    steps: [['adoptCurrentBookInLibrary', () => adoptCurrentBookInLibrary()]],
  },
  // duplicate / delete / rename
  {
    entry: 'duplicateBookInLibrary',
    branch: 'ok',
    arrange: bookOnHome,
    steps: [
      ['duplicateBookInLibrary', (w) => duplicateBookInLibrary(bookAt(w, 0))],
    ],
  },
  {
    entry: 'duplicateBookInLibrary',
    branch: 'book not found',
    arrange: inLibrary,
    steps: [
      ['duplicateBookInLibrary', () => duplicateBookInLibrary('missing-book')],
    ],
  },
  {
    entry: 'duplicateBookInLibrary',
    branch: 'no library',
    steps: [
      ['duplicateBookInLibrary', () => duplicateBookInLibrary('missing-book')],
    ],
  },
  {
    entry: 'deleteBookInLibrary',
    branch: 'the open book',
    arrange: inEditor,
    steps: [['deleteBookInLibrary', (w) => deleteBookInLibrary(bookAt(w, 0))]],
  },
  {
    entry: 'deleteBookInLibrary',
    branch: 'another book',
    arrange: async (w) => {
      await bookOnHome(w)
      await createBook(w, 'Two')
    },
    steps: [['deleteBookInLibrary', (w) => deleteBookInLibrary(bookAt(w, 0))]],
  },
  {
    entry: 'deleteBookInLibrary',
    branch: 'book not found',
    arrange: inLibrary,
    steps: [['deleteBookInLibrary', () => deleteBookInLibrary('missing-book')]],
  },
  {
    entry: 'deleteBookInLibrary',
    branch: 'no library',
    steps: [['deleteBookInLibrary', () => deleteBookInLibrary('missing-book')]],
  },
  {
    entry: 'renameBookInLibrary',
    branch: 'the open book',
    arrange: inEditor,
    steps: [
      [
        'renameBookInLibrary',
        (w) => renameBookInLibrary(bookAt(w, 0), 'Renamed'),
      ],
    ],
  },
  {
    entry: 'renameBookInLibrary',
    branch: 'a book on the home',
    arrange: bookOnHome,
    steps: [
      [
        'renameBookInLibrary',
        (w) => renameBookInLibrary(bookAt(w, 0), 'Renamed'),
      ],
    ],
  },
  {
    entry: 'renameBookInLibrary',
    branch: 'locked elsewhere',
    arrange: bookOnHome,
    steps: [
      [
        'holdExternalBookLockForTests',
        (w) => holdExternalBookLockForTests(bookAt(w, 0)),
      ],
      [
        'renameBookInLibrary',
        (w) => renameBookInLibrary(bookAt(w, 0), 'Renamed'),
      ],
    ],
  },
  {
    entry: 'renameBookInLibrary',
    branch: 'no library',
    steps: [
      [
        'renameBookInLibrary',
        () => renameBookInLibrary('missing-book', 'Renamed'),
      ],
    ],
  },
  // leaveEditorForLibrary
  {
    entry: 'leaveEditorForLibrary',
    branch: 'ok',
    arrange: inEditor,
    steps: [['leaveEditorForLibrary', () => leaveEditorForLibrary()]],
  },
  {
    entry: 'leaveEditorForLibrary',
    branch: 'flush error',
    arrange: dirtyEditorSaveFails,
    steps: [['leaveEditorForLibrary', () => leaveEditorForLibrary()]],
  },
  {
    entry: 'leaveEditorForLibrary',
    branch: 'session-only book, no library',
    arrange: () => {
      openSessionOnlyBook(sessionOnlyBook)
      return Promise.resolve()
    },
    steps: [['leaveEditorForLibrary', () => leaveEditorForLibrary()]],
  },
  // tryRestore / retryLibrary
  {
    entry: 'tryRestore',
    branch: 'nothing remembered',
    steps: [['tryRestore', () => tryRestore()]],
  },
  {
    entry: 'tryRestore',
    branch: 'ok (book reopened)',
    arrange: rebootedWithBook,
    steps: [['tryRestore', () => tryRestore()]],
  },
  {
    entry: 'tryRestore',
    branch: 'ok (library home, no book)',
    arrange: async (w) => {
      await bookOnHome(w)
      w.reboot()
    },
    steps: [['tryRestore', () => tryRestore()]],
  },
  {
    entry: 'tryRestore',
    branch: 'permission denied',
    arrange: rebootedWithBook,
    steps: [
      [
        'tryRestore',
        (w) => {
          w.session.setPermissionRequired(true)
          return tryRestore()
        },
      ],
    ],
  },
  {
    entry: 'tryRestore',
    branch: 'locked elsewhere',
    arrange: async (w) => {
      await rebootedWithBook(w)
      await holdExternalBookLockForTests(bookAt(w, 0))
    },
    steps: [['tryRestore', () => tryRestore()]],
  },
  {
    entry: 'tryRestore',
    branch: 'folder missing',
    arrange: async (w) => {
      w.picks.push(goneFolder)
      await inEditor(w)
      w.reboot()
    },
    steps: [['tryRestore', () => tryRestore()]],
  },
  {
    entry: 'retryLibrary',
    branch: 'folder still missing',
    arrange: async (w) => {
      w.picks.push(goneFolder)
      await inEditor(w)
      w.reboot()
      await tryRestore()
    },
    steps: [['retryLibrary', () => retryLibrary()]],
  },
  // regrant
  {
    entry: 'regrantLibrary',
    branch: 'ok',
    arrange: permissionRequired,
    steps: [['regrantLibrary', () => regrantLibrary()]],
  },
  {
    entry: 'regrantLibrary',
    branch: 'permission denied',
    arrange: permissionRequired,
    steps: [
      [
        'regrantLibrary',
        (w) => {
          w.permission = 'denied'
          return regrantLibrary()
        },
      ],
    ],
  },
  {
    entry: 'regrantLibrary',
    branch: 'permission unavailable, picker cancel',
    arrange: permissionRequired,
    steps: [
      [
        'regrantLibrary',
        (w) => {
          w.permission = 'unavailable'
          w.picks.push(null)
          return regrantLibrary()
        },
      ],
    ],
  },
  {
    entry: 'regrantLibrary',
    branch: 'nothing remembered',
    steps: [['regrantLibrary', () => regrantLibrary()]],
  },
  {
    entry: 'regrantLibrary',
    branch: 'mid-session (save failed on permission)',
    arrange: async (w) => {
      await inEditor(w)
      edit()
      w.storage.setPermissionRequired(true)
      saveBookNow()
      await settleSave()
      w.storage.setPermissionRequired(false)
    },
    steps: [
      ['regrantLibrary', () => regrantLibrary()],
      ['settle', () => settleSave()],
    ],
  },
  {
    entry: 'regrantLibraryWithHandleForTests',
    branch: 'ok',
    arrange: permissionRequired,
    steps: [
      [
        'regrantLibraryWithHandleForTests',
        () => regrantLibraryWithHandleForTests(folder),
      ],
    ],
  },
  // session-only / unsupported
  {
    entry: 'startSessionEditor',
    branch: 'ok',
    steps: [['startSessionEditor', startSessionEditor]],
  },
  {
    entry: 'openSessionOnlyBook',
    branch: 'ok (library bound)',
    arrange: inLibrary,
    steps: [
      ['openSessionOnlyBook', () => openSessionOnlyBook(sessionOnlyBook)],
    ],
  },
  {
    entry: 'openSessionOnlyBook',
    branch: 'a library book is open',
    arrange: inEditor,
    steps: [
      ['openSessionOnlyBook', () => openSessionOnlyBook(sessionOnlyBook)],
    ],
  },
  {
    entry: 'enterUnsupportedSurface',
    branch: 'ok',
    steps: [['enterUnsupportedSurface', enterUnsupportedSurface]],
  },
  // saves
  {
    entry: 'saveBookNow',
    branch: 'ok',
    arrange: async (w) => {
      await inEditor(w)
      edit()
    },
    steps: [
      ['saveBookNow', saveBookNow],
      ['settle', () => settleSave()],
    ],
  },
  {
    entry: 'saveBookNow',
    branch: 'no library',
    steps: [['saveBookNow', saveBookNow]],
  },
  {
    entry: 'saveBookNow',
    branch: 'locked elsewhere (storage)',
    arrange: async (w) => {
      await inEditor(w)
      edit()
      w.storage.setLockedElsewhere(true)
    },
    steps: [
      ['saveBookNow', saveBookNow],
      ['settle', () => settleSave()],
    ],
  },
  {
    entry: 'flushBeforeReload',
    branch: 'ok',
    arrange: async (w) => {
      await inEditor(w)
      edit()
    },
    steps: [['flushBeforeReload', () => flushBeforeReload()]],
  },
  {
    entry: 'flushBeforeReload',
    branch: 'flush error',
    arrange: dirtyEditorSaveFails,
    steps: [['flushBeforeReload', () => flushBeforeReload()]],
  },
  {
    entry: 'flushBeforeReload',
    branch: 'no library',
    steps: [['flushBeforeReload', () => flushBeforeReload()]],
  },
  {
    entry: 'saveBeforePageLeave',
    branch: 'dirty book',
    arrange: async (w) => {
      await inEditor(w)
      edit()
    },
    steps: [['saveBeforePageLeave', () => saveBeforePageLeave()]],
  },
  // folder missing on the home
  {
    entry: 'listLibraryBooks',
    branch: 'folder missing',
    arrange: async (w) => {
      await attachLibraryForTests({
        storage: w.storage,
        session: w.session,
        handle: goneFolder,
        mode: 'browse',
      })
    },
    steps: [['listLibraryBooks', () => listLibraryBooks()]],
  },
  // read-only entries leave the tuple as it is
  {
    entry: 'read-only entries',
    branch:
      'isLibraryBacked / getOpenLibrary / getOpenLibraryHandle / loadLibraryBook / regrantPhotoFolder',
    arrange: inEditor,
    steps: [
      ['isLibraryBacked', () => isLibraryBacked()],
      [
        'getOpenLibrary',
        () => (getOpenLibrary() === null ? 'null' : 'library'),
      ],
      [
        'getOpenLibraryHandle',
        async () =>
          (await getOpenLibraryHandle()) === null ? 'null' : 'handle',
      ],
      ['loadLibraryBook', (w) => loadLibraryBook(bookAt(w, 0))],
      ['regrantPhotoFolder', () => regrantPhotoFolder()],
    ],
  },
  // test seams (e2e / unit only)
  {
    entry: 'attachLibraryForTests',
    branch: 'adopt (default)',
    steps: [
      [
        'attachLibraryForTests',
        (w) =>
          attachLibraryForTests({ storage: w.storage, session: w.session }),
      ],
    ],
  },
  {
    entry: 'attachMemoryLibraryForTests',
    branch: 'ok',
    steps: [
      ['attachMemoryLibraryForTests', () => attachMemoryLibraryForTests()],
    ],
  },
  {
    entry: 'tryActivateLibraryBookForTests',
    branch: 'locked elsewhere',
    arrange: bookOnHome,
    steps: [
      [
        'holdExternalBookLockForTests',
        (w) => holdExternalBookLockForTests(bookAt(w, 0)),
      ],
      [
        'tryActivateLibraryBookForTests',
        (w) => tryActivateLibraryBookForTests(bookAt(w, 0)),
      ],
      ['createBookInLibrary', (w) => createBook(w)],
    ],
  },
  {
    entry: 'tryActivateLibraryBookForTests',
    branch: 'no library',
    steps: [
      [
        'tryActivateLibraryBookForTests',
        () => tryActivateLibraryBookForTests('missing-book'),
      ],
    ],
  },
]

// ── today's tuples ───────────────────────────────────────────────────────
// `<step> → <result> | <libraryOpen> lib=<libraryId> book=<bookId>
// <accessPhase> blocked=<blockedBookId> <surface> <status.kind>
// restore=<restorePending> missing=<libraryMissing>`, one line per call.

const LIB = 'open lib=library'
const EDITOR_OPEN = `${LIB} book=id-1 idle blocked=- editor open restore=0 missing=0`
const HOME_IDLE = `${LIB} book=- idle blocked=- library idle restore=0 missing=0`
const HOME_OPEN = `${LIB} book=- idle blocked=- library open restore=0 missing=0`
const HOME_ERROR = `${LIB} book=- idle blocked=- library error restore=0 missing=0`
const EDITOR_ERROR = `${LIB} book=id-1 idle blocked=- editor error restore=0 missing=0`
const WELCOME_IDLE =
  'shut lib=- book=- idle blocked=- welcome idle restore=0 missing=0'
const WELCOME_ERROR =
  'shut lib=- book=- idle blocked=- welcome error restore=0 missing=0'
const RECALL_DENIED =
  'shut lib=- book=- permission-required blocked=- welcome error restore=0 missing=0'
const REGRANT_PENDING =
  'shut lib=library book=- permission-required blocked=- welcome error restore=0 missing=0'
const REMEMBERED_MISSING =
  'shut lib=library book=- idle blocked=- welcome idle restore=0 missing=1'
const ADOPTED = `${LIB} book=session-book idle blocked=- editor open restore=0 missing=0`

const EXPECTED: Readonly<Record<string, readonly string[]>> = {
  'createLibrary: ok': [`createLibrary → ok | ${HOME_OPEN}`],
  'createLibrary: picker cancel': [
    `createLibrary → not-found | ${WELCOME_IDLE}`,
  ],
  'createLibrary: permission denied': [
    `createLibrary → permission-required | ${WELCOME_ERROR}`,
  ],
  // Bound, then rolled back: surface 'library' with no library id.
  'createLibrary: session cannot remember the folder': [
    'createLibrary → permission-required | shut lib=- book=- idle blocked=- library error restore=0 missing=0',
  ],
  'createLibrary: flush error': [`createLibrary → not-found | ${EDITOR_ERROR}`],
  'chooseLibraryFolder: ok': [`chooseLibraryFolder → ok | ${HOME_OPEN}`],
  'openLibrary: ok': [`openLibrary → ok | ${HOME_OPEN}`],
  'openLibrary: picker cancel': [`openLibrary → not-found | ${WELCOME_IDLE}`],
  'openLibrary: permission denied': [
    `openLibrary → permission-required | ${WELCOME_ERROR}`,
  ],
  'openLibrary: flush error': [`openLibrary → not-found | ${EDITOR_ERROR}`],
  'changeLibraryFolder: ok (from the editor)': [
    `changeLibraryFolder → ok | ${HOME_OPEN}`,
  ],
  // Lists the recent library's books; binds nothing.
  'selectRecentLibrary: ok': [`selectRecentLibrary → ok | ${WELCOME_IDLE}`],
  'selectRecentLibrary: permission denied': [
    `selectRecentLibrary → permission-required | ${RECALL_DENIED}`,
  ],
  'selectRecentLibrary: unknown library': [
    `selectRecentLibrary → not-found | ${WELCOME_IDLE}`,
  ],
  'openBookFromHome: ok (recent library after reload)': [
    `openBookFromHome → ok | ${EDITOR_OPEN}`,
  ],
  'openBookFromHome: permission denied': [
    `openBookFromHome → permission-required | ${RECALL_DENIED}`,
  ],
  'openBookFromHome: locked elsewhere': [
    `holdExternalBookLockForTests → ok | ${HOME_IDLE}`,
    `openBookFromHome → locked-elsewhere | ${HOME_OPEN}`,
  ],
  'openBookFromHome: book not found': [
    `openBookFromHome → not-found | ${HOME_ERROR}`,
  ],
  'openBookFromHome: unknown library': [
    `openBookFromHome → not-found | ${WELCOME_IDLE}`,
  ],
  'openBookFromLibrary: ok': [`openBookFromLibrary → ok | ${EDITOR_OPEN}`],
  'openBookFromLibrary: unsaved edit, next save fails (no flush on this path)':
    [`openBookFromLibrary → ok | ${EDITOR_OPEN}`],
  'createBookInLibrary: ok': [`createBookInLibrary → ok | ${EDITOR_OPEN}`],
  'createBookInLibrary: no library': [
    `createBookInLibrary → not-found | ${WELCOME_ERROR}`,
  ],
  'createBookInLibrary: permission denied': [
    `createBookInLibrary → permission-required | ${HOME_ERROR}`,
  ],
  // last-edits-reach-the-disk: the open book is saved first; a failed save keeps it.
  'createBookInLibrary: unsaved edit, its save fails (the open book stays)': [
    `createBookInLibrary → not-found | ${EDITOR_ERROR}`,
  ],
  // Book adopted and open, surface stays 'library'.
  'adoptCurrentBookInLibrary: ok': [
    `adoptCurrentBookInLibrary → ok | ${LIB} book=session-book idle blocked=- library open restore=0 missing=0`,
  ],
  'adoptCurrentBookInLibrary: no library': [
    `adoptCurrentBookInLibrary → not-found | ${WELCOME_ERROR}`,
  ],
  'duplicateBookInLibrary: ok': [`duplicateBookInLibrary → ok | ${HOME_IDLE}`],
  'duplicateBookInLibrary: book not found': [
    `duplicateBookInLibrary → not-found | ${HOME_ERROR}`,
  ],
  'duplicateBookInLibrary: no library': [
    `duplicateBookInLibrary → not-found | ${WELCOME_ERROR}`,
  ],
  // bookId cleared; surface 'editor' and status 'open' (with the deleted id) stay.
  'deleteBookInLibrary: the open book': [
    `deleteBookInLibrary → ok | ${LIB} book=- idle blocked=- editor open restore=0 missing=0`,
  ],
  'deleteBookInLibrary: another book': [
    `deleteBookInLibrary → ok | ${LIB} book=id-3 idle blocked=- editor open restore=0 missing=0`,
  ],
  'deleteBookInLibrary: book not found': [
    `deleteBookInLibrary → not-found | ${HOME_ERROR}`,
  ],
  'deleteBookInLibrary: no library': [
    `deleteBookInLibrary → not-found | ${WELCOME_ERROR}`,
  ],
  'renameBookInLibrary: the open book': [
    `renameBookInLibrary → ok | ${EDITOR_OPEN}`,
  ],
  'renameBookInLibrary: a book on the home': [
    `renameBookInLibrary → ok | ${HOME_IDLE}`,
  ],
  'renameBookInLibrary: locked elsewhere': [
    `holdExternalBookLockForTests → ok | ${HOME_IDLE}`,
    `renameBookInLibrary → locked-elsewhere | ${HOME_ERROR}`,
  ],
  'renameBookInLibrary: no library': [
    `renameBookInLibrary → not-found | ${WELCOME_ERROR}`,
  ],
  'leaveEditorForLibrary: ok': [`leaveEditorForLibrary → - | ${HOME_IDLE}`],
  'leaveEditorForLibrary: flush error': [
    `leaveEditorForLibrary → - | ${EDITOR_ERROR}`,
  ],
  'leaveEditorForLibrary: session-only book, no library': [
    `leaveEditorForLibrary → - | ${WELCOME_IDLE}`,
  ],
  'tryRestore: nothing remembered': [`tryRestore → ok | ${WELCOME_IDLE}`],
  'tryRestore: ok (book reopened)': [`tryRestore → ok | ${EDITOR_OPEN}`],
  'tryRestore: ok (library home, no book)': [`tryRestore → ok | ${HOME_IDLE}`],
  'tryRestore: permission denied': [`tryRestore → ok | ${REGRANT_PENDING}`],
  'tryRestore: locked elsewhere': [
    `tryRestore → locked-elsewhere | ${LIB} book=- locked-elsewhere blocked=id-1 editor idle restore=0 missing=0`,
  ],
  'tryRestore: folder missing': [`tryRestore → ok | ${REMEMBERED_MISSING}`],
  'retryLibrary: folder still missing': [
    `retryLibrary → ok | ${REMEMBERED_MISSING}`,
  ],
  'regrantLibrary: ok': [`regrantLibrary → ok | ${EDITOR_OPEN}`],
  'regrantLibrary: permission denied': [
    `regrantLibrary → permission-required | ${REGRANT_PENDING}`,
  ],
  'regrantLibrary: permission unavailable, picker cancel': [
    `regrantLibrary → not-found | ${REGRANT_PENDING}`,
  ],
  // Nothing pending: the picker binds a library and adopts the current book.
  'regrantLibrary: nothing remembered': [`regrantLibrary → ok | ${ADOPTED}`],
  'regrantLibrary: mid-session (save failed on permission)': [
    `regrantLibrary → ok | ${EDITOR_OPEN}`,
    `settle → - | ${EDITOR_OPEN}`,
  ],
  'regrantLibraryWithHandleForTests: ok': [
    `regrantLibraryWithHandleForTests → ok | ${EDITOR_OPEN}`,
  ],
  'startSessionEditor: ok': [
    'startSessionEditor → - | shut lib=- book=- idle blocked=- editor idle restore=0 missing=0',
  ],
  'openSessionOnlyBook: ok (library bound)': [
    `openSessionOnlyBook → ok | ${LIB} book=- idle blocked=- editor open restore=0 missing=0`,
  ],
  'openSessionOnlyBook: a library book is open': [
    `openSessionOnlyBook → book-open | ${EDITOR_OPEN}`,
  ],
  'enterUnsupportedSurface: ok': [
    'enterUnsupportedSurface → - | shut lib=- book=- idle blocked=- unsupported idle restore=0 missing=0',
  ],
  'saveBookNow: ok': [
    `saveBookNow → - | ${EDITOR_OPEN}`,
    `settle → - | ${EDITOR_OPEN}`,
  ],
  'saveBookNow: no library': [`saveBookNow → - | ${WELCOME_ERROR}`],
  'saveBookNow: locked elsewhere (storage)': [
    `saveBookNow → - | ${EDITOR_OPEN}`,
    `settle → - | ${EDITOR_ERROR}`,
  ],
  'flushBeforeReload: ok': [`flushBeforeReload → true | ${EDITOR_OPEN}`],
  'flushBeforeReload: flush error': [
    `flushBeforeReload → false | ${EDITOR_ERROR}`,
  ],
  'flushBeforeReload: no library': [
    `flushBeforeReload → false | ${WELCOME_IDLE}`,
  ],
  'saveBeforePageLeave: dirty book': [
    `saveBeforePageLeave → true | ${EDITOR_OPEN}`,
  ],
  'listLibraryBooks: folder missing': [
    `listLibraryBooks → ok | ${LIB} book=- idle blocked=- library open restore=0 missing=1`,
  ],
  'read-only entries: isLibraryBacked / getOpenLibrary / getOpenLibraryHandle / loadLibraryBook / regrantPhotoFolder':
    [
      `isLibraryBacked → true | ${EDITOR_OPEN}`,
      `getOpenLibrary → library | ${EDITOR_OPEN}`,
      `getOpenLibraryHandle → handle | ${EDITOR_OPEN}`,
      `loadLibraryBook → ok | ${EDITOR_OPEN}`,
      `regrantPhotoFolder → missing | ${EDITOR_OPEN}`,
    ],
  'attachLibraryForTests: adopt (default)': [
    `attachLibraryForTests → ok | ${ADOPTED}`,
  ],
  'attachMemoryLibraryForTests: ok': [
    `attachMemoryLibraryForTests → ok | ${ADOPTED}`,
  ],
  'tryActivateLibraryBookForTests: locked elsewhere': [
    `holdExternalBookLockForTests → ok | ${HOME_IDLE}`,
    `tryActivateLibraryBookForTests → locked-elsewhere | ${LIB} book=- locked-elsewhere blocked=id-1 library idle restore=0 missing=0`,
    `createBookInLibrary → ok | ${LIB} book=id-3 idle blocked=- editor open restore=0 missing=0`,
  ],
  'tryActivateLibraryBookForTests: no library': [
    `tryActivateLibraryBookForTests → not-found | ${WELCOME_IDLE}`,
  ],
}

async function record(w: World, steps: readonly Step[]): Promise<string[]> {
  const log: string[] = []
  for (const [label, run] of steps) {
    const result = await run(w)
    log.push(`${label} → ${outcome(result)} | ${tuple()}`)
    expect(checkSessionInvariants(snap()), `${label}: ${tuple()}`).toEqual([])
  }
  return log
}

function cleanUp() {
  vi.restoreAllMocks()
  resetBookStore()
  resetProjectSessionForTests()
}

describe('projectSession phase tuples (craft-session-state step 1)', () => {
  beforeEach(cleanUp)
  afterEach(cleanUp)

  it('has one expected tuple list per row', () => {
    const names = ROWS.map((row) => `${row.entry}: ${row.branch}`)
    expect(new Set(names).size).toBe(names.length)
    expect([...names].sort()).toEqual(Object.keys(EXPECTED).sort())
  })

  it.each(ROWS.map((row) => [`${row.entry}: ${row.branch}`, row] as const))(
    '%s',
    async (name, row) => {
      const w = createWorld()
      await row.arrange?.(w)
      expect(checkSessionInvariants(snap()), `arrange: ${tuple()}`).toEqual([])
      expect(await record(w, row.steps)).toEqual(EXPECTED[name])
    },
  )
})

// ── PBT ──────────────────────────────────────────────────────────────────

const COMMANDS: readonly Step[] = [
  ['createLibrary', () => createLibrary()],
  [
    'createLibrary (cancel)',
    (w) => {
      w.picks.push(null)
      return createLibrary()
    },
  ],
  ['openLibrary', () => openLibrary()],
  [
    'selectRecentLibrary',
    () => selectRecentLibrary(snap().preferredLibraryId ?? 'library'),
  ],
  ['createBookInLibrary', (w) => createBook(w)],
  ['adoptCurrentBookInLibrary', () => adoptCurrentBookInLibrary()],
  ['openBookFromLibrary', (w) => openBookFromLibrary(bookAt(w, 0))],
  [
    'openBookFromHome',
    (w) =>
      openBookFromHome(
        snap().preferredLibraryId ?? 'library',
        bookAt(w, w.books.length - 1),
      ),
  ],
  ['duplicateBookInLibrary', (w) => duplicateBookInLibrary(bookAt(w, 0))],
  [
    'deleteBookInLibrary',
    (w) => deleteBookInLibrary(bookAt(w, w.books.length - 1)),
  ],
  ['renameBookInLibrary', (w) => renameBookInLibrary(bookAt(w, 0), 'Renamed')],
  ['leaveEditorForLibrary', () => leaveEditorForLibrary()],
  ['regrantLibrary', () => regrantLibrary()],
  [
    'reload + tryRestore',
    (w) => {
      w.reboot()
      return tryRestore()
    },
  ],
  ['retryLibrary', () => retryLibrary()],
  ['startSessionEditor', startSessionEditor],
  ['openSessionOnlyBook', () => openSessionOnlyBook(sessionOnlyBook)],
  ['enterUnsupportedSurface', enterUnsupportedSurface],
  [
    'edit + saveBookNow',
    async () => {
      edit()
      saveBookNow()
      await settleSave()
    },
  ],
  [
    'edit + failing save',
    (w) => {
      edit()
      failNextSave(w)
    },
  ],
  ['flushBeforeReload', () => flushBeforeReload()],
  [
    'holdExternalBookLockForTests',
    (w) => holdExternalBookLockForTests(bookAt(w, 0)),
  ],
  [
    'toggle session permission',
    (w) => {
      w.permission = w.permission === 'granted' ? 'denied' : 'granted'
      w.session.setPermissionRequired(w.permission === 'denied')
    },
  ],
  [
    'next pick: missing folder',
    (w) => {
      w.picks.push(goneFolder)
    },
  ],
]

describe('projectSession invariants over random public-call sequences', () => {
  beforeEach(cleanUp)
  afterEach(cleanUp)

  it('every snapshot after every call passes checkSessionInvariants', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom(...COMMANDS), { minLength: 1, maxLength: 10 }),
        async (sequence) => {
          cleanUp()
          const w = createWorld()
          const trail: string[] = []
          for (const [label, run] of sequence) {
            await run(w)
            trail.push(`${label} | ${tuple()}`)
            expect(checkSessionInvariants(snap()), trail.join('\n')).toEqual([])
          }
        },
      ),
      { seed: gates.pbt.seed, numRuns: Math.max(100, gates.pbt.numRuns) },
    )
  }, 120_000)
})
