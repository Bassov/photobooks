import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Book } from '../../core'
import { makeBook } from '../../core/testing/fixtures'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
  type MemoryLibraryStorage,
} from '../../project'
import { bigTrayBook } from '../../project/photoList.test-helpers'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  patchAssetRecord,
  resetBookStore,
} from '../bookStore'
import {
  attachLibraryForTests,
  configureProjectSession,
  deleteBookInLibrary,
  regrantLibraryWithHandleForTests,
  resetProjectSessionForTests,
  tryActivateLibraryBookForTests,
} from '../projectSession'
import {
  createEditJournal,
  foundKey,
  journalRecord,
  type JournalRecord,
  type JournalStore,
  usedText,
} from './editJournal'
import { leaveRecords } from './leaveCopy'
import { dropUnusedFolders, FOLDERS_KEY } from './journalFolder'
import { clearJournalQuestion, getJournalQuestion } from './journalQuestion'
import {
  EDITS_KEPT_HERE,
  recoverJournal,
  retitleJournal,
  type JournalRecoveryHost,
} from './journalRecovery'

/* The rare cases of the third data review of the edit journal: one kind of set-aside record (`found:`), every record
   of a book listed from both stores under every folder name, and no question the person does not need. */

const KEY = 'lib/b1'
const LEFT = (key: string) => `photobooks:journal:${key}`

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

/** A journal database in memory; `failing` names the keys whose put fails (a full database). */
function memoryStore() {
  const map = new Map<string, unknown>()
  const s: { failing: (key: string) => boolean; onGet: () => void } = {
    failing: () => false,
    onGet: () => undefined,
  }
  const store: JournalStore = {
    get: (key) => {
      s.onGet()
      return Promise.resolve(structuredClone(map.get(key)))
    },
    put: (key, value) => {
      if (s.failing(key)) {
        return Promise.reject(new DOMException('full', 'QuotaExceededError'))
      }
      map.set(key, structuredClone(value))
      return Promise.resolve()
    },
    del: (key) => {
      map.delete(key)
      return Promise.resolve()
    },
    keys: () => Promise.resolve([...map.keys()]),
  }
  return { map, s, store }
}

function world(book: Book = makeBook({ id: 'b1', title: 'Disk' })) {
  const db = memoryStore()
  const local = memoryLocal()
  const doc = { book, generation: 0 }
  const journal = createEditJournal({
    store: () => db.store,
    fallback: () => local,
    current: () => doc,
  })
  const said: string[] = []
  const host: JournalRecoveryHost = {
    journal,
    key: KEY,
    keyReady: Promise.resolve(KEY),
    looseKey: '?shelf/b1',
    diskState: 'disk-1',
    generation: () => doc.generation,
    book: () => doc.book,
    stillOpen: () => true,
    apply: vi.fn((applied: Book) => {
      doc.book = applied
      doc.generation += 1
    }),
    keepCopy: vi.fn((copy: Book) =>
      Promise.resolve({ ok: true as const, value: { ...copy, id: 'b2' } }),
    ),
    say: (text) => said.push(text),
  }
  return { db, local, doc, journal, host, said }
}

const edited = (base: string | null, title = 'Edited', at = 1): JournalRecord =>
  journalRecord(makeBook({ id: 'b1', title }), base, null, at)

const titleOf = (raw: unknown) =>
  (JSON.parse((raw as JournalRecord).book) as { title?: string }).title

const asked = () => {
  const question = getJournalQuestion()
  assert(question !== null, 'expected the question')
  return question
}

