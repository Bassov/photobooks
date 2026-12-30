import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Book } from '../../core'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
  type MemoryLibraryStorage,
  type SessionState,
} from '../../project'
import { bigTrayBook } from '../../project/photoList.test-helpers'
import {
  dispatchBookOp,
  enqueueGalleryAssets,
  getBookStoreSnapshot,
  resetBookStore,
  setImportRunning,
} from '../bookStore'
import { getEditorStatus } from '../editorStatus'
import {
  attachLibraryForTests,
  configureProjectSession,
  createBookInLibrary,
  deleteBookInLibrary,
  duplicateBookInLibrary,
  getProjectSessionSnapshot,
  renameBookInLibrary,
  resetProjectSessionForTests,
  saveBeforePageLeave,
  tryActivateLibraryBookForTests,
} from '../projectSession'
import { type JournalRecord, type JournalStore } from './editJournal'
import { FOLDERS_KEY } from './journalFolder'
import { getJournalQuestion } from './journalQuestion'

/* The edit journal through the session: an edit is in the journal at once; a page that dies before the disk
   save (no leave event: the session is reset as a killed process leaves it) finds it at the next open; a disk
   that moved on meanwhile wins and asks. */

function memoryJournal() {
  const map = new Map<string, JournalRecord>()
  let mode: 'ok' | 'full' | 'blocked' = 'ok'
  const gate = (): Promise<void> =>
    mode === 'full'
      ? Promise.reject(new DOMException('full', 'QuotaExceededError'))
      : mode === 'blocked'
        ? new Promise<void>(() => undefined)
        : Promise.resolve()
  // The folder names (`journalFolder.ts`) apart from the records: `map` holds records only.
  let folders: unknown
  /** Each read of a record waits for this first (a slow or failing database). */
  const reads = {
    gate: (): Promise<void> => Promise.resolve(),
    /** Each read of the folder names waits for this first (a folder not named yet). */
    folders: (): Promise<void> => Promise.resolve(),
    /** Each put of a record set aside (`found:`) waits for this first (a database that fills up). */
    found: (): Promise<void> => Promise.resolve(),
  }
  const store: JournalStore = {
    get: async (key) => {
      await (key === FOLDERS_KEY ? reads.folders() : reads.gate())
      return structuredClone(key === FOLDERS_KEY ? folders : map.get(key))
    },
    put: async (key, record) => {
      await gate()
      if (key.startsWith('found:')) {
        await reads.found()
      }
      if (key === FOLDERS_KEY) {
        folders = structuredClone(record)
        return
      }
      map.set(key, structuredClone(record) as JournalRecord)
    },
    del: async (key) => {
      await gate()
      map.delete(key)
    },
    keys: () => Promise.resolve([...map.keys()]),
  }
  /** The journal key of `bookId` in the folder named `name` (the first folder by default). */
  const key = (bookId: string, name = 'Lib'): string => {
    const named = (folders as { id: string; handle: { name?: string } }[]).find(
      (f) => f.handle.name === name,
    )
    assert(named !== undefined, `expected the folder ${name} named`)
    return `${named.id}/${bookId}`
  }
  const hasFound = (bookId: string, name?: string): boolean =>
    [...map.keys()].some((k) => k.startsWith(`found:${key(bookId, name)}:`))
  return {
    map,
    reads,
    key,
    hasFound,
    store,
    set: (next: typeof mode) => {
      mode = next
    },
  }
}

function memoryLocal(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => {
      map.clear()
    },
    getItem: (key) => map.get(key) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (key) => {
      map.delete(key)
    },
    setItem: (key, value) => {
      map.set(key, value)
    },
  }
}

const LIBRARY_ID = 'shelf-2'

interface World {
  storage: MemoryLibraryStorage
  session: SessionState
  journal: ReturnType<typeof memoryJournal>
  local: Storage
}

/** One life of the page: the same disk, journal and `localStorage`, a fresh session. */
async function live(
  world: World,
  debounceMs: number,
  folder = 'Lib',
): Promise<void> {
  configureProjectSession({
    session: world.session,
    createStorage: () => world.storage,
    storageKey: memoryLocal(),
    leaveCopyStorage: world.local,
    editJournal: world.journal.store,
    autosaveDebounceMs: debounceMs,
  })
  const attached = await attachLibraryForTests({
    storage: world.storage,
    session: world.session,
    libraryId: LIBRARY_ID,
    handle: { name: folder },
    mode: 'browse',
  })
  assert(attached.ok, 'expected attach')
}

