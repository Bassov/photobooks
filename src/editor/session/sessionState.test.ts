/**
 * craft-session-state step 2: the pure `EditorSessionState`. One case per
 * transition row of design.md, every snapshot tuple step 1 recorded, and a
 * PBT that any reachable state's snapshot passes `checkSessionInvariants`.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { assertProperty } from '../../testFixtures/assertProperty.test-helpers'
import { createMemoryLibraryStorage } from '../../project'
import type { SavePhase } from './autosaveController'
import {
  INITIAL_SESSION_UI,
  accessRequired,
  bookBlocked,
  bookDeleted,
  bookLeft,
  bookOpened,
  boundLibraryOf,
  labelResolved,
  leavingBook,
  libraryBindFailed,
  libraryBound,
  libraryFound,
  libraryMissing,
  libraryReleased,
  regranted,
  reset,
  restoreSettled,
  sessionOnlyOpened,
  toSnapshot,
  unsupported,
  type BookView,
  type BoundLibrary,
  type EditorSessionState,
  type HomeView,
  type LibraryView,
  type OpenBook,
  type ProjectSessionStatus,
  type RememberedLibrary,
  type SessionUi,
  type SettledState,
} from './sessionState'
import {
  accessForced,
  bookClosed,
  bookCreated,
  bookLeftToLibrary,
  editorEntered,
  libraryKept,
  libraryLabelRead,
  librarySeeded,
  recentsBumped,
  snapshotPatched,
  surfaceForced,
  unsupportedEntered,
} from './sessionState'
import { checkSessionInvariants } from './testing/sessionInvariants'

const gates = JSON.parse(
  readFileSync(resolve(process.cwd(), 'quality/gates.json'), 'utf8'),
) as { pbt: { seed: number; numRuns: number } }

function lib(id = 'library', label: string | null = null): BoundLibrary {
  return { id, storage: createMemoryLibraryStorage(), label, missing: false }
}

function book(id: string): OpenBook {
  return { id, lock: { release: () => Promise.resolve() } }
}

function remembered(
  id: string,
  missing = false,
  label: string | null = null,
): RememberedLibrary {
  return { id, label, missing }
}

const IDLE: ProjectSessionStatus = { kind: 'idle' }
const ERROR: ProjectSessionStatus = {
  kind: 'error',
  code: 'permission-required',
  action: 'open library',
}
function open(libraryId: string, bookId: string | null): ProjectSessionStatus {
  return { kind: 'open', libraryId, bookId }
}

/** Step 1's tuple format (`projectSession.phase.test.ts` `tuple()`). */
function tuple(
  state: EditorSessionState,
  status: ProjectSessionStatus = IDLE,
): string {
  const s = toSnapshot(state, { ...INITIAL_SESSION_UI, status }, 'idle')
  return [
    s.libraryOpen ? 'open' : 'shut',
    `lib=${s.libraryId ?? '-'}`,
    `book=${s.bookId ?? '-'}`,
    s.accessPhase,
    `blocked=${s.blockedBookId ?? '-'}`,
    s.surface,
    s.status.kind,
    s.restorePending ? 'restore=1' : 'restore=0',
    s.libraryMissing ? 'missing=1' : 'missing=0',
  ].join(' ')
}

const L = lib()
const BOOK = book('id-1')
const LIBRARY: EditorSessionState = {
  phase: 'library',
  library: L,
  view: 'library',
}
const BOOK_OPEN: EditorSessionState = {
  phase: 'book-open',
  library: L,
  book: BOOK,
  view: 'editor',
}
const BOOK_BLOCKED: EditorSessionState = {
  phase: 'book-blocked',
  library: L,
  blockedBookId: 'id-1',
  view: 'editor',
}
const WELCOME: EditorSessionState = reset('no-library')
const ACCESS: EditorSessionState = {
  phase: 'access-required',
  libraryId: 'library',
  bookId: null,
  library: null,
}
const SWITCHING: EditorSessionState = {
  phase: 'switching',
  library: L,
  from: BOOK,
}
const SESSION_ONLY: EditorSessionState = {
  phase: 'session-only',
  library: null,
}
const RESTORING: EditorSessionState = reset('restoring')
const UNSUPPORTED: EditorSessionState = unsupported()