describe('the edit journal keeps one kind of set-aside record', () => {
  afterEach(() => {
    clearJournalQuestion()
  })

  it('a value an older build set aside under aside: is read once and moved under found:', async () => {
    const { db, journal } = world()
    db.map.set(`aside:${KEY}:3`, edited('disk-0', 'Kept aside', 3))
    db.map.set(`aside:${KEY}:4`, { version: 2 })
    await journal.take(KEY, 'b1', { wait: true })
    expect([...db.map.keys()].sort()).toEqual([
      foundKey(KEY, 3),
      foundKey(KEY, 4),
    ])
    // From there each open reads it as any record set aside.
    const again = await journal.take(KEY, 'b1', { wait: true })
    assert(again.read)
    expect(
      again.found.map((f) => [f.key, f.record && titleOf(f.record)]),
    ).toEqual([
      [foundKey(KEY, 4), null],
      [foundKey(KEY, 3), 'Kept aside'],
    ])
  })

  it('the page-leave record of a moved folder is found: asked about, never applied, never deleted', async () => {
    const { local, host } = world()
    local.setItem(
      LEFT('old/b1'),
      JSON.stringify(edited('disk-1', 'Before the move', 5)),
    )
    await recoverJournal(host)
    expect(host.apply).not.toHaveBeenCalled()
    await asked().discard()
    expect(local.getItem(LEFT('old/b1'))).not.toBeNull()
    // Answered here: not asked about again.
    await recoverJournal(host)
    expect(getJournalQuestion()).toBeNull()
  })

  it('a leave record of another version is moved under found:, never cleared by the save that covers the applied record', async () => {
    const { db, local, doc, journal, host } = world()
    const other = { version: 2, bookId: 'b1', book: '{}', at: 9 }
    db.map.set(KEY, edited('disk-1'))
    local.setItem(LEFT(KEY), JSON.stringify(other))
    await recoverJournal(host)
    expect(host.apply).toHaveBeenCalledOnce()
    journal.saved('b1', doc.generation, 'disk-2')
    await journal.idle()
    expect([...db.map.values()]).toContainEqual(other)
    expect(local.getItem(LEFT(KEY))).toBeNull()
  })

  it('a leave record of another version that cannot be moved stays in localStorage through edits and saves', async () => {
    const { db, local, doc, journal, host } = world()
    const other = JSON.stringify({
      version: 2,
      bookId: 'b1',
      book: '{}',
      at: 9,
    })
    db.s.failing = (key) => key.startsWith('found:')
    db.map.set(KEY, edited('disk-1'))
    local.setItem(LEFT(KEY), other)
    await recoverJournal(host)
    journal.saved('b1', doc.generation, 'disk-2')
    doc.generation += 1
    journal.edited()
    expect(journal.keepAtLeave()).toBe(false)
    await journal.idle()
    expect(local.getItem(LEFT(KEY))).toBe(other)
  })

  it('a database value of another version that cannot be moved stays when a newer leave record is set aside', async () => {
    const { db, local, host } = world()
    const other = { version: 2, bookId: 'b1', book: '{}', at: 9 }
    db.s.failing = (key) => key.startsWith('found:') && key !== foundKey(KEY, 5)
    db.map.set(KEY, other)
    local.setItem(LEFT(KEY), JSON.stringify(edited('disk-0', 'Left', 5)))
    await recoverJournal(host)
    // The disk moved on: the leave record goes under found:, the unmoved value stays.
    expect(host.apply).not.toHaveBeenCalled()
    expect(db.map.get(foundKey(KEY, 5))).toBeDefined()
    expect(db.map.get(KEY)).toEqual(other)
  })

  it('two values of another version set aside in one millisecond both stay under found:', async () => {
    const { db, local, host } = world()
    const inDatabase = { version: 2, bookId: 'b1', book: '{}', at: 8 }
    const leftHere = { version: 2, bookId: 'b1', book: '{}', at: 9 }
    db.map.set(KEY, inDatabase)
    local.setItem(LEFT(KEY), JSON.stringify(leftHere))
    const now = vi.spyOn(Date, 'now').mockReturnValue(7)
    try {
      await recoverJournal(host)
    } finally {
      now.mockRestore()
    }
    const found = [...db.map].filter(([k]) => k.startsWith('found:'))
    expect(found.map(([, v]) => v)).toEqual(
      expect.arrayContaining([inDatabase, leftHere]),
    )
    expect(found).toHaveLength(2)
  })

  it('a disk that moved on, a database too full to set the edits aside: one status line says they are kept in this browser', async () => {
    const { db, host, said } = world()
    db.s.failing = (key) => key.startsWith('found:')
    db.map.set(KEY, edited('disk-0'))
    await recoverJournal(host)
    expect(said).toEqual([EDITS_KEPT_HERE])
    expect(getJournalQuestion()).toBeNull()
    expect(titleOf(db.map.get(KEY))).toBe('Edited')
  })

  it('a damaged record under found: is asked about: Keep leaves it for the next open, Discard drops it', async () => {
    const { db, host, said } = world()
    db.map.set(foundKey(KEY, 5), { version: 1, bookId: 'b1', at: 5 })
    await recoverJournal(host)
    expect(said).toEqual([])
    expect(asked().damaged).toBe(true)
    await asked().keep()
    expect(db.map.has(foundKey(KEY, 5))).toBe(true)
    await recoverJournal(host)
    await asked().discard()
    await host.journal.idle()
    expect(db.map.has(foundKey(KEY, 5))).toBe(false)
  })

  it('a shelf rename leaves a leave record of another version where it is', async () => {
    const { db, local, journal } = world()
    const other = JSON.stringify({
      version: 2,
      bookId: 'b1',
      book: '{}',
      at: 9,
    })
    db.map.set(KEY, edited('disk-1'))
    local.setItem(LEFT(KEY), other)
    await retitleJournal(
      journal,
      KEY,
      makeBook({ id: 'b1' }),
      'Shelf',
      'disk-1',
      'disk-2',
    )
    expect(titleOf(db.map.get(KEY))).toBe('Shelf')
    expect(local.getItem(LEFT(KEY))).toBe(other)
  })

  it('a shelf rename never writes over a database value of another version', async () => {
    const { db, local, journal } = world()
    const other = { version: 2, bookId: 'b1', book: '{}', at: 9 }
    db.map.set(KEY, other)
    local.setItem(LEFT(KEY), JSON.stringify(edited('disk-1')))
    const disk = makeBook({ id: 'b1' })
    await retitleJournal(journal, KEY, disk, 'Shelf', 'disk-1', 'disk-2')
    await journal.idle()
    expect(db.map.get(KEY)).toEqual(other)
  })

  it('a removed book takes the answers about its records with it, and folder names no record uses go', async () => {
    const { db } = world()
    const prune = vi.fn<(used: ReadonlySet<string>) => Promise<void>>(() =>
      Promise.resolve(),
    )
    const journal = createEditJournal({
      store: () => db.store,
      fallback: () => null,
      current: () => ({ book: makeBook({ id: 'b1' }), generation: 0 }),
      pruneFolders: prune,
    })
    db.map.set(KEY, edited('disk-1', 'Here', 3))
    db.map.set('other/b1', edited('disk-1', 'There', 5))
    db.map.set(`answered:${KEY}`, ['other/b1#5'])
    // The other folder answered about this folder's record: that answer goes with the record.
    db.map.set('answered:other/b1', [`${KEY}#3`, 'other/b9#1'])
    db.map.set('answered:third/b1', [`${KEY}#3`])
    await journal.forget(KEY)
    expect([...db.map.keys()].sort()).toEqual(['other/b1'])
    expect([...(prune.mock.calls[0]?.[0] ?? [])]).toEqual(
      expect.arrayContaining(['other', 'lib']),
    )
    expect(prune.mock.calls[0]?.[0].has('third')).toBe(false)
    db.map.set(FOLDERS_KEY, [
      { id: 'lib', handle: { name: 'Lib' } },
      { id: 'third', handle: { name: 'Third' } },
    ])
    await dropUnusedFolders(db.store, new Set(['lib']))
    expect(db.map.get(FOLDERS_KEY)).toEqual([
      { id: 'lib', handle: { name: 'Lib' } },
    ])
  })
})