/** The page's process ends: nothing more runs, no leave event. */
function kill(): void {
  resetBookStore()
  resetProjectSessionForTests()
}

async function openBook(id: string): Promise<void> {
  const opened = await tryActivateLibraryBookForTests(id)
  assert(opened.ok, 'expected the book open')
}

/** An edit: the book's name (one op, as a page edit, through the store). */
function edit(name: string): void {
  dispatchBookOp({ type: 'setTitle', title: `Edited ${name}` })
}

async function onDisk(world: World, id: string): Promise<Book> {
  const loaded = await world.storage.loadBook(id)
  assert(loaded.ok, 'expected the book on disk')
  return loaded.value
}

/** A library with one book, opened, edited to `2-up` and killed before its disk save. */
async function editedThenKilled(
  book?: Book,
): Promise<{ world: World; id: string }> {
  const world: World = {
    storage: createMemoryLibraryStorage(),
    session: createMemorySessionState(),
    journal: memoryJournal(),
    local: memoryLocal(),
  }
  const seed = book ?? bigTrayBook(40, 8)
  assert((await world.storage.createBook(seed)).ok, 'expected the seed')
  await live(world, 60_000)
  await openBook(seed.id)
  edit('2-up')
  await vi.waitFor(() => {
    expect(world.journal.map.has(world.journal.key(seed.id))).toBe(true)
  })
  expect((await onDisk(world, seed.id)).title).not.toBe('Edited 2-up')
  kill()
  return { world, id: seed.id }
}