const ALL: readonly EditorSessionState[] = [
  RESTORING,
  UNSUPPORTED,
  WELCOME,
  ACCESS,
  LIBRARY,
  BOOK_BLOCKED,
  BOOK_OPEN,
  SESSION_ONLY,
  SWITCHING,
]

/** Phases a transition leaves unchanged, by object identity. */
function expectUnchangedOn(
  phases: readonly EditorSessionState['phase'][],
  apply: (state: EditorSessionState) => EditorSessionState,
): void {
  for (const state of ALL.filter((s) => phases.includes(s.phase))) {
    expect(apply(state), state.phase).toBe(state)
  }
}

describe('EditorSessionState transitions (design.md rows)', () => {
  it('restoreSettled: restoring / no-library → the settled state', () => {
    const settled: SettledState = {
      phase: 'book-open',
      library: L,
      book: BOOK,
      view: 'editor',
    }
    expect(restoreSettled(RESTORING, settled)).toBe(settled)
    expect(restoreSettled(WELCOME, settled)).toBe(settled)
    expectUnchangedOn(
      [
        'unsupported',
        'access-required',
        'library',
        'book-blocked',
        'book-open',
        'session-only',
        'switching',
      ],
      (s) => restoreSettled(s, settled),
    )
  })

  it('unsupported: any → unsupported', () => {
    expect(unsupported()).toEqual({ phase: 'unsupported' })
    expect(tuple(unsupported())).toBe(
      'shut lib=- book=- idle blocked=- unsupported idle restore=0 missing=0',
    )
  })

  it('libraryBound: no-library / library / access-required / session-only → library', () => {
    const next = lib('lib-2')
    for (const from of [WELCOME, LIBRARY, ACCESS, SESSION_ONLY]) {
      expect(libraryBound(from, next, 'library'), from.phase).toEqual({
        phase: 'library',
        library: next,
        view: 'library',
      })
    }
    expect(libraryBound(WELCOME, next, 'editor')).toMatchObject({
      view: 'editor',
    })
    expectUnchangedOn(
      ['restoring', 'unsupported', 'book-blocked', 'book-open', 'switching'],
      (s) => libraryBound(s, next, 'library'),
    )
  })

  it('libraryBindFailed: → no-library (rollback), keeping the surface', () => {
    for (const from of ALL.filter((s) => s.phase !== 'unsupported')) {
      expect(libraryBindFailed(from, 'library'), from.phase).toEqual({
        phase: 'no-library',
        remembered: null,
        view: 'library',
      })
    }
    expect(tuple(libraryBindFailed(LIBRARY, 'library'), ERROR)).toBe(
      'shut lib=- book=- idle blocked=- library error restore=0 missing=0',
    )
    expect(libraryBindFailed(UNSUPPORTED, 'welcome')).toBe(UNSUPPORTED)
  })

  it('libraryReleased: any with a bound library → no-library', () => {
    for (const from of [LIBRARY, BOOK_OPEN, BOOK_BLOCKED, SWITCHING]) {
      expect(libraryReleased(from), from.phase).toEqual({
        phase: 'no-library',
        remembered: null,
        view: 'welcome',
      })
    }
    expectUnchangedOn(
      [
        'restoring',
        'unsupported',
        'no-library',
        'access-required',
        'session-only',
      ],
      libraryReleased,
    )
  })

  it('accessRequired: no-library / library / session-only / restoring → access-required', () => {
    expect(accessRequired(WELCOME, null, null)).toEqual({
      phase: 'access-required',
      libraryId: null,
      bookId: null,
      library: null,
    })
    expect(tuple(accessRequired(WELCOME, null, null), ERROR)).toBe(
      'shut lib=- book=- permission-required blocked=- welcome error restore=0 missing=0',
    )
    expect(accessRequired(LIBRARY, 'lib-2', 'id-9')).toEqual({
      phase: 'access-required',
      libraryId: 'lib-2',
      bookId: 'id-9',
      library: L,
    })
    for (const from of [RESTORING, SESSION_ONLY, ACCESS]) {
      expect(accessRequired(from, 'library', null).phase, from.phase).toBe(
        'access-required',
      )
    }
    expectUnchangedOn(
      ['unsupported', 'book-blocked', 'book-open', 'switching'],
      (s) => accessRequired(s, 'library', null),
    )
  })

  it('regranted: access-required → library', () => {
    expect(regranted(ACCESS, L, 'library')).toEqual(LIBRARY)
    expectUnchangedOn(
      [
        'restoring',
        'unsupported',
        'no-library',
        'library',
        'book-blocked',
        'book-open',
        'session-only',
        'switching',
      ],
      (s) => regranted(s, L, 'library'),
    )
  })

  it('bookOpened: library / switching / book-open / book-blocked → book-open', () => {
    const next = book('id-2')
    for (const from of [LIBRARY, SWITCHING, BOOK_OPEN, BOOK_BLOCKED]) {
      expect(bookOpened(from, next, 'editor'), from.phase).toEqual({
        phase: 'book-open',
        library: L,
        book: next,
        view: 'editor',
      })
    }
    const adopted = bookOpened(
      { phase: 'session-only', library: L },
      book('session-book'),
      'library',
    )
    expect(tuple(adopted, open('library', 'session-book'))).toBe(
      'open lib=library book=session-book idle blocked=- library open restore=0 missing=0',
    )
    expectUnchangedOn(
      [
        'restoring',
        'unsupported',
        'no-library',
        'access-required',
        'session-only',
      ],
      (s) => bookOpened(s, next, 'editor'),
    )
    expect(bookOpened({ ...ACCESS, library: L }, next, 'editor').phase).toBe(
      'access-required',
    )
  })

  it('bookBlocked: library / switching / book-open → book-blocked', () => {
    for (const from of [LIBRARY, SWITCHING, BOOK_OPEN, BOOK_BLOCKED]) {
      expect(bookBlocked(from, 'id-1', 'library'), from.phase).toEqual({
        phase: 'book-blocked',
        library: L,
        blockedBookId: 'id-1',
        view: 'library',
      })
    }
    expect(
      bookBlocked({ ...SWITCHING, library: null }, 'id-1', 'editor'),
    ).toEqual({ ...SWITCHING, library: null })
    expectUnchangedOn(
      [
        'restoring',
        'unsupported',
        'no-library',
        'access-required',
        'session-only',
      ],
      (s) => bookBlocked(s, 'id-1', 'editor'),
    )
  })

  it('leavingBook / bookLeft: book-open → switching → library', () => {
    const switching = leavingBook(BOOK_OPEN)
    expect(switching).toEqual(SWITCHING)
    expect(tuple(switching, open('library', 'id-1'))).toBe(
      'open lib=library book=id-1 idle blocked=- editor open restore=0 missing=0',
    )
    expect(bookLeft(switching)).toEqual(LIBRARY)
    expectUnchangedOn(
      ALL.filter((s) => s.phase !== 'book-open').map((s) => s.phase),
      leavingBook,
    )
    expectUnchangedOn(
      ALL.filter((s) => s.phase !== 'switching').map((s) => s.phase),
      bookLeft,
    )
    const unbound: EditorSessionState = { ...SWITCHING, library: null }
    expect(bookLeft(unbound)).toBe(unbound)
  })

  it('bookDeleted: book-open(id) → library on the same surface; else unchanged', () => {
    const deleted = bookDeleted(BOOK_OPEN, 'id-1')
    expect(deleted).toEqual({ phase: 'library', library: L, view: 'editor' })
    expect(tuple(deleted, open('library', null))).toBe(
      'open lib=library book=- idle blocked=- editor open restore=0 missing=0',
    )
    expect(bookDeleted(BOOK_OPEN, 'id-2')).toBe(BOOK_OPEN)
    expectUnchangedOn(
      ALL.filter((s) => s.phase !== 'book-open').map((s) => s.phase),
      (s) => bookDeleted(s, 'id-1'),
    )
  })

  it('libraryMissing / libraryFound: flips `missing` on the bound or remembered library', () => {
    const missing = libraryMissing(LIBRARY)
    expect(boundLibraryOf(missing)?.missing).toBe(true)
    expect(missing.phase).toBe('library')
    expect(libraryFound(missing)).toEqual(LIBRARY)

    const home: EditorSessionState = {
      phase: 'no-library',
      remembered: remembered('library'),
      view: 'welcome',
    }
    const homeMissing = libraryMissing(home)
    expect(tuple(homeMissing)).toBe(
      'shut lib=library book=- idle blocked=- welcome idle restore=0 missing=1',
    )
    expect(libraryFound(homeMissing)).toEqual(home)

    expectUnchangedOn(
      ['restoring', 'unsupported', 'no-library'],
      libraryMissing,
    )
    expectUnchangedOn(['restoring', 'unsupported', 'no-library'], libraryFound)
  })

  it('labelResolved: any with library `id` → same, new label', () => {
    const labelled = labelResolved(BOOK_OPEN, 'library', 'Trips')
    expect(boundLibraryOf(labelled)?.label).toBe('Trips')
    expect(labelled).toMatchObject({ phase: 'book-open', book: BOOK })
    expect(labelResolved(BOOK_OPEN, 'other', 'Trips')).toBe(BOOK_OPEN)

    const home: EditorSessionState = {
      phase: 'no-library',
      remembered: remembered('library'),
      view: 'welcome',
    }
    const homeLabelled = labelResolved(home, 'library', 'Trips')
    expect(
      toSnapshot(homeLabelled, INITIAL_SESSION_UI, 'idle').libraryLabel,
    ).toBe('Trips')
    expect(labelResolved(home, 'other', 'Trips')).toBe(home)
    expect(labelResolved(WELCOME, 'library', 'Trips')).toBe(WELCOME)
    expectUnchangedOn(['restoring', 'unsupported'], (s) =>
      labelResolved(s, 'library', 'Trips'),
    )
  })

  it('sessionOnlyOpened: no-library / library → session-only', () => {
    expect(sessionOnlyOpened(WELCOME)).toEqual(SESSION_ONLY)
    expect(tuple(sessionOnlyOpened(WELCOME))).toBe(
      'shut lib=- book=- idle blocked=- editor idle restore=0 missing=0',
    )
    expect(tuple(sessionOnlyOpened(LIBRARY), open('library', null))).toBe(
      'open lib=library book=- idle blocked=- editor open restore=0 missing=0',
    )
    for (const from of [RESTORING, SESSION_ONLY]) {
      expect(sessionOnlyOpened(from).phase, from.phase).toBe('session-only')
    }
    expectUnchangedOn(
      [
        'unsupported',
        'access-required',
        'book-blocked',
        'book-open',
        'switching',
      ],
      sessionOnlyOpened,
    )
  })

  it('reset: any → restoring (prod) / no-library (tests)', () => {
    expect(reset('restoring')).toEqual({ phase: 'restoring' })
    expect(tuple(reset('restoring'))).toBe(
      'shut lib=- book=- idle blocked=- welcome idle restore=1 missing=0',
    )
    expect(reset('no-library')).toEqual({
      phase: 'no-library',
      remembered: null,
      view: 'welcome',
    })
  })
})