describe('the edit journal asks no needless question', () => {
  afterEach(() => {
    clearJournalQuestion()
  })

  it('a placed photo measured during the check (size, hash): the record is applied, nothing asked', async () => {
    const disk = { ...bigTrayBook(8, 4), id: 'b1' }
    const { db, doc, host } = world(disk)
    db.map.set(
      KEY,
      journalRecord({ ...disk, title: 'Crash edit' }, 'disk-1', null, 1),
    )
    db.s.onGet = () => {
      const asset = doc.book.assets['p-0']
      assert(asset !== undefined)
      doc.book = {
        ...doc.book,
        assets: {
          ...doc.book.assets,
          'p-0': {
            ...asset,
            widthPx: 1234,
            heightPx: 999,
            byteSize: 77,
            contentHash: 'a'.repeat(64),
          },
        },
      }
    }
    await recoverJournal(host)
    expect(getJournalQuestion()).toBeNull()
    expect(doc.book.title).toBe('Crash edit')
  })

  it('a held leave record that differs from the database’s only by tray photos: no question, it goes', async () => {
    const { db, local, host } = world()
    const stored = edited('disk-1', 'Crash edit', 1)
    db.map.set(KEY, stored)
    const text = JSON.parse(stored.book) as { photoList: { count: number } }
    text.photoList.count += 40
    local.setItem(
      LEFT(KEY),
      JSON.stringify({
        ...stored,
        book: JSON.stringify(text),
        at: 2,
        held: true,
      }),
    )
    await recoverJournal(host)
    expect(getJournalQuestion()).toBeNull()
    expect(host.apply).toHaveBeenCalledOnce()
    expect(local.getItem(LEFT(KEY))).toBeNull()
  })
})

