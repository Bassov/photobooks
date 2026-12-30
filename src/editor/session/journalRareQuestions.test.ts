import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Asset, Book } from '../../core'
import { makeBook } from '../../core/testing/fixtures'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
  type MemoryLibraryStorage,
} from '../../project'
import { bigTrayBook } from '../../project/photoList.test-helpers'
import { getBookStoreSnapshot, resetBookStore } from '../bookStore'
import {
  attachLibraryForTests,
  configureProjectSession,
  resetProjectSessionForTests,
  tryActivateLibraryBookForTests,
} from '../projectSession'
import {
  createEditJournal,
  foundKey,
  journalRecord,
  type JournalRecord,
  type JournalStore,
  withFileFacts,
} from './editJournal'
import {
  dropUnusedFolders,
  FOLDER_IN_USE_LOCK,
  FOLDERS_KEY,
  holdFolderInUse,
  journalFolderId,
} from './journalFolder'
import { clearJournalQuestion, getJournalQuestion } from './journalQuestion'
import {
  OTHER_VERSION_KEPT,
  recoverJournal,
  type JournalRecoveryHost,
} from './journalRecovery'

/* The rare cases left over from the data review of the one kind of set-aside record: none loses an edit, each asked
   one question too many or one time too often. A record is still applied only when it follows from exactly the
   disk's state. */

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