describe('projectSession path patches (step 6)', () => {
  it('unsupportedEntered: unsupported surface, nothing restoring', () => {
    expect(unsupportedEntered()).toStrictEqual({
      surface: 'unsupported',
      restorePending: false,
    })
  })

  it('editorEntered: the editor surface only', () => {
    expect(editorEntered()).toStrictEqual({ surface: 'editor' })
  })

  it('bookClosed: no book id', () => {
    expect(bookClosed()).toStrictEqual({ bookId: null })
  })

  it('bookCreated: the new book id', () => {
    expect(bookCreated('book-7')).toStrictEqual({ bookId: 'book-7' })
  })

  it('libraryKept: the kept library id only', () => {
    expect(libraryKept('library-2')).toStrictEqual({ libraryId: 'library-2' })
  })

  it('libraryLabelRead: the label, null included', () => {
    expect(libraryLabelRead('Trips')).toStrictEqual({ libraryLabel: 'Trips' })
    expect(libraryLabelRead(null)).toStrictEqual({ libraryLabel: null })
  })

  it('bookLeftToLibrary: library screen with an id, else welcome; recents +1', () => {
    expect(bookLeftToLibrary('library', 4)).toStrictEqual({
      homeError: null,
      surface: 'library',
      recentsRevision: 5,
    })
    expect(bookLeftToLibrary(null, 0)).toStrictEqual({
      homeError: null,
      surface: 'welcome',
      recentsRevision: 1,
    })
  })

  it('recentsBumped: revision + 1', () => {
    expect(recentsBumped(2)).toStrictEqual({ recentsRevision: 3 })
  })

  it('surfaceForced: off the editor nothing restores; editor keeps restore', () => {
    expect(surfaceForced('library')).toStrictEqual({
      surface: 'library',
      restorePending: false,
    })
    expect(surfaceForced('editor')).toStrictEqual({ surface: 'editor' })
  })

  it('accessForced: the access phase only', () => {
    expect(accessForced('locked-elsewhere')).toStrictEqual({
      accessPhase: 'locked-elsewhere',
    })
  })

  it('snapshotPatched: given fields only, in restore/label/error/busy order', () => {
    expect(snapshotPatched({})).toStrictEqual({})
    const all = snapshotPatched({
      actionBusy: false,
      homeError: null,
      libraryLabel: null,
      restorePending: false,
    })
    expect(all).toStrictEqual({
      restorePending: false,
      libraryLabel: null,
      homeError: null,
      actionBusy: false,
    })
    expect(Object.keys(all)).toEqual([
      'restorePending',
      'libraryLabel',
      'homeError',
      'actionBusy',
    ])
    expect(
      snapshotPatched({ homeError: 'Nope', actionBusy: true }),
    ).toStrictEqual({ homeError: 'Nope', actionBusy: true })
  })

  it('librarySeeded: library screen of the seeded library, no book, idle', () => {
    expect(librarySeeded('library', 'Seeded')).toStrictEqual({
      libraryId: 'library',
      libraryLabel: 'Seeded',
      bookId: null,
      surface: 'library',
      accessPhase: 'idle',
    })
  })
})