describe('the edit journal in the session asks no needless question', () => {
  /** A database whose records hold their writes back while `slow` (the folder named late). */
  function sessionJournal() {
    const db = memoryStore()
    let slow = 0
    const store: JournalStore = {
      ...db.store,
      get: async (key) => {
        if (slow > 0) {
          await new Promise((resolve) => setTimeout(resolve, slow))
        }
        return db.store.get(key)
      },
    }
    return {
      ...db,
      store,
      slowly: (ms: number) => {
        slow = ms
      },
    }
  }
  const kill = () => {
    resetBookStore()
    resetProjectSessionForTests()
  }
  beforeEach(kill)
  afterEach(() => {
    kill()
    clearJournalQuestion()
  })

  async function live(
    w: {
      storage: MemoryLibraryStorage
      journal: ReturnType<typeof sessionJournal>
      local: Storage
    },
    createStorage?: () => MemoryLibraryStorage,
  ) {
    const session = createMemorySessionState()
    configureProjectSession({
      session,
      createStorage: createStorage ?? (() => w.storage),
      storageKey: memoryLocal(),
      leaveCopyStorage: w.local,
      editJournal: w.journal.store,
      autosaveDebounceMs: 60_000,
    })
    assert(
      (
        await attachLibraryForTests({
          storage: w.storage,
          session,
          handle: { name: 'Lib' },
          mode: 'browse',
        })
      ).ok,
    )
    assert((await tryActivateLibraryBookForTests('big')).ok)
  }

  it('a re-grant in the middle of a session, an edit before the folder is named again, a crash: the edit comes back', async () => {
    const w = {
      storage: createMemoryLibraryStorage(),
      journal: sessionJournal(),
      local: memoryLocal(),
    }
    assert((await w.storage.createBook(bigTrayBook(20, 4))).ok)
    // The storage a re-grant makes has read no state of the book yet.
    const again = Object.create(w.storage) as MemoryLibraryStorage
    again.bookDiskState = () => undefined
    await live(w, () => again)
    dispatchBookOp({ type: 'setTitle', title: 'One' })
    await vi.waitFor(() => {
      expect([...w.journal.map.keys()].some((k) => k.endsWith('/big'))).toBe(
        true,
      )
    })
    w.storage.setLockedElsewhere(true)
    w.journal.slowly(30)
    assert((await regrantLibraryWithHandleForTests({ name: 'Lib' })).ok)
    dispatchBookOp({ type: 'setTitle', title: 'Two' })
    await vi.waitFor(() => {
      const records = [...w.journal.map.entries()].filter(([k]) =>
        k.endsWith('/big'),
      )
      expect(records.map(([, r]) => titleOf(r))).toEqual(['Two'])
    })
    kill()
    w.storage.setLockedElsewhere(false)
    w.journal.slowly(0)
    await live(w)
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.title).toBe('Two')
    })
    expect(getJournalQuestion()).toBeNull()
  })

  it('a placed photo measured by the folder read during a slow check: the crash edit comes back, nothing asked', async () => {
    const w = {
      storage: createMemoryLibraryStorage(),
      journal: sessionJournal(),
      local: memoryLocal(),
    }
    assert((await w.storage.createBook(bigTrayBook(20, 4))).ok)
    await live(w)
    dispatchBookOp({ type: 'setTitle', title: 'Crash edit' })
    await vi.waitFor(() => {
      expect([...w.journal.map.keys()].some((k) => k.endsWith('/big'))).toBe(
        true,
      )
    })
    kill()
    w.journal.slowly(60)
    const opened = live(w)
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.id).toBe('big')
    })
    patchAssetRecord('p-0', { widthPx: 1234, heightPx: 999 })
    await opened
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.title).toBe('Crash edit')
    })
    expect(getJournalQuestion()).toBeNull()
  })

  it('removing a book in the session drops the folder names no record uses', async () => {
    const w = {
      storage: createMemoryLibraryStorage(),
      journal: sessionJournal(),
      local: memoryLocal(),
    }
    assert((await w.storage.createBook(bigTrayBook(20, 4))).ok)
    assert((await w.storage.createBook(makeBook({ id: 'b2' }))).ok)
    await live(w)
    const named = w.journal.map.get(FOLDERS_KEY) as { id: string }[]
    expect(named).toHaveLength(1)
    w.journal.map.set(FOLDERS_KEY, [...named, { ...named[0], id: 'stale' }])
    assert((await deleteBookInLibrary('b2')).ok)
    await vi.waitFor(() => {
      expect(w.journal.map.get(FOLDERS_KEY)).toEqual(named)
    })
  })
})

describe('the used part of a book and the leave records', () => {
  it('the used part leaves out the tray length and what a folder read learns of a file', () => {
    const text = (count: number, path: string, size: number) =>
      JSON.stringify({
        title: 'T',
        photoList: { count },
        assets: { p: { relativePath: path, byteSize: size, widthPx: size } },
      })
    expect(usedText(text(1, 'a.jpg', 1))).toBe(usedText(text(9, 'a.jpg', 5)))
    expect(usedText(text(1, 'a.jpg', 1))).not.toBe(
      usedText(text(1, 'b.jpg', 1)),
    )
    expect(usedText('not json')).toBe('not json')
  })

  it('only the journal records of localStorage are listed', () => {
    expect(leaveRecords(null)).toEqual([])
    const local = memoryLocal()
    local.setItem('photobooks:journal:lib/b1', '{"a":1}')
    local.setItem('photobooks:other', 'x')
    expect(leaveRecords(local)).toEqual([['lib/b1', { a: 1 }]])
  })
})