/** A journal database in memory; `onGet` runs at each read (the folder read goes on meanwhile). */
function memoryStore() {
  const map = new Map<string, unknown>()
  const s: { onGet: () => void } = { onGet: () => undefined }
  const store: JournalStore = {
    get: (key) => {
      s.onGet()
      return Promise.resolve(structuredClone(map.get(key)))
    },
    put: (key, value) => {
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

const asked = () => {
  const question = getJournalQuestion()
  assert(question !== null, 'expected the question')
  return question
}

/** The folder read learns `facts` of the placed photo `p-0` of the open book. */
function measure(doc: { book: Book }, facts: Partial<Asset>) {
  const asset = doc.book.assets['p-0']
  assert(asset !== undefined)
  doc.book = {
    ...doc.book,
    assets: { ...doc.book.assets, 'p-0': { ...asset, ...facts } },
  }
}

describe('the edit journal asks no question twice or needlessly', () => {
  afterEach(() => {
    clearJournalQuestion()
  })

  it('an aside: record whose move was cut between its copy and its delete is asked about once; the leftover goes', async () => {
    const { db, host, journal } = world()
    const record = edited('disk-0', 'Kept aside', 3)
    db.map.set(foundKey(KEY, 3), record)
    db.map.set(`aside:${KEY}:3`, record)
    const taken = await journal.take(KEY, 'b1', { wait: true })
    assert(taken.read)
    expect(taken.found.map((f) => f.key)).toEqual([foundKey(KEY, 3)])
    expect([...db.map.keys()]).toEqual([foundKey(KEY, 3)])
    await recoverJournal(host)
    await asked().discard()
    await journal.idle()
    expect(getJournalQuestion()).toBeNull()
    expect([...db.map.keys()]).toEqual([])
    await recoverJournal(host)
    expect(getJournalQuestion()).toBeNull()
  })

  it('an aside: record of other content under a found: key already listed waits there: never asked twice, never lost', async () => {
    const { db, journal } = world()
    db.map.set(foundKey(KEY, 3), edited('disk-0', 'Copied', 3))
    db.map.set(`aside:${KEY}:3`, edited('disk-0', 'Other', 3))
    const taken = await journal.take(KEY, 'b1', { wait: true })
    assert(taken.read)
    expect(taken.found.map((f) => f.key)).toEqual([foundKey(KEY, 3)])
    expect([...db.map.keys()].sort()).toEqual([
      `aside:${KEY}:3`,
      foundKey(KEY, 3),
    ])
    // Once the copy is answered, the leftover moves there and is asked about.
    db.map.delete(foundKey(KEY, 3))
    const next = await journal.take(KEY, 'b1', { wait: true })
    assert(next.read)
    expect(next.found.map((f) => f.key)).toEqual([foundKey(KEY, 3)])
    expect([...db.map.keys()]).toEqual([foundKey(KEY, 3)])
  })

  it('a record applied after a slow check keeps the size, pixels and date the folder read measured meanwhile', async () => {
    const disk = { ...bigTrayBook(8, 4), id: 'b1' }
    const { db, doc, host } = world(disk)
    db.map.set(
      KEY,
      journalRecord({ ...disk, title: 'Crash edit' }, 'disk-1', null, 1),
    )
    const before = disk.assets['p-0']
    assert(before !== undefined)
    expect(before.byteSize).not.toBe(77)
    db.s.onGet = () => {
      measure(doc, { byteSize: 77, widthPx: 1234, mtimeMs: 42 })
    }
    await recoverJournal(host)
    expect(host.apply).toHaveBeenCalledOnce()
    expect(doc.book.title).toBe('Crash edit')
    expect(doc.book.assets['p-0']).toMatchObject({
      byteSize: 77,
      widthPx: 1234,
      mtimeMs: 42,
      relativePath: before.relativePath,
    })
  })

  it('a photo whose date and orientation are read during the check: the record is applied, nothing asked', async () => {
    const disk = { ...bigTrayBook(8, 4), id: 'b1' }
    const { db, doc, host } = world(disk)
    db.map.set(
      KEY,
      journalRecord({ ...disk, title: 'Crash edit' }, 'disk-1', null, 1),
    )
    db.s.onGet = () => {
      measure(doc, {
        capturedAt: '2026:07:01 10:00:00',
        orientation: 6,
        meta: { camera: 'X' },
      })
    }
    await recoverJournal(host)
    expect(getJournalQuestion()).toBeNull()
    expect(doc.book.title).toBe('Crash edit')
    expect(doc.book.assets['p-0']).toMatchObject({
      orientation: 6,
      capturedAt: '2026:07:01 10:00:00',
    })
  })

  /** A held page-leave record of the disk's book (no edit) with 40 more tray photos than the disk has. */
  function heldDiskRecord(local: Storage, disk: Book, base: string) {
    const stored = journalRecord(disk, base, null, 2)
    const text = JSON.parse(stored.book) as { photoList: { count: number } }
    text.photoList.count += 40
    local.setItem(
      LEFT(KEY),
      JSON.stringify({ ...stored, book: JSON.stringify(text), held: true }),
    )
  }

  it('a held page-leave record that is the disk’s book but for tray photos: no question, it goes', async () => {
    const { doc, local, host } = world()
    // Its base is not the disk's: the disk was saved since, so it would not be applied either.
    heldDiskRecord(local, doc.book, 'disk-0')
    await recoverJournal(host)
    expect(getJournalQuestion()).toBeNull()
    expect(host.apply).not.toHaveBeenCalled()
    expect(local.getItem(LEFT(KEY))).toBeNull()
  })

  it('beside a database record the disk moved on from, such a held record is not asked about too', async () => {
    const { db, doc, local, host } = world()
    db.map.set(KEY, edited('disk-0', 'Moved on', 1))
    heldDiskRecord(local, doc.book, 'disk-0')
    await recoverJournal(host)
    await asked().discard()
    await host.journal.idle()
    expect(getJournalQuestion()).toBeNull()
    expect(local.getItem(LEFT(KEY))).toBeNull()
    expect([...db.map.keys()]).toEqual([])
  })

  it('a record of a readable shape with broken book text is asked about as damaged, no line at each open; Discard drops it', async () => {
    const { db, host, said } = world()
    db.map.set(foundKey(KEY, 5), { ...edited('disk-0'), book: '{', at: 5 })
    await recoverJournal(host)
    expect(said).toEqual([])
    expect(asked().damaged).toBe(true)
    asked().dismiss()
    await recoverJournal(host)
    expect(said).toEqual([])
    await asked().discard()
    await host.journal.idle()
    expect(db.map.has(foundKey(KEY, 5))).toBe(false)
  })

  it('a book text of another shape or of another book is damaged too: asked about, no line', async () => {
    const other = journalRecord(makeBook({ id: 'b9' }), 'disk-0', null, 6)
    for (const book of ['{}', other.book]) {
      const { db, host, said } = world()
      db.map.set(foundKey(KEY, 6), { ...edited('disk-0'), book, at: 6 })
      await recoverJournal(host)
      expect(said).toEqual([])
      expect(asked().damaged).toBe(true)
      clearJournalQuestion()
    }
  })

  it('applied, a record keeps its own photos’ facts where the book open now has none, and its own path', () => {
    const disk = { ...bigTrayBook(8, 4), id: 'b1' }
    const p0 = disk.assets['p-0']
    assert(p0 !== undefined)
    const recorded = {
      ...disk,
      assets: {
        ...disk.assets,
        'p-0': { ...p0, relativePath: 'renamed.jpg' },
        extra: { ...p0, byteSize: 5 },
      },
    }
    const p1 = disk.assets['p-1']
    assert(p1 !== undefined)
    const current = {
      ...disk,
      assets: {
        ...disk.assets,
        'p-0': { ...p0, byteSize: 9 },
        'p-1': { ...p1, byteSize: 9 },
      },
    }
    const joined = withFileFacts(recorded, current)
    expect(joined.assets['p-0']).toMatchObject({
      relativePath: 'renamed.jpg',
      byteSize: p0.byteSize,
    })
    expect(joined.assets['p-1']?.byteSize).toBe(9)
    expect(joined.assets.extra?.byteSize).toBe(5)
    expect(joined.title).toBe(recorded.title)
  })

  it('applied after a crash, a relinked photo keeps the facts of the file it points to now', async () => {
    const disk = { ...bigTrayBook(6, 4), id: 'b1' }
    const p0 = disk.assets['p-0']
    assert(p0 !== undefined)
    const relinked: Asset = {
      sourceRootId: 'relink:1',
      relativePath: 'new/other.jpg',
      byteSize: 5,
      mtimeMs: 5,
      contentHash: 'b'.repeat(64),
      widthPx: 100,
      heightPx: 300,
      orientation: 6,
      capturedAt: '2020-01-01T00:00:00.000Z',
    }
    const { db, doc, host } = world(disk)
    db.map.set(
      KEY,
      journalRecord(
        { ...disk, assets: { ...disk.assets, 'p-0': relinked } },
        'disk-1',
        null,
        1,
      ),
    )
    await recoverJournal(host)
    expect(host.apply).toHaveBeenCalledOnce()
    expect(doc.book.assets['p-0']).toMatchObject(relinked)
  })

  it('a plain leave record that is the disk’s book but for tray photos goes too: nothing applied or asked', async () => {
    const { doc, local, host } = world()
    const stored = journalRecord(doc.book, 'disk-0', null, 2)
    const text = JSON.parse(stored.book) as { photoList: { count: number } }
    text.photoList.count += 40
    local.setItem(
      LEFT(KEY),
      JSON.stringify({ ...stored, book: JSON.stringify(text) }),
    )
    await recoverJournal(host)
    expect(getJournalQuestion()).toBeNull()
    expect(host.apply).not.toHaveBeenCalled()
    expect(local.getItem(LEFT(KEY))).toBeNull()
  })

  it('a plain leave record written at the same moment as the database’s does not win: the database’s is applied', async () => {
    const { db, doc, local, host } = world()
    db.map.set(KEY, edited('disk-1', 'Database', 5))
    local.setItem(LEFT(KEY), JSON.stringify(edited('disk-1', 'Leave', 5)))
    await recoverJournal(host)
    expect(doc.book.title).toBe('Database')
  })

  it('a record of a newer book schema under found: still waits for its build: told, not asked', async () => {
    const { db, host, said } = world()
    const readable = edited('disk-0')
    const book = JSON.parse(readable.book) as { schemaVersion: number }
    db.map.set(foundKey(KEY, 1), {
      ...readable,
      book: JSON.stringify({ ...book, schemaVersion: book.schemaVersion + 1 }),
    })
    await recoverJournal(host)
    expect(said).toEqual([OTHER_VERSION_KEPT])
    expect(getJournalQuestion()).toBeNull()
  })
})

/** Web Locks as a browser gives them: exclusive requests one after the other, shared ones held at once until
 *  their callback settles; `pending`: what `query` reports as waiting. */
function fakeLocks(pending: { name?: string }[] = []) {
  const held: { name: string; mode: LockMode }[] = []
  let tail: Promise<unknown> = Promise.resolve()
  const request = vi.fn(
    (
      name: string,
      options: LockOptions | (() => Promise<unknown>),
      callback?: () => Promise<unknown>,
    ) => {
      const run = typeof options === 'function' ? options : callback
      assert(run !== undefined)
      if (typeof options !== 'function' && options.mode === 'shared') {
        const lock = { name, mode: 'shared' as const }
        held.push(lock)
        return Promise.resolve()
          .then(run)
          .finally(() => {
            held.splice(held.indexOf(lock), 1)
          })
      }
      const result = tail.then(run)
      tail = result.catch(() => undefined)
      return result
    },
  )
  return {
    held,
    request,
    locks: {
      request,
      query: () => Promise.resolve({ held: [...held], pending }),
    } as unknown as LockManager,
  }
}

const useLocks = (locks: LockManager | null) => {
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: locks,
  })
}

describe('folder names held in use', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'locks')
  })
  const named = (...ids: string[]) =>
    ids.map((id) => ({ id, handle: { name: id } }))

  it('a page asks for the lock of a name once, holds it while it lives, and asks again after a refusal', async () => {
    const fake = fakeLocks()
    useLocks(fake.locks)
    holdFolderInUse('once')
    holdFolderInUse('once')
    expect(fake.request).toHaveBeenCalledOnce()
    await Promise.resolve()
    await Promise.resolve()
    expect(fake.held.map((l) => l.name)).toEqual([`${FOLDER_IN_USE_LOCK}once`])
    const refusing = vi.fn(() => Promise.reject(new Error('no')))
    useLocks({ request: refusing } as unknown as LockManager)
    holdFolderInUse('refused')
    await vi.waitFor(() => {
      expect(refusing).toHaveBeenCalledOnce()
    })
    await Promise.resolve()
    holdFolderInUse('refused')
    expect(refusing).toHaveBeenCalledTimes(2)
    useLocks(null)
    holdFolderInUse('none')
  })

  it('a prune keeps the names held or waiting and drops the rest; other locks and nameless ones count for none', async () => {
    const fake = fakeLocks([
      { name: `${FOLDER_IN_USE_LOCK}waiting` },
      { name: 'photobooks:other:gone' },
      {},
    ])
    useLocks(fake.locks)
    const db = memoryStore()
    db.map.set(FOLDERS_KEY, named('held', 'waiting', 'gone', 'used'))
    holdFolderInUse('held')
    await dropUnusedFolders(db.store, new Set(['used']))
    expect(db.map.get(FOLDERS_KEY)).toEqual(named('held', 'waiting', 'used'))
  })

  it('a lock list that cannot be read drops no name; no Web Locks: only the names records use stay', async () => {
    useLocks({
      request: fakeLocks().request,
      query: () => Promise.reject(new Error('gone')),
    } as unknown as LockManager)
    const db = memoryStore()
    db.map.set(FOLDERS_KEY, named('a', 'b'))
    await dropUnusedFolders(db.store, new Set())
    expect(db.map.get(FOLDERS_KEY)).toEqual(named('a', 'b'))
    useLocks(null)
    await dropUnusedFolders(db.store, new Set(['b']))
    expect(db.map.get(FOLDERS_KEY)).toEqual(named('b'))
  })

  it('a lock list with no held or waiting entries at all: only the names records use stay', async () => {
    useLocks({
      request: fakeLocks().request,
      query: () => Promise.resolve({}),
    } as unknown as LockManager)
    const db = memoryStore()
    db.map.set(FOLDERS_KEY, named('a', 'b'))
    await dropUnusedFolders(db.store, new Set(['a']))
    expect(db.map.get(FOLDERS_KEY)).toEqual(named('a'))
  })

  it('the naming tells its hold the name it finds or makes, inside the naming lock', async () => {
    const db = memoryStore()
    const hold = vi.fn()
    let inLock = false
    const lock = async <T>(run: () => Promise<T>) => {
      inLock = true
      try {
        return await run()
      } finally {
        inLock = false
      }
    }
    const holding = (id: string) => {
      hold(id, inLock)
    }
    const first = await journalFolderId(
      db.store,
      { name: 'L' },
      () => 'n1',
      lock,
      holding,
    )
    await journalFolderId(db.store, { name: 'L' }, () => 'n2', lock, holding)
    expect(first).toBe('n1')
    expect(hold.mock.calls).toEqual([
      ['n1', true],
      ['n1', true],
    ])
  })
})