describe('toSnapshot', () => {
  it('reproduces every tuple step 1 recorded', () => {
    const missingLib = { ...L, missing: true }
    const rows: [EditorSessionState, ProjectSessionStatus, string][] = [
      [
        BOOK_OPEN,
        open('library', 'id-1'),
        'open lib=library book=id-1 idle blocked=- editor open restore=0 missing=0',
      ],
      [
        WELCOME,
        IDLE,
        'shut lib=- book=- idle blocked=- welcome idle restore=0 missing=0',
      ],
      [
        WELCOME,
        ERROR,
        'shut lib=- book=- idle blocked=- welcome error restore=0 missing=0',
      ],
      [
        LIBRARY,
        IDLE,
        'open lib=library book=- idle blocked=- library idle restore=0 missing=0',
      ],
      [
        LIBRARY,
        open('library', null),
        'open lib=library book=- idle blocked=- library open restore=0 missing=0',
      ],
      [
        LIBRARY,
        ERROR,
        'open lib=library book=- idle blocked=- library error restore=0 missing=0',
      ],
      [
        BOOK_OPEN,
        ERROR,
        'open lib=library book=id-1 idle blocked=- editor error restore=0 missing=0',
      ],
      [
        ACCESS,
        ERROR,
        'shut lib=library book=- permission-required blocked=- welcome error restore=0 missing=0',
      ],
      [
        { ...ACCESS, libraryId: null },
        ERROR,
        'shut lib=- book=- permission-required blocked=- welcome error restore=0 missing=0',
      ],
      [
        {
          phase: 'no-library',
          remembered: remembered('library', true),
          view: 'welcome',
        },
        IDLE,
        'shut lib=library book=- idle blocked=- welcome idle restore=0 missing=1',
      ],
      [
        { ...LIBRARY, library: missingLib },
        open('library', null),
        'open lib=library book=- idle blocked=- library open restore=0 missing=1',
      ],
      [
        BOOK_BLOCKED,
        IDLE,
        'open lib=library book=- locked-elsewhere blocked=id-1 editor idle restore=0 missing=0',
      ],
      [
        { ...BOOK_BLOCKED, view: 'library' },
        IDLE,
        'open lib=library book=- locked-elsewhere blocked=id-1 library idle restore=0 missing=0',
      ],
      [
        { ...BOOK_OPEN, view: 'library', book: book('session-book') },
        open('library', 'session-book'),
        'open lib=library book=session-book idle blocked=- library open restore=0 missing=0',
      ],
      [
        { ...LIBRARY, view: 'editor' },
        open('library', null),
        'open lib=library book=- idle blocked=- editor open restore=0 missing=0',
      ],
      [
        { phase: 'session-only', library: L },
        open('library', null),
        'open lib=library book=- idle blocked=- editor open restore=0 missing=0',
      ],
      [
        SESSION_ONLY,
        IDLE,
        'shut lib=- book=- idle blocked=- editor idle restore=0 missing=0',
      ],
      [
        { phase: 'no-library', remembered: null, view: 'library' },
        ERROR,
        'shut lib=- book=- idle blocked=- library error restore=0 missing=0',
      ],
      [
        UNSUPPORTED,
        IDLE,
        'shut lib=- book=- idle blocked=- unsupported idle restore=0 missing=0',
      ],
    ]
    for (const [state, status, expected] of rows) {
      expect(tuple(state, status)).toBe(expected)
    }
  })

  it('carries the ui record, labels and the save phase', () => {
    const ui: SessionUi = {
      status: IDLE,
      homeError: 'Nope',
      actionBusy: true,
      preferredLibraryId: 'library',
      recentsRevision: 3,
    }
    expect(
      toSnapshot(labelResolved(LIBRARY, 'library', 'Trips'), ui, 'saving'),
    ).toEqual({
      libraryOpen: true,
      bookId: null,
      libraryId: 'library',
      status: IDLE,
      savePhase: 'saving',
      saving: true,
      accessPhase: 'idle',
      blockedBookId: null,
      surface: 'library',
      restorePending: false,
      actionBusy: true,
      recentsRevision: 3,
      homeError: 'Nope',
      preferredLibraryId: 'library',
      libraryLabel: 'Trips',
      libraryMissing: false,
    })
    expect(toSnapshot(LIBRARY, ui, 'pending').saving).toBe(false)
  })

  it('access-required with a bound library shows it open, under its own id', () => {
    const s = toSnapshot(
      {
        ...ACCESS,
        libraryId: null,
        library: { ...lib('lib-2', 'Old'), missing: true },
      },
      INITIAL_SESSION_UI,
      'idle',
    )
    expect(s).toMatchObject({
      libraryOpen: true,
      libraryId: 'lib-2',
      libraryLabel: 'Old',
      libraryMissing: true,
      accessPhase: 'permission-required',
      surface: 'welcome',
    })
  })

  it('switching without a book shows the library surface; unbound shows it shut', () => {
    expect(tuple({ phase: 'switching', library: L, from: null })).toBe(
      'open lib=library book=- idle blocked=- library idle restore=0 missing=0',
    )
    expect(tuple({ phase: 'switching', library: null, from: null })).toBe(
      'shut lib=- book=- idle blocked=- library idle restore=0 missing=0',
    )
  })
})