describe('edit journal in the session', () => {
  beforeEach(() => {
    resetBookStore()
    resetProjectSessionForTests()
  })
  afterEach(() => {
    resetBookStore()
    resetProjectSessionForTests()
  })

  it('a page killed right after an edit finds it at the next open, saves it, and the record goes', async () => {
    const { world, id } = await editedThenKilled()
    await live(world, 10)
    await openBook(id)
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.title).toBe('Edited 2-up')
    })
    await vi.waitFor(async () => {
      expect((await onDisk(world, id)).title).toBe('Edited 2-up')
      expect(world.journal.map.size).toBe(0)
    })
    expect(getJournalQuestion()).toBeNull()
  })

  /** A library whose disk saves go as `step` says, the n-th save being `n` (from 0). */
  function savesAs(
    world: World,
    step: (
      n: number,
      write: () => ReturnType<MemoryLibraryStorage['saveBook']>,
    ) => ReturnType<MemoryLibraryStorage['saveBook']>,
  ): World {
    let n = 0
    const storage: MemoryLibraryStorage = {
      ...world.storage,
      saveBook: (book, options) => {
        const at = n
        n += 1
        return step(at, () => world.storage.saveBook(book, options))
      },
    }
    return { ...world, storage }
  }

  const never = () =>
    new Promise<never>(() => {
      /* the process ended first */
    })

  async function seeded(): Promise<{ world: World; id: string }> {
    const world: World = {
      storage: createMemoryLibraryStorage(),
      session: createMemorySessionState(),
      journal: memoryJournal(),
      local: memoryLocal(),
    }
    const seed = bigTrayBook(10, 4)
    assert((await world.storage.createBook(seed)).ok, 'expected the seed')
    return { world, id: seed.id }
  }

  async function reopenedQuietly(world: World, id: string): Promise<void> {
    await live(world, 60_000)
    await openBook(id)
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.title).toBe('Edited 3-up')
    })
    expect(getJournalQuestion()).toBeNull()
  }

  it('killed after a file landed but before the save was noted: the later edit follows that file, no question', async () => {
    const { world, id } = await seeded()
    // The write lands; the page dies before it hears so.
    await live(
      savesAs(world, (_, write) => write().then(never)),
      10,
    )
    await openBook(id)
    edit('2-up')
    await vi.waitFor(async () => {
      expect((await onDisk(world, id)).title).toBe('Edited 2-up')
    })
    edit('3-up')
    await vi.waitFor(() => {
      expect(world.journal.map.get(world.journal.key(id))?.book).toContain(
        'Edited 3-up',
      )
    })
    kill()
    await reopenedQuietly(world, id)
  })

  it('an edit made during a save follows the file that save wrote, no question', async () => {
    const { world, id } = await seeded()
    const opened = { open: (): void => undefined }
    const gate = new Promise<null>((resolve) => {
      opened.open = () => {
        resolve(null)
      }
    })
    const release = () => {
      opened.open()
    }
    // The first save waits for the gate; the next one never gets to the disk.
    await live(
      savesAs(world, (n, write) => (n === 0 ? gate.then(write) : never())),
      10,
    )
    await openBook(id)
    edit('2-up')
    await vi.waitFor(() => {
      expect(getProjectSessionSnapshot().savePhase).toBe('saving')
    })
    edit('3-up')
    release()
    await vi.waitFor(async () => {
      expect((await onDisk(world, id)).title).toBe('Edited 2-up')
      expect(world.journal.map.get(world.journal.key(id))?.book).toContain(
        'Edited 3-up',
      )
      expect(world.journal.map.get(world.journal.key(id))?.base).toBe(
        world.storage.bookDiskState(id),
      )
    })
    kill()
    await reopenedQuietly(world, id)
  })

  it('a book just created (no open check) follows the file it was created with', async () => {
    const { world } = await seeded()
    await live(world, 60_000)
    const created = await createBookInLibrary('Fresh')
    assert(created.ok, 'expected the new book')
    const { id } = created.value
    edit('3-up')
    await vi.waitFor(() => {
      expect(world.journal.map.get(world.journal.key(id))?.book).toContain(
        'Edited 3-up',
      )
    })
    expect(world.journal.map.get(world.journal.key(id))?.base).toBe(
      world.storage.bookDiskState(id),
    )
    kill()
    await reopenedQuietly(world, id)
  })

  it('an edit before the folder is named goes into the database once it is, under the folder’s key', async () => {
    const { world } = await seeded()
    let named: () => void = () => undefined
    world.journal.reads.folders = () =>
      new Promise<void>((resolve) => {
        named = resolve
      })
    await live(world, 60_000)
    const created = await createBookInLibrary('Fresh')
    assert(created.ok, 'expected the new book')
    const { id } = created.value
    edit('3-up')
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(world.journal.map.size).toBe(0)
    named()
    await vi.waitFor(() => {
      expect(world.journal.map.get(world.journal.key(id))?.book).toContain(
        'Edited 3-up',
      )
    })
    kill()
    world.journal.reads.folders = () => Promise.resolve()
    await reopenedQuietly(world, id)
  })

  // 20,000 photos on the recovery path itself: journalRecovery.test.ts (this one stays fast under Stryker).
  it('a big book recovers its last edit with its full tray', async () => {
    const { world, id } = await editedThenKilled(bigTrayBook(2_000, 120))
    expect(
      world.journal.map.get(world.journal.key(id))?.book.length,
    ).toBeLessThan(100_000)
    await live(world, 60_000)
    await openBook(id)
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.title).toBe('Edited 2-up')
    })
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(2_000)
    expect(getProjectSessionSnapshot().dirty).toBe(true)
  })

  it('a page killed in the middle of a read of 1,000 photos finds the edit', async () => {
    const world: World = {
      storage: createMemoryLibraryStorage(),
      session: createMemorySessionState(),
      journal: memoryJournal(),
      local: memoryLocal(),
    }
    const seed = bigTrayBook(10, 4)
    assert((await world.storage.createBook(seed)).ok, 'expected the seed')
    await live(world, 60_000)
    await openBook(seed.id)
    setImportRunning(true, 1000)
    const portion = (from: number) =>
      Array.from({ length: 100 }, (_, i) => ({
        assetId: `read-${String(from + i)}`,
        asset: {
          sourceRootId: 'root',
          relativePath: `read-${String(from + i)}.jpg`,
          byteSize: 1,
          mtimeMs: 1,
        },
      }))
    enqueueGalleryAssets(portion(0))
    edit('2-up')
    enqueueGalleryAssets(portion(100))
    await vi.waitFor(() => {
      expect(
        world.journal.map.get(world.journal.key(seed.id))?.book ?? '',
      ).toContain('Edited 2-up')
    })
    kill()
    await live(world, 60_000)
    await openBook(seed.id)
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.title).toBe('Edited 2-up')
    })
  })

  describe('a disk copy that moved on is never overwritten', () => {
    const cases: [string, (world: World, id: string) => Promise<void>][] = [
      [
        'another computer saved the book',
        async (world, id) => {
          const disk = await onDisk(world, id)
          await world.storage.saveBook({ ...disk, title: 'Moved on' })
        },
      ],
      [
        'a cloud copy put an older file back',
        async (world, id) => {
          const disk = await onDisk(world, id)
          world.storage.seedRawBook(id, {
            ...disk,
            title: 'Moved on',
            spreads: disk.spreads.slice(0, 1),
          })
        },
      ],
      [
        'another tab of this browser saved it (its own lock, its own record)',
        async (world, id) => {
          // The other tab: the same database, a session of its own, the book saved by its autosave.
          await live(world, 10)
          // Not opened through the session (that would recover): it writes the file as an older build would.
          const disk = await onDisk(world, id)
          await world.storage.saveBook({ ...disk, title: 'Moved on' })
          kill()
        },
      ],
      [
        'another browser saved it (its journal is not this one)',
        async (world, id) => {
          const other = memoryJournal()
          await live({ ...world, journal: other }, 10)
          await openBook(id)
          dispatchBookOp({ type: 'setTitle', title: 'Moved on' })
          await vi.waitFor(async () => {
            expect((await onDisk(world, id)).title).toBe('Moved on')
          })
          kill()
        },
      ],
    ]

    for (const [name, moveOn] of cases) {
      it(name, async () => {
        const { world, id } = await editedThenKilled()
        await moveOn(world, id)
        const before = JSON.stringify(await onDisk(world, id))
        await live(world, 10)
        await openBook(id)
        await vi.waitFor(() => {
          expect(getJournalQuestion()).not.toBeNull()
        })
        expect(getBookStoreSnapshot().book.title).toBe('Moved on')
        expect(JSON.stringify(await onDisk(world, id))).toBe(before)
        expect(world.journal.map.has(world.journal.key(id))).toBe(false)
        expect(world.journal.hasFound(id)).toBe(true)
        expect(getProjectSessionSnapshot().dirty).toBe(false)
      })
    }

    it('a database too full to set the record aside: the record stays, editing and the disk go on; the next open asks', async () => {
      const { world, id } = await editedThenKilled()
      const record = world.journal.map.get(world.journal.key(id))
      await cases[0]?.[1](world, id)
      world.journal.reads.found = () =>
        Promise.reject(new DOMException('full', 'QuotaExceededError'))
      await live(world, 10)
      await openBook(id)
      edit('After')
      await vi.waitFor(async () => {
        expect((await onDisk(world, id)).title).toBe('Edited After')
      })
      await vi.waitFor(() => {
        expect(getProjectSessionSnapshot().savePhase).toBe('idle')
      })
      expect(world.journal.map.get(world.journal.key(id))).toEqual(record)
      expect(world.journal.hasFound(id)).toBe(false)
      expect(getJournalQuestion()).toBeNull()
      kill()
      world.journal.reads.found = () => Promise.resolve()
      await live(world, 10)
      await openBook(id)
      await vi.waitFor(() => {
        expect(getJournalQuestion()).not.toBeNull()
      })
      expect(getBookStoreSnapshot().book.title).toBe('Edited After')
      expect(world.journal.hasFound(id)).toBe(true)
    })

    it('Keep as a copy writes a new book with the edits and leaves the disk book alone', async () => {
      const { world, id } = await editedThenKilled()
      await cases[0]?.[1](world, id)
      const before = JSON.stringify(await onDisk(world, id))
      await live(world, 10)
      await openBook(id)
      await vi.waitFor(() => {
        expect(getJournalQuestion()).not.toBeNull()
      })
      // A book of the copy's name is there already (its title padded as an older file may have it).
      assert(
        (
          await world.storage.createBook({
            ...bigTrayBook(1, 0),
            id: 'taken',
            title: ' Edited 2-up (copy) ',
          })
        ).ok,
        'expected the other book',
      )
      const revision = getProjectSessionSnapshot().recentsRevision
      await getJournalQuestion()?.keep()
      const listed = await world.storage.listBooks()
      assert(listed.ok, 'expected the list')
      const copy = listed.value.find((b) => b.id !== id && b.id !== 'taken')
      assert(copy !== undefined, 'expected the copy')
      // The copy holds the browser's edit (the name), the disk book the other one.
      expect(copy.title).toBe('Edited 2-up (copy 2)')
      expect(getEditorStatus()).toBe('Kept as “Edited 2-up (copy 2)”')
      // The shelf lists the copy.
      expect(getProjectSessionSnapshot().recentsRevision).toBe(revision + 1)
      expect(JSON.stringify(await onDisk(world, id))).toBe(before)
      expect(world.journal.map.size).toBe(0)
      expect(getJournalQuestion()).toBeNull()
    })

    it('a Keep that fails keeps the record for the next open', async () => {
      const { world, id } = await editedThenKilled()
      await cases[0]?.[1](world, id)
      await live(world, 10)
      await openBook(id)
      await vi.waitFor(() => {
        expect(getJournalQuestion()).not.toBeNull()
      })
      const revision = getProjectSessionSnapshot().recentsRevision
      world.storage.setLockedElsewhere(true)
      await getJournalQuestion()?.keep()
      world.storage.setLockedElsewhere(false)
      expect(world.journal.hasFound(id)).toBe(true)
      expect(getProjectSessionSnapshot().recentsRevision).toBe(revision)
    })

    it('Discard lets the edits go; the disk book stays', async () => {
      const { world, id } = await editedThenKilled()
      await cases[0]?.[1](world, id)
      await live(world, 10)
      await openBook(id)
      await vi.waitFor(() => {
        expect(getJournalQuestion()).not.toBeNull()
      })
      await getJournalQuestion()?.discard()
      expect(world.journal.map.size).toBe(0)
      const listed = await world.storage.listBooks()
      assert(listed.ok, 'expected the list')
      expect(listed.value).toHaveLength(1)
    })
  })

  for (const mode of ['full', 'blocked'] as const) {
    it(`a database ${mode === 'full' ? 'that is full or gone' : 'that never answers'}: editing and the disk save go on`, async () => {
      const world: World = {
        storage: createMemoryLibraryStorage(),
        session: createMemorySessionState(),
        journal: memoryJournal(),
        local: memoryLocal(),
      }
      const seed = bigTrayBook(10, 4)
      assert((await world.storage.createBook(seed)).ok, 'expected the seed')
      world.journal.set(mode)
      await live(world, 10)
      await openBook(seed.id)
      edit('2-up')
      expect(getBookStoreSnapshot().book.title).toBe('Edited 2-up')
      await vi.waitFor(
        async () => {
          expect((await onDisk(world, seed.id)).title).toBe('Edited 2-up')
          expect(getProjectSessionSnapshot().savePhase).toBe('idle')
        },
        { timeout: 3000 },
      )
      edit('3-up')
      // Not in the database: the leave keeps it in localStorage, so closing need not ask.
      expect(saveBeforePageLeave()).toBe(false)
      expect(world.local.length).toBe(1)

      // The shelf's duplicate, rename and delete end too.
      const other = bigTrayBook(3, 1)
      assert(
        (await world.storage.createBook({ ...other, id: 'other' })).ok,
        'expected the other book',
      )
      assert((await duplicateBookInLibrary('other')).ok, 'expected duplicate')
      assert(
        (await renameBookInLibrary('other', 'Shelf')).ok,
        'expected rename',
      )
      assert((await deleteBookInLibrary('other')).ok, 'expected delete')
    }, 15_000)
  }

  it('a book removed outside the app: Remove forgets its records', async () => {
    const { world, id } = await editedThenKilled()
    await live(world, 60_000)
    assert(
      (await world.storage.deleteBook(id)).ok,
      'expected the outside delete',
    )
    const deleted = await deleteBookInLibrary(id)
    expect(deleted.ok).toBe(false)
    await vi.waitFor(() => {
      expect(world.journal.map.size).toBe(0)
    })
  })

  it('deleting a book deletes its record, also with a write under way', async () => {
    const { world, id } = await editedThenKilled()
    await live(world, 60_000)
    const deleted = await deleteBookInLibrary(id)
    assert(deleted.ok, 'expected the delete')
    expect(world.journal.map.size).toBe(0)
  })

  it('Duplicate of a closed book takes its record; a shelf rename keeps the record following the file', async () => {
    const { world, id } = await editedThenKilled()
    await live(world, 10)
    const duplicated = await duplicateBookInLibrary(id)
    assert(duplicated.ok, 'expected the duplicate')
    // The copy's name comes from the record's name (the file still has the old one).
    expect(duplicated.value.title).toBe('Edited 2-up (copy)')

    const renamed = await renameBookInLibrary(id, 'Shelf title')
    assert(renamed.ok, 'expected the rename')
    expect(world.journal.map.get(world.journal.key(id))?.book).toContain(
      'Shelf title',
    )
    await openBook(id)
    // The record follows the renamed file and holds nothing more (its only edit was the name): it goes, no question.
    await vi.waitFor(() => {
      expect(world.journal.map.size).toBe(0)
    })
    expect(getBookStoreSnapshot().book.title).toBe('Shelf title')
    expect(getJournalQuestion()).toBeNull()
  })

  it('a journal read slower than a second (a busy page at the open) still recovers the edit, no question', async () => {
    const { world, id } = await editedThenKilled()
    world.journal.reads.gate = () =>
      new Promise((resolve) => {
        setTimeout(resolve, 1_200)
      })
    await live(world, 10)
    await openBook(id)
    await vi.waitFor(
      () => {
        expect(getBookStoreSnapshot().book.title).toBe('Edited 2-up')
      },
      { timeout: 4_000 },
    )
    expect(getJournalQuestion()).toBeNull()
  })

  it('a journal read that fails: the record is never put over or deleted; the next open asks about it', async () => {
    const { world, id } = await editedThenKilled()
    const before = world.journal.map.get(world.journal.key(id))
    world.journal.reads.gate = () => Promise.reject(new Error('gone'))
    await live(world, 10)
    await openBook(id)
    edit('After')
    await vi.waitFor(async () => {
      expect((await onDisk(world, id)).title).toBe('Edited After')
    })
    await vi.waitFor(() => {
      expect(getProjectSessionSnapshot().savePhase).toBe('idle')
    })
    expect(world.journal.map.get(world.journal.key(id))).toEqual(before)
    expect(getJournalQuestion()).toBeNull()
    kill()
    world.journal.reads.gate = () => Promise.resolve()
    await live(world, 10)
    await openBook(id)
    await vi.waitFor(() => {
      expect(getJournalQuestion()).not.toBeNull()
    })
    // The disk (this browser's later save) won; the earlier edit waits for the answer.
    expect(getBookStoreSnapshot().book.title).toBe('Edited After')
    expect(world.journal.hasFound(id)).toBe(true)
  })

  it('photos a folder read adds while the journal is read are no edit: the record is applied, no question', async () => {
    const { world, id } = await editedThenKilled()
    world.journal.reads.gate = async () => {
      world.journal.reads.gate = () => Promise.resolve()
      const before = getBookStoreSnapshot().book.gallery.length
      enqueueGalleryAssets(
        Array.from({ length: 5 }, (_, i) => ({
          assetId: `late-${String(i)}`,
          asset: {
            sourceRootId: 'root',
            relativePath: `late-${String(i)}.jpg`,
            byteSize: 1,
            mtimeMs: 1,
          },
        })),
      )
      await vi.waitFor(() => {
        expect(getBookStoreSnapshot().book.gallery.length).toBe(before + 5)
      })
    }
    await live(world, 60_000)
    await openBook(id)
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.title).toBe('Edited 2-up')
    })
    expect(getJournalQuestion()).toBeNull()
    expect(getBookStoreSnapshot().book.gallery).toContain('late-4')
  })

  it('a copy of the library folder asks about the first folder’s record, never takes or drops it', async () => {
    const { world, id } = await editedThenKilled()
    const first = world.journal.key(id)
    const copy: World = { ...world, storage: createMemoryLibraryStorage() }
    assert(
      (await copy.storage.createBook(await onDisk(world, id))).ok,
      'expected the copy',
    )
    await live(copy, 10, 'Copy')
    await openBook(id)
    // The check has decided once the copy is named and a turn has passed.
    await vi.waitFor(() => {
      expect(world.journal.key(id, 'Copy')).not.toBe(first)
    })
    // Opened as the copy's file: nothing applied; the first folder's record is asked about (it may be this folder, moved).
    const question = await vi.waitFor(() => {
      const asked = getJournalQuestion()
      assert(asked !== null, 'expected the question')
      return asked
    })
    expect(getBookStoreSnapshot().book.title).not.toBe('Edited 2-up')
    expect(world.journal.key(id, 'Copy')).not.toBe(first)
    // Discard here leaves the first folder's record, and the copy is not asked again.
    await question.discard()
    expect(world.journal.map.has(first)).toBe(true)
    kill()
    await live(copy, 10, 'Copy')
    await openBook(id)
    await new Promise((resolve) => {
      setTimeout(resolve, 50)
    })
    expect(getJournalQuestion()).toBeNull()
    // Removing the book in the copy leaves the first folder's record.
    assert((await deleteBookInLibrary(id)).ok, 'expected the delete')
    expect(world.journal.map.has(first)).toBe(true)
    kill()
    // The first folder still recovers it.
    await live(world, 10)
    await openBook(id)
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.title).toBe('Edited 2-up')
    })
    expect(getJournalQuestion()).toBeNull()
  })
})
