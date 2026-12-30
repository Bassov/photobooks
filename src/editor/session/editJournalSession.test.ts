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
import {
  attachLibraryForTests,
  configureProjectSession,
  deleteBookInLibrary,
  duplicateBookInLibrary,
  getProjectSessionSnapshot,
  renameBookInLibrary,
  resetProjectSessionForTests,
  saveBeforePageLeave,
  tryActivateLibraryBookForTests,
} from '../projectSession'
import { foundKey, type JournalRecord, type JournalStore } from './editJournal'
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
  const store: JournalStore = {
    get: (key) => Promise.resolve(structuredClone(map.get(key))),
    put: async (key, record) => {
      await gate()
      map.set(key, structuredClone(record))
    },
    del: async (key) => {
      await gate()
      map.delete(key)
    },
  }
  return {
    map,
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

interface World {
  storage: MemoryLibraryStorage
  session: SessionState
  journal: ReturnType<typeof memoryJournal>
  local: Storage
}

/** One life of the page: the same disk, journal and `localStorage`, a fresh session. */
async function live(world: World, debounceMs: number): Promise<void> {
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
    handle: { name: 'Lib' },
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

/** The journal key: the default library's id, then the book's. */
const KEY = (id: string) => `library/${id}`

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
    expect(world.journal.map.has(KEY(seed.id))).toBe(true)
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

  // 20,000 photos on the recovery path itself: journalRecovery.test.ts (this one stays fast under Stryker).
  it('a big book recovers its last edit with its full tray', async () => {
    const { world, id } = await editedThenKilled(bigTrayBook(2_000, 120))
    expect(world.journal.map.get(KEY(id))?.book.length).toBeLessThan(100_000)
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
      expect(world.journal.map.get(KEY(seed.id))?.book ?? '').toContain(
        'Edited 2-up',
      )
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
        expect(world.journal.map.has(KEY(id))).toBe(false)
        expect(world.journal.map.has(foundKey(KEY(id)))).toBe(true)
        expect(getProjectSessionSnapshot().dirty).toBe(false)
      })
    }

    it('Keep as a copy writes a new book with the edits and leaves the disk book alone', async () => {
      const { world, id } = await editedThenKilled()
      await cases[0]?.[1](world, id)
      const before = JSON.stringify(await onDisk(world, id))
      await live(world, 10)
      await openBook(id)
      await vi.waitFor(() => {
        expect(getJournalQuestion()).not.toBeNull()
      })
      await getJournalQuestion()?.keep()
      const listed = await world.storage.listBooks()
      assert(listed.ok, 'expected the list')
      const copy = listed.value.find((b) => b.id !== id)
      assert(copy !== undefined, 'expected the copy')
      // The copy holds the browser's edit (the name), the disk book the other one.
      expect(copy.title).toBe('Edited 2-up (copy)')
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
      world.storage.setLockedElsewhere(true)
      await getJournalQuestion()?.keep()
      world.storage.setLockedElsewhere(false)
      expect(world.journal.map.has(foundKey(KEY(id)))).toBe(true)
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
    expect(world.journal.map.get(KEY(id))?.book).toContain('Shelf title')
    await openBook(id)
    // The record follows the renamed file and holds nothing more (its only edit was the name): it goes, no question.
    await vi.waitFor(() => {
      expect(world.journal.map.size).toBe(0)
    })
    expect(getBookStoreSnapshot().book.title).toBe('Shelf title')
    expect(getJournalQuestion()).toBeNull()
  })
})