/**
 * A reachable pair: each command applies one transition plus the status
 * write today's code makes with it (bind → open, failure → error, …).
 */
interface World {
  state: EditorSessionState
  status: ProjectSessionStatus
}

type Command = (world: World) => World

const ID = fc.constantFrom('library', 'lib-2')
const BOOK_ID = fc.constantFrom('id-1', 'id-2')
const HOME_VIEW = fc.constantFrom<HomeView>('welcome', 'library')
const LIBRARY_VIEW = fc.constantFrom<LibraryView>(
  'welcome',
  'library',
  'editor',
)
const BOOK_VIEW = fc.constantFrom<BookView>('library', 'editor')

function openStatus(state: EditorSessionState): ProjectSessionStatus {
  const s = toSnapshot(state, INITIAL_SESSION_UI, 'idle')
  return s.libraryId === null ? IDLE : open(s.libraryId, s.bookId)
}

const SETTLED: fc.Arbitrary<SettledState> = fc.oneof(
  fc.record({
    phase: fc.constant('no-library' as const),
    remembered: fc.option(
      fc.record({ id: ID, label: fc.constant(null), missing: fc.boolean() }),
    ),
    view: fc.constant<HomeView>('welcome'),
  }),
  fc.record({
    phase: fc.constant('access-required' as const),
    libraryId: fc.option(ID),
    bookId: fc.option(BOOK_ID),
    library: fc.constant(null),
  }),
  ID.map((id) => ({
    phase: 'library' as const,
    library: lib(id),
    view: 'library' as const,
  })),
  fc.tuple(ID, BOOK_ID).map(([id, b]) => ({
    phase: 'book-open' as const,
    library: lib(id),
    book: book(b),
    view: 'editor' as const,
  })),
  fc.tuple(ID, BOOK_ID).map(([id, b]) => ({
    phase: 'book-blocked' as const,
    library: lib(id),
    blockedBookId: b,
    view: 'editor' as const,
  })),
)

