import assert from 'node:assert/strict'
import { describe, expect, it, vi } from 'vitest'
import type { Book } from '../../core'
import { makeBook } from '../../core/testing/fixtures'
import { smallBookJson } from '../../project/photoList'
import { bigTrayBook } from '../../project/photoList.test-helpers'
import {
  createEditJournal,
  followsFrom,
  foundKey,
  journalRecord,
  parseRecord,
  recordedBook,
  sameContent,
  type JournalRecord,
  type JournalStore,
} from './editJournal'

const KEY = 'lib/b1'

/** A journal database in memory; `gate` holds every write until it is let go. */
function memoryStore() {
  const map = new Map<string, JournalRecord>()
  const writes: string[] = []
  let fail = false
  let hold: Promise<void> | null = null
  const store: JournalStore = {
    get: (key) => Promise.resolve(map.get(key)),
    put: async (key, record) => {
      writes.push(`put ${key}`)
      await hold
      if (fail) throw new Error('QuotaExceededError')
      map.set(key, structuredClone(record))
    },
    del: async (key) => {
      writes.push(`del ${key}`)
      await hold
      if (fail) throw new Error('gone')
      map.delete(key)
    },
  }
  return {
    map,
    writes,
    store,
    failing: (on: boolean) => {
      fail = on
    },
    holdWrites: () => {
      let release: () => void = () => undefined
      hold = new Promise<void>((resolve) => {
        release = resolve
      })
      return () => {
        hold = null
        release()
      }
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

function setup(options: { store?: boolean } = {}) {
  const db = memoryStore()
  const local = memoryLocal()
  const doc = { book: makeBook({ id: 'b1', title: 'Lake' }), generation: 0 }
  const journal = createEditJournal({
    store: () => (options.store === false ? null : db.store),
    fallback: () => local,
    current: () => doc,
  })
  const edit = (patch: Partial<Book>) => {
    doc.book = { ...doc.book, ...patch }
    doc.generation += 1
    journal.edited()
  }
  journal.open(KEY, 'b1', 'disk-0', 0)
  journal.release(false)
  return { db, local, doc, journal, edit }
}

const titleIn = (record: JournalRecord | undefined) =>
  (JSON.parse(record?.book ?? '{}') as { title?: string }).title

describe('edit journal', () => {
  it('writes each edit at once, coalesces edits during a write, and removes the record when a save covers it', async () => {
    const { db, journal, edit } = setup()
    const release = db.holdWrites()
    edit({ title: 'One' })
    await Promise.resolve()
    // The first write is under way: the next two make one write after it.
    edit({ title: 'Two' })
    edit({ title: 'Three' })
    release()
    await journal.idle()
    await journal.idle()
    expect(db.writes).toEqual([`put ${KEY}`, `put ${KEY}`])
    expect(titleIn(db.map.get(KEY))).toBe('Three')
    expect(db.map.get(KEY)?.base).toBe('disk-0')
    expect(journal.confirmed()).toBe(true)

    journal.saved('b1', 3, 'disk-1')
    await journal.idle()
    expect(db.map.has(KEY)).toBe(false)
  })

  it('a save that ends with newer edits gives the record the new disk state; the state about to be written is named first', async () => {
    const { db, journal, edit } = setup()
    edit({ title: 'One' })
    await journal.idle()
    await journal.willWrite('b1', 'disk-1')
    expect(db.map.get(KEY)).toMatchObject({ base: 'disk-0', pending: 'disk-1' })
    edit({ title: 'Two' })
    journal.saved('b1', 1, 'disk-1')
    await journal.idle()
    await journal.idle()
    expect(db.map.get(KEY)).toMatchObject({ base: 'disk-1', pending: null })
    expect(titleIn(db.map.get(KEY))).toBe('Two')
  })

  it('a record follows from its base or from the state its save was writing, nothing else', () => {
    const record = journalRecord(makeBook({ id: 'b1' }), 'a', 'b', 1)
    expect(followsFrom(record, 'a')).toBe(true)
    expect(followsFrom(record, 'b')).toBe(true)
    expect(followsFrom(record, 'c')).toBe(false)
    expect(followsFrom(record, undefined)).toBe(false)
    expect(followsFrom({ ...record, pending: null }, 'b')).toBe(false)
  })

  it('a delete goes after a write under way, and no later edit writes the record again', async () => {
    const { db, journal, edit } = setup()
    const release = db.holdWrites()
    edit({ title: 'One' })
    const forgot = journal.forget(KEY)
    edit({ title: 'Two' })
    release()
    await forgot
    await journal.idle()
    expect(db.map.has(KEY)).toBe(false)
    expect(db.map.has(foundKey(KEY))).toBe(false)
    // The edit's turn comes after the forget began: it writes nothing.
    expect(db.writes).toEqual([`del ${KEY}`, `del ${foundKey(KEY)}`])
  })

  it('database full or gone: the edit is not confirmed, the leave keeps it in localStorage, and take finds it', async () => {
    const { db, local, journal, edit } = setup()
    db.failing(true)
    edit({ title: 'Kept' })
    await journal.idle()
    expect(journal.confirmed()).toBe(false)
    expect(journal.keepAtLeave()).toBe(true)
    db.failing(false)
    const taken = await journal.take(KEY, 'b1')
    expect(titleIn(taken.live ?? undefined)).toBe('Kept')
    expect(local.length).toBe(1)
  })

  it('without any database the leave still keeps the record, and the disk having it clears it', async () => {
    const { local, journal, edit } = setup({ store: false })
    edit({ title: 'Kept' })
    expect(journal.keepAtLeave()).toBe(true)
    expect(local.length).toBe(1)
    journal.saved('b1', 1, 'disk-1')
    await journal.idle()
    expect(local.length).toBe(0)
  })

  it('a database that never answers holds a save at most half a second', async () => {
    const { db, journal, edit } = setup()
    db.holdWrites()
    edit({ title: 'One' })
    const started = Date.now()
    await journal.willWrite('b1', 'disk-1')
    expect(Date.now() - started).toBeLessThan(2000)
  })

  it('a confirmed edit writes nothing to localStorage at a leave', async () => {
    const { local, journal, edit } = setup()
    edit({ title: 'One' })
    await journal.idle()
    expect(journal.keepAtLeave()).toBe(true)
    expect(local.length).toBe(0)
  })

  it('a book not followed yet is not confirmed', () => {
    const journal = createEditJournal({
      store: () => null,
      fallback: () => null,
      current: () => ({ book: makeBook({ id: 'b1' }), generation: 1 }),
    })
    expect(journal.confirmed()).toBe(false)
    expect(journal.keepAtLeave()).toBe(false)
  })

  it('writes nothing while the open check holds it', async () => {
    const db = memoryStore()
    const doc = { book: makeBook({ id: 'b1' }), generation: 0 }
    const journal = createEditJournal({
      store: () => db.store,
      fallback: () => null,
      current: () => doc,
    })
    journal.open(KEY, 'b1', 'disk-0', 0)
    doc.generation = 1
    journal.edited()
    await journal.idle()
    expect(db.writes).toEqual([])
    journal.release(false)
    await journal.idle()
    expect(db.writes).toEqual([`put ${KEY}`])
  })
})

describe('journal records', () => {
  it('drop a value of another shape or book', () => {
    const record = journalRecord(makeBook({ id: 'b1' }), null, null, 1)
    expect(parseRecord(record, 'b1')).toEqual(record)
    expect(parseRecord(record, 'b2')).toBeNull()
    expect(parseRecord({ ...record, version: 2 }, 'b1')).toBeNull()
    expect(parseRecord('{', 'b1')).toBeNull()
    expect(
      recordedBook({ ...record, book: '{' }, makeBook({ id: 'b1' })),
    ).toBeNull()
  })

  it('a book of 20,000 photos: the record holds the photos it uses, the join gives back the whole tray', () => {
    const big = bigTrayBook(20_000, 120)
    const edited = { ...big, title: 'Edited' }
    const record = journalRecord(edited, 'disk-0', null, 1)
    expect(record.book.length).toBeLessThan(100_000)
    const back = recordedBook(record, big)
    assert(back !== null, 'expected the book')
    expect(back.title).toBe('Edited')
    expect(back.gallery).toEqual(big.gallery)
    expect(Object.keys(back.assets)).toHaveLength(20_000)
    expect(sameContent(back, big)).toBe(false)
    expect(sameContent(back, back)).toBe(true)
  })

  it('the record is the small book.json the disk save writes, text for text', () => {
    // A tray photo matching a removed row stays in book.json; a tray id without a record is dropped.
    const tray = bigTrayBook(300, 20)
    const kept = tray.assets[tray.gallery[250] ?? '']
    assert(kept?.sourceRootId !== undefined && kept.relativePath !== undefined)
    const withRemoved: Book = {
      ...tray,
      gallery: [...tray.gallery, 'no-record'],
      removedPhotos: [
        {
          sourceRootId: kept.sourceRootId,
          relativePath: kept.relativePath,
          byteSize: kept.byteSize,
          mtimeMs: kept.mtimeMs,
        },
      ],
    }
    expect(journalRecord(withRemoved, null, null, 1).book).toContain(
      kept.relativePath,
    )
    for (const book of [
      bigTrayBook(300, 20),
      withRemoved,
      makeBook({ id: 'b1', title: 'Lake' }),
    ]) {
      expect(journalRecord(book, null, null, 1).book).toBe(
        JSON.stringify(smallBookJson(book)),
      )
    }
  })

  it('an edit costs the main thread less than 5 ms for the journal at 8,333 photos', () => {
    const big = bigTrayBook(8333, 120)
    journalRecord(big, 'disk-0', null, 0)
    const runs = Array.from({ length: 9 }, (_, i) => {
      const book = { ...big, title: `Edit ${String(i)}` }
      const started = performance.now()
      journalRecord(book, 'disk-0', null, i)
      return performance.now() - started
    }).sort((a, b) => a - b)
    expect(runs[4]).toBeLessThan(5)
  })
})

describe('edit journal edges', () => {
  const LOCAL_KEY = `photobooks:journal:${KEY}`

  function timed() {
    const db = memoryStore()
    const local = memoryLocal()
    const clock = { t: 0 }
    const doc = { book: makeBook({ id: 'b1', title: 'Lake' }), generation: 0 }
    const journal = createEditJournal({
      store: () => db.store,
      fallback: () => local,
      current: () => doc,
      now: () => clock.t,
    })
    const edit = (title: string) => {
      doc.book = { ...doc.book, title }
      doc.generation += 1
      journal.edited()
    }
    return { db, local, clock, doc, journal, edit }
  }

  it('the database store reads, writes and deletes through the session database', async () => {
    const map = new Map<string, unknown>()
    const { journalStoreFromIdb } = await import('./editJournal')
    const store = journalStoreFromIdb({
      get: (key) =>
        Promise.resolve(
          map.has(key)
            ? { present: true, value: map.get(key) }
            : { present: false },
        ),
      set: (key, value) => {
        map.set(key, value)
        return Promise.resolve()
      },
      del: (key) => {
        map.delete(key)
        return Promise.resolve()
      },
      keys: () => Promise.resolve([...map.keys()]),
      runReadwrite: () => Promise.resolve(),
    })
    const record = journalRecord(makeBook({ id: 'b1' }), 's', null, 1)
    expect(await store.get(KEY)).toBeUndefined()
    await store.put(KEY, record)
    expect(await store.get(KEY)).toEqual(record)
    await store.del(KEY)
    expect(map.size).toBe(0)
  })

  it('localStorage full or broken: the leave record is not kept, and a broken one reads as none', async () => {
    const { readLeaveRecord, writeLeaveRecord } = await import('./leaveCopy')
    const full = memoryLocal()
    full.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
    expect(writeLeaveRecord(full, KEY, { a: 1 })).toBe(false)
    const broken = memoryLocal()
    broken.setItem(`photobooks:journal:${KEY}`, '{')
    expect(readLeaveRecord(broken, KEY)).toBeNull()
    expect(readLeaveRecord(broken, 'none')).toBeNull()
    expect(writeLeaveRecord(broken, KEY, { a: 1 })).toBe(true)
    expect(readLeaveRecord(broken, KEY)).toEqual({ a: 1 })
  })

  it('release with nothing open does nothing; a disk tray id without a record is left out of the join', async () => {
    const { db, journal } = timed()
    journal.release(true)
    await journal.idle()
    expect(db.writes).toEqual([])
    const disk = makeBook({ id: 'b1' })
    const joined = recordedBook(journalRecord(disk, 's', null, 1), {
      ...disk,
      gallery: ['ghost'],
    })
    expect(joined?.gallery).toEqual([])
  })

  it('a record that does not parse as the book is none', () => {
    const disk = makeBook({ id: 'b1' })
    const good = journalRecord(disk, 's', null, 1)
    expect(recordedBook({ ...good, book: '{' }, disk)).toBeNull()
    expect(
      recordedBook(
        journalRecord(makeBook({ id: 'other' }), 's', null, 1),
        disk,
      ),
    ).toBeNull()
    expect(parseRecord({ ...good, base: 3 }, 'b1')).toBeNull()
    expect(parseRecord({ ...good, pending: {} }, 'b1')).toBeNull()
    expect(parseRecord({ ...good, at: '1' }, 'b1')).toBeNull()
    expect(parseRecord({ ...good, base: null }, 'b1')?.base).toBeNull()
  })

  it('a failed write waits 2 s before the next try, and the save meanwhile does not wait', async () => {
    const { db, clock, journal, edit } = timed()
    journal.open(KEY, 'b1', 'disk-0', 0)
    journal.release(false)
    db.failing(true)
    edit('One')
    await journal.idle()
    expect(db.writes).toEqual([`put ${KEY}`])
    expect(journal.confirmed()).toBe(false)
    db.failing(false)
    clock.t = 1999
    edit('Two')
    expect(journal.willWrite('b1', 'disk-1')).toBeUndefined()
    await journal.idle()
    expect(db.writes).toHaveLength(1)
    clock.t = 2000
    edit('Three')
    await journal.idle()
    expect(titleIn(db.map.get(KEY))).toBe('Three')
    expect(db.map.get(KEY)?.pending).toBe('disk-1')
    expect(journal.confirmed()).toBe(true)
  })

  it('the record is written again when only its pending state changes, and not when nothing changed', async () => {
    const { db, journal, edit } = timed()
    journal.open(KEY, 'b1', 'disk-0', 0)
    journal.release(false)
    edit('One')
    await journal.idle()
    journal.edited()
    await journal.idle()
    expect(db.writes).toEqual([`put ${KEY}`])
    await journal.willWrite('b1', 'disk-1')
    expect(db.writes).toEqual([`put ${KEY}`, `put ${KEY}`])
    expect(db.map.get(KEY)?.pending).toBe('disk-1')
    expect(journal.willWrite('other', 'x')).toBeUndefined()
  })

  it('confirmed: nothing open, a closed book, another book in the editor, and a save that covered the edit', async () => {
    const { db, doc, journal, edit } = timed()
    expect(journal.confirmed()).toBe(false)
    expect(journal.openedKey()).toBeNull()
    journal.open(KEY, 'b1', 'disk-0', 0)
    expect(journal.openedKey()).toBe(KEY)
    journal.release(false)
    expect(journal.confirmed()).toBe(true)
    edit('One')
    expect(journal.confirmed()).toBe(false)
    journal.saved('b1', 1, 'disk-1')
    expect(journal.confirmed()).toBe(true)
    await journal.idle()
    expect(db.map.has(KEY)).toBe(false)
    doc.book = makeBook({ id: 'b2' })
    expect(journal.confirmed()).toBe(false)
    expect(journal.keepAtLeave()).toBe(false)
    doc.book = makeBook({ id: 'b1' })
    await journal.forget(KEY)
    expect(journal.confirmed()).toBe(true)
  })

  it('a record kept from before the open is removed by the first save', async () => {
    const { db, doc, journal } = timed()
    db.map.set(KEY, journalRecord(makeBook({ id: 'b1' }), 'disk-0', null, 1))
    journal.open(KEY, 'b1', 'disk-0', 0)
    // The recovery applies the record: an edit the disk has not got.
    doc.generation = 1
    journal.release(true)
    await journal.idle()
    expect(db.map.has(KEY)).toBe(true)
    journal.saved('b1', 1, 'disk-1')
    await journal.idle()
    expect(db.map.has(KEY)).toBe(false)
  })

  it('at a leave the unconfirmed edit goes to localStorage; without one nothing is kept', async () => {
    const { local, journal, edit, db } = timed()
    journal.open(KEY, 'b1', 'disk-0', 0)
    journal.release(false)
    const release = db.holdWrites()
    edit('One')
    expect(journal.keepAtLeave()).toBe(true)
    expect(local.getItem(LOCAL_KEY)).toContain('One')
    release()
    await journal.idle()
    expect(local.getItem(LOCAL_KEY)).toBeNull()

    const none = createEditJournal({
      store: () => null,
      fallback: () => null,
      current: () => ({ book: makeBook({ id: 'b1' }), generation: 1 }),
    })
    none.open(KEY, 'b1', 'disk-0', 0)
    none.release(false)
    expect(none.keepAtLeave()).toBe(false)
  })

  it('take: the newer of the database and localStorage; an older leave record loses; a database read that throws is none', async () => {
    const { db, local, journal } = timed()
    const older = journalRecord(
      makeBook({ id: 'b1', title: 'Old' }),
      's',
      null,
      1,
    )
    const newer = journalRecord(
      makeBook({ id: 'b1', title: 'New' }),
      's',
      null,
      2,
    )
    db.map.set(KEY, newer)
    local.setItem(LOCAL_KEY, JSON.stringify(older))
    expect(titleIn((await journal.take(KEY, 'b1')).live ?? undefined)).toBe(
      'New',
    )
    db.map.set(KEY, older)
    local.setItem(LOCAL_KEY, JSON.stringify(newer))
    expect(titleIn((await journal.take(KEY, 'b1')).live ?? undefined)).toBe(
      'New',
    )
    local.setItem(LOCAL_KEY, JSON.stringify({ ...newer, at: 1 }))
    expect(titleIn((await journal.take(KEY, 'b1')).live ?? undefined)).toBe(
      'Old',
    )

    const broken = createEditJournal({
      store: () => ({
        get: () => Promise.reject(new Error('gone')),
        put: () => Promise.resolve(),
        del: () => Promise.resolve(),
      }),
      fallback: () => null,
      current: () => ({ book: makeBook({ id: 'b1' }), generation: 0 }),
    })
    expect(await broken.take(KEY, 'b1')).toEqual({ live: null, found: null })
  })

  it('park, drop, replace and forget each reach the database and clear the leave record', async () => {
    const { db, local, journal } = timed()
    const record = journalRecord(makeBook({ id: 'b1' }), 's', null, 1)
    local.setItem(LOCAL_KEY, JSON.stringify(record))
    db.map.set(KEY, record)
    await journal.park(KEY, record)
    expect([...db.map.keys()]).toEqual([foundKey(KEY)])
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    await journal.dropFound(KEY)
    expect(db.map.size).toBe(0)
    local.setItem(LOCAL_KEY, '{}')
    await journal.replace(KEY, record)
    expect(db.map.get(KEY)).toEqual(record)
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    local.setItem(LOCAL_KEY, '{}')
    await journal.dropLive(KEY)
    expect(db.map.size).toBe(0)
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    db.map.set(KEY, record)
    db.map.set(foundKey(KEY), record)
    local.setItem(LOCAL_KEY, '{}')
    await journal.forget(KEY)
    expect(db.map.size).toBe(0)
    expect(local.getItem(LOCAL_KEY)).toBeNull()

    // Without a database: the leave record still goes.
    const bare = createEditJournal({
      store: () => null,
      fallback: () => local,
      current: () => ({ book: makeBook({ id: 'b1' }), generation: 0 }),
    })
    local.setItem(LOCAL_KEY, '{}')
    await bare.park(KEY, record)
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    local.setItem(LOCAL_KEY, '{}')
    await bare.forget(KEY)
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    local.setItem(LOCAL_KEY, '{}')
    await bare.dropLive(KEY)
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    local.setItem(LOCAL_KEY, '{}')
    await bare.replace(KEY, record)
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    await bare.dropFound(KEY)
  })

  it('a question record has its own key; a stored value that is no object, or has no book text, is none', () => {
    expect(foundKey(KEY)).toBe('found:lib/b1')
    const good = journalRecord(makeBook({ id: 'b1' }), 's', null, 1)
    expect(parseRecord(undefined, 'b1')).toBeNull()
    expect(parseRecord(null, 'b1')).toBeNull()
    expect(parseRecord({ ...good, book: 5 }, 'b1')).toBeNull()
  })

  it('a fresh load of the module reads records and leaves no timer behind a database read', async () => {
    vi.resetModules()
    const fresh = await import('./editJournal')
    const record = fresh.journalRecord(makeBook({ id: 'b1' }), 's', null, 1)
    expect(fresh.parseRecord(record, 'b1')).toEqual(record)
    vi.useFakeTimers()
    try {
      const db = memoryStore()
      db.map.set(KEY, record)
      const journal = fresh.createEditJournal({
        store: () => db.store,
        fallback: () => null,
        current: () => ({ book: makeBook({ id: 'b1' }), generation: 0 }),
      })
      expect((await journal.take(KEY, 'b1')).live).toEqual(record)
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a save of an older edit gives the record already written its new disk state', async () => {
    const { db, journal, edit } = setup()
    edit({ title: 'One' })
    await journal.idle()
    edit({ title: 'Two' })
    await journal.idle()
    journal.saved('b1', 1, 'disk-1')
    await journal.idle()
    expect(db.map.get(KEY)).toMatchObject({ base: 'disk-1', pending: null })
    expect(titleIn(db.map.get(KEY))).toBe('Two')
  })

  it('without a database a leave record stays through later edits until the disk has them', async () => {
    const { local, journal, edit } = setup({ store: false })
    edit({ title: 'Kept' })
    expect(journal.keepAtLeave()).toBe(true)
    edit({ title: 'More' })
    await journal.idle()
    expect(local.length).toBe(1)
  })

  it('a database that comes back takes the next edit at once (no database is no failed write)', async () => {
    const db = memoryStore()
    let on = false
    const doc = { book: makeBook({ id: 'b1' }), generation: 0 }
    const journal = createEditJournal({
      store: () => (on ? db.store : null),
      fallback: () => null,
      current: () => doc,
      now: () => 0,
    })
    journal.open(KEY, 'b1', 'disk-0', 0)
    journal.release(false)
    doc.generation = 1
    journal.edited()
    await journal.idle()
    on = true
    doc.generation = 2
    journal.edited()
    await journal.idle()
    expect(db.writes).toEqual([`put ${KEY}`])
  })

  it('a write that lands after the book was opened again leaves the new open’s leave record', async () => {
    const { db, local, journal, edit } = timed()
    journal.open(KEY, 'b1', 'disk-0', 0)
    journal.release(false)
    const release = db.holdWrites()
    edit('One')
    await vi.waitFor(() => {
      expect(db.writes).toEqual([`put ${KEY}`])
    })
    journal.open(KEY, 'b1', 'disk-0', 0)
    expect(journal.keepAtLeave()).toBe(true)
    release()
    await journal.idle()
    expect(local.getItem(LOCAL_KEY)).toContain('One')
  })

  it('edits during a write make one more turn, each turn reading the book once', async () => {
    const db = memoryStore()
    const doc = { book: makeBook({ id: 'b1' }), generation: 0 }
    let reads = 0
    const journal = createEditJournal({
      store: () => db.store,
      fallback: () => null,
      current: () => {
        reads += 1
        return doc
      },
    })
    journal.open(KEY, 'b1', 'disk-0', 0)
    journal.release(false)
    await journal.idle()
    reads = 0
    const release = db.holdWrites()
    const edit = (title: string) => {
      doc.book = { ...doc.book, title }
      doc.generation += 1
      journal.edited()
    }
    edit('One')
    await Promise.resolve()
    edit('Two')
    edit('Three')
    release()
    await journal.idle()
    await journal.idle()
    expect(reads).toBe(2)
    expect(titleIn(db.map.get(KEY))).toBe('Three')
  })

  it('a forgotten book counts as confirmed even with an edit the database refused', async () => {
    const { db, journal, edit } = timed()
    journal.open(KEY, 'b1', 'disk-0', 0)
    journal.release(false)
    db.failing(true)
    edit('One')
    await journal.idle()
    expect(journal.confirmed()).toBe(false)
    await journal.forget(KEY)
    expect(journal.confirmed()).toBe(true)
  })

  it('a record kept at the open goes when a save lands before the first write turn', async () => {
    const { db, doc, journal } = timed()
    db.map.set(KEY, journalRecord(makeBook({ id: 'b1' }), 'disk-0', null, 1))
    journal.open(KEY, 'b1', 'disk-0', 0)
    doc.generation = 1
    journal.release(true)
    journal.saved('b1', 1, 'disk-1')
    await journal.idle()
    expect(db.map.has(KEY)).toBe(false)
  })

  it('a kept record is older than the applied edit: it is not confirmed until written again', async () => {
    const { db, doc, journal } = timed()
    journal.open(KEY, 'b1', null, 0)
    doc.generation = 1
    journal.release(true)
    expect(journal.confirmed()).toBe(false)
    await journal.idle()
    expect(db.writes).toEqual([`put ${KEY}`])
    expect(journal.confirmed()).toBe(true)
  })

  it('a save waits half a second at most for a held journal write, and leaves no timer once the write is in', async () => {
    vi.useFakeTimers()
    try {
      const { db, journal, edit } = setup()
      await journal.idle()
      const release = db.holdWrites()
      edit({ title: 'One' })
      let done = false
      void journal.willWrite('b1', 'disk-1')?.then(() => {
        done = true
      })
      await vi.advanceTimersByTimeAsync(499)
      expect(done).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect(done).toBe(true)
      release()
      await vi.runAllTimersAsync()
      edit({ title: 'Two' })
      await journal.willWrite('b1', 'disk-2')
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a leave with nothing open keeps nothing', () => {
    const journal = createEditJournal({
      store: () => null,
      fallback: () => memoryLocal(),
      current: () => ({ book: makeBook({ id: 'b1' }), generation: 1 }),
    })
    expect(journal.keepAtLeave()).toBe(false)
  })
})