describe('the folder names of the journal in the session', () => {
  const kill = () => {
    resetBookStore()
    resetProjectSessionForTests()
  }
  beforeEach(kill)
  afterEach(() => {
    kill()
    clearJournalQuestion()
    Reflect.deleteProperty(navigator, 'locks')
  })

  it('a book removed in another tab never drops the name of a folder open here with no record yet', async () => {
    const { held, locks } = fakeLocks()
    useLocks(locks)
    const db = memoryStore()
    const storage: MemoryLibraryStorage = createMemoryLibraryStorage()
    assert((await storage.createBook(bigTrayBook(4, 2))).ok)
    const session = createMemorySessionState()
    configureProjectSession({
      session,
      createStorage: () => storage,
      storageKey: memoryLocal(),
      leaveCopyStorage: memoryLocal(),
      editJournal: db.store,
      autosaveDebounceMs: 60_000,
    })
    assert(
      (
        await attachLibraryForTests({
          storage,
          session,
          handle: { name: 'Lib' },
          mode: 'browse',
        })
      ).ok,
    )
    assert((await tryActivateLibraryBookForTests('big')).ok)
    expect(getBookStoreSnapshot().book.id).toBe('big')
    await vi.waitFor(() => {
      expect(db.map.get(FOLDERS_KEY)).toHaveLength(1)
    })
    const named = db.map.get(FOLDERS_KEY) as { id: string }[]
    const id = named[0]?.id ?? ''
    expect(held.map((l) => l.name)).toContain(FOLDER_IN_USE_LOCK + id)
    // Another tab removes a book: no record names this folder, yet this page holds it in use.
    db.map.set(FOLDERS_KEY, [...named, { id: 'stale', handle: { name: 'X' } }])
    await dropUnusedFolders(db.store, new Set())
    expect(db.map.get(FOLDERS_KEY)).toEqual(named)
  })
})