function settledStatus(state: EditorSessionState): ProjectSessionStatus {
  if (state.phase === 'access-required') return ERROR
  if (state.phase === 'book-blocked') return IDLE
  if (state.phase === 'no-library') return IDLE
  return openStatus(state)
}

/** Keep the status when the open library did not change, else re-derive. */
function keepOrReopen(
  before: World,
  state: EditorSessionState,
): ProjectSessionStatus {
  if (state === before.state) return before.status
  if (before.status.kind !== 'open') return before.status
  return openStatus(state)
}

const COMMAND: fc.Arbitrary<Command> = fc.oneof(
  SETTLED.map((next): Command => (w) => {
    const state = restoreSettled(w.state, next)
    return {
      state,
      status: state === w.state ? w.status : settledStatus(state),
    }
  }),
  fc.constant<Command>(() => ({ state: unsupported(), status: IDLE })),
  fc.tuple(ID, LIBRARY_VIEW).map(([id, view]): Command => (w) => {
    const state = libraryBound(w.state, lib(id), view)
    return { state, status: state === w.state ? w.status : openStatus(state) }
  }),
  HOME_VIEW.map((view): Command => (w) => {
    const state = libraryBindFailed(w.state, view)
    return { state, status: state === w.state ? w.status : ERROR }
  }),
  fc.constant<Command>((w) => {
    const state = libraryReleased(w.state)
    return { state, status: state === w.state ? w.status : IDLE }
  }),
  fc.tuple(fc.option(ID), fc.option(BOOK_ID)).map(([id, b]): Command => (w) => {
    const state = accessRequired(w.state, id, b)
    return { state, status: state === w.state ? w.status : ERROR }
  }),
  fc.tuple(ID, LIBRARY_VIEW).map(([id, view]): Command => (w) => {
    const state = regranted(w.state, lib(id), view)
    return { state, status: state === w.state ? w.status : openStatus(state) }
  }),
  fc.tuple(BOOK_ID, BOOK_VIEW).map(([b, view]): Command => (w) => {
    const state = bookOpened(w.state, book(b), view)
    return { state, status: state === w.state ? w.status : openStatus(state) }
  }),
  fc.tuple(BOOK_ID, BOOK_VIEW).map(([b, view]): Command => (w) => {
    const state = bookBlocked(w.state, b, view)
    return { state, status: state === w.state ? w.status : IDLE }
  }),
  fc.constant<Command>((w) => {
    const state = leavingBook(w.state)
    return { state, status: keepOrReopen(w, state) }
  }),
  fc.constant<Command>((w) => {
    const state = bookLeft(w.state)
    return { state, status: keepOrReopen(w, state) }
  }),
  BOOK_ID.map((b): Command => (w) => {
    const state = bookDeleted(w.state, b)
    return { state, status: keepOrReopen(w, state) }
  }),
  fc.constant<Command>((w) => ({ ...w, state: libraryMissing(w.state) })),
  fc.constant<Command>((w) => ({ ...w, state: libraryFound(w.state) })),
  fc.tuple(ID, fc.option(fc.string())).map(([id, label]): Command => (w) => ({
    ...w,
    state: labelResolved(w.state, id, label),
  })),
  fc.constant<Command>((w) => {
    const state = sessionOnlyOpened(w.state)
    return { state, status: keepOrReopen(w, state) }
  }),
  fc
    .constantFrom<'restoring' | 'no-library'>('restoring', 'no-library')
    .map((to): Command => () => ({ state: reset(to), status: IDLE })),
)

const SAVE_PHASE = fc.constantFrom<SavePhase>(
  'idle',
  'pending',
  'saving',
  'error',
)

describe('reachable states pass checkSessionInvariants', () => {
  it('holds after every transition of a random sequence', () => {
    return assertProperty(
      fc.property(
        fc.array(fc.tuple(COMMAND, SAVE_PHASE), { maxLength: 30 }),
        (steps) => {
          let world: World = { state: reset('restoring'), status: IDLE }
          for (const [command, savePhase] of steps) {
            world = command(world)
            const snap = toSnapshot(
              world.state,
              { ...INITIAL_SESSION_UI, status: world.status },
              savePhase,
            )
            expect(checkSessionInvariants(snap)).toEqual([])
          }
        },
      ),
      { seed: gates.pbt.seed, numRuns: Math.max(100, gates.pbt.numRuns) },
    )
  })
})
