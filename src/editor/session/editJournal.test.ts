import assert from 'node:assert/strict'
import { describe, expect, it, vi } from 'vitest'
import type { Book } from '../../core'
import { makeBook, makeFrame } from '../../core/testing/fixtures'
import { smallBookJson } from '../../project/photoList'
import { bigTrayBook } from '../../project/photoList.test-helpers'
import {
  createEditJournal,
  journalKey,
  unknownFolderKey,
  followsFrom,
  foundKey,
  journalRecord,
  parseRecord,
  recordedBook,
  sameContent,
  type JournalRecord,
  type JournalStore,
  type TakenRecords,
} from './editJournal'

const KEY = 'lib/b1'
/** The key an older build set a value aside under: such values move under `found:`. */
const asideKey = (key: string, at: number) => `aside:${key}:${String(at)}`

/** A journal database in memory; `gate` holds every write until it is let go. */
function memoryStore() {
  const map = new Map<string, JournalRecord>()
  const writes: string[] = []
  let fail = false
  let hold: Promise<void> | null = null
  const store: JournalStore = {
    get: (key) => Promise.resolve(map.get(key)),
    keys: () => Promise.resolve([...map.keys()]),
    put: async (key, record) => {
      writes.push(`put ${key}`)
      await hold
      if (fail) throw new Error('QuotaExceededError')
      map.set(key, structuredClone(record) as JournalRecord)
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
  journal.release(journal.open(KEY, 'b1', 'disk-0', 0), 'none')
  return { db, local, doc, journal, edit }
}

const titleIn = (record: JournalRecord | undefined) =>
  (JSON.parse(record?.book ?? '{}') as { title?: string }).title

/** The records of a take the database answered. */
function need(taken: TakenRecords): Extract<TakenRecords, { read: true }> {
  assert(taken.read, 'expected the database read')
  return taken
}

/** The newest of the database's record and a leave's (what the shelf takes). */
const newest = (taken: TakenRecords) => {
  const { live, left } = need(taken)
  return left !== null && (live === null || left.at > live.at) ? left : live
}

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
    expect(db.map.size).toBe(0)
    // The edit's turn comes after the forget began: it writes nothing.
    expect(db.writes).toEqual([`del ${KEY}`])
  })

  it('database full or gone: the edit is not confirmed, the leave keeps it in localStorage, and take finds it', async () => {
    const { db, local, journal, edit } = setup()
    db.failing(true)
    edit({ title: 'Kept' })
    await journal.idle()
    expect(journal.confirmed()).toBe(false)
    expect(journal.keepAtLeave()).toBe(true)
    db.failing(false)
    const taken = need(await journal.take(KEY, 'b1', { wait: true }))
    expect(titleIn(taken.left ?? undefined)).toBe('Kept')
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
    const opened = journal.open(KEY, 'b1', 'disk-0', 0)
    doc.generation = 1
    journal.edited()
    await journal.idle()
    expect(db.writes).toEqual([])
    journal.release(opened, 'none')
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

  it('the record lists the photos in the order of their records, whatever the pages show first', () => {
    const tray = bigTrayBook(40, 8)
    // The second spread (p-4…p-7) comes first; a master shows p-30 and a photo that is gone.
    const book: Book = {
      ...tray,
      spreads: [...tray.spreads].reverse(),
      parents: [
        {
          id: 'm',
          name: 'Master',
          guides: [],
          frames: [
            makeFrame({ id: 'm-f0', assetId: 'gone' }),
            makeFrame({ id: 'm-f1', z: 1, assetId: 'p-30' }),
          ],
        },
      ],
    }
    const text = journalRecord(book, null, null, 1).book
    expect(text).toBe(JSON.stringify(smallBookJson(book)))
    const { assets } = JSON.parse(text) as Book
    expect(Object.keys(assets)).toEqual([
      ...Array.from({ length: 8 }, (_, i) => `p-${String(i)}`),
      'p-30',
    ])
  })

  it('the photo records are listed once per assets map: an edit that keeps the map keeps their order', () => {
    const book = bigTrayBook(40, 8)
    const first = journalRecord(book, null, null, 1).book
    // Never done by the app (every photo edit copies the map): a record moved to the end in place.
    const moved = book.assets['p-0']
    assert(moved !== undefined, 'expected the photo')
    delete book.assets['p-0']
    book.assets['p-0'] = moved
    expect(journalRecord(book, null, null, 1).book).toBe(first)
    const copied = { ...book, assets: { ...book.assets } }
    expect(journalRecord(copied, null, null, 1).book).not.toBe(first)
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
    expect(await store.keys()).toEqual([KEY])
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

  it('release of an open that is not the current one does nothing; a disk tray id without a record is left out of the join', async () => {
    const { db, doc, journal } = timed()
    const left = journal.open(KEY, 'b1', 'disk-0', 0)
    journal.open('lib/b2', 'b1', 'disk-0', 0)
    doc.generation = 1
    journal.release(left, 'kept')
    await journal.idle()
    expect(db.writes).toEqual([])
    expect(journal.isOpen(left)).toBe(false)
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
    journal.release(journal.open(KEY, 'b1', 'disk-0', 0), 'none')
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

  it('after a failed write the delete of a covering save does not wait, and a failed write is tried again by itself', async () => {
    vi.useFakeTimers()
    try {
      const { db, clock, journal, edit } = timed()
      journal.release(journal.open(KEY, 'b1', 'disk-0', 0), 'none')
      edit('One')
      await journal.idle()
      expect(titleIn(db.map.get(KEY))).toBe('One')
      // The next write fails: the record in the database holds an older edit.
      db.failing(true)
      edit('Two')
      await journal.idle()
      db.failing(false)
      // The person undoes back to the disk's book and a save covers it: the old record goes at once.
      journal.saved('b1', 2, 'disk-1')
      await journal.idle()
      expect(db.map.has(KEY)).toBe(false)

      // Past the wait, the next write is tried and fails again.
      clock.t = 2000
      db.failing(true)
      edit('Three')
      await journal.idle()
      db.failing(false)
      expect(db.map.has(KEY)).toBe(false)
      // No later edit: the retry comes by itself once the wait is over.
      clock.t = 4000
      await vi.advanceTimersByTimeAsync(2000)
      await journal.idle()
      expect(titleIn(db.map.get(KEY))).toBe('Three')
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a retry still too early waits again; one timer at a time', async () => {
    vi.useFakeTimers()
    try {
      const { db, clock, journal, edit } = timed()
      journal.release(journal.open(KEY, 'b1', 'disk-0', 0), 'none')
      db.failing(true)
      edit('One')
      await journal.idle()
      db.failing(false)
      edit('Two')
      await journal.idle()
      expect(vi.getTimerCount()).toBe(1)
      // The timer fires early (the clock says 1 s): it waits once more.
      clock.t = 1000
      await vi.advanceTimersByTimeAsync(2000)
      expect(db.map.has(KEY)).toBe(false)
      expect(vi.getTimerCount()).toBe(1)
      clock.t = 2000
      await vi.advanceTimersByTimeAsync(1000)
      await journal.idle()
      expect(titleIn(db.map.get(KEY))).toBe('Two')
    } finally {
      vi.useRealTimers()
    }
  })

  it('a check that could not read the database: this open never writes or deletes the record, and a leave marks its own', async () => {
    const { db, local, doc, journal } = timed()
    const old = journalRecord(
      makeBook({ id: 'b1', title: 'Old' }),
      'disk-0',
      null,
      1,
    )
    db.map.set(KEY, old)
    const opened = journal.open(KEY, 'b1', 'disk-0', 0)
    journal.release(opened, 'blind')
    doc.book = { ...doc.book, title: 'New' }
    doc.generation = 1
    journal.edited()
    await journal.idle()
    expect(journal.willWrite('b1', 'disk-1')).toBeUndefined()
    journal.saved('b1', 1, 'disk-1')
    await journal.idle()
    doc.generation = 2
    journal.edited()
    await journal.idle()
    expect(db.writes).toEqual([])
    expect(db.map.get(KEY)).toEqual(old)
    expect(journal.keepAtLeave()).toBe(true)
    expect(JSON.parse(local.getItem(LOCAL_KEY) ?? '{}')).toMatchObject({
      held: true,
    })
  })

  it('a leave while the check holds the journal marks its record; after the check it does not', () => {
    const { local, doc, journal } = timed()
    const opened = journal.open(KEY, 'b1', 'disk-0', 0)
    doc.generation = 1
    expect(journal.keepAtLeave()).toBe(true)
    expect(JSON.parse(local.getItem(LOCAL_KEY) ?? '{}')).toMatchObject({
      held: true,
    })
    journal.release(opened, 'none')
    expect(journal.keepAtLeave()).toBe(true)
    expect(local.getItem(LOCAL_KEY)).not.toContain('held')
  })

  it('an unknown-folder key writes no database record until the open is rekeyed', async () => {
    const { db, local, doc, journal } = timed()
    const opened = journal.open('?lib/b1', 'b1', 'disk-0', 0)
    journal.release(opened, 'none')
    doc.generation = 1
    journal.edited()
    await journal.idle()
    expect(journal.willWrite('b1', 'disk-1')).toBeUndefined()
    expect(db.writes).toEqual([])
    expect(journal.keepAtLeave()).toBe(true)
    expect(local.getItem('photobooks:journal:?lib/b1')).not.toBeNull()
    journal.rekey(journal.open('other', 'b1', null, 0), KEY)
    journal.rekey(opened, 'lost')
    expect(journal.openedKey()).toBe(KEY)
    journal.edited()
    await journal.idle()
    expect(db.writes).toEqual([])
  })

  it('the record is written again when only its pending state changes, and not when nothing changed', async () => {
    const { db, journal, edit } = timed()
    journal.release(journal.open(KEY, 'b1', 'disk-0', 0), 'none')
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
    const opened = journal.open(KEY, 'b1', 'disk-0', 0)
    expect(journal.openedKey()).toBe(KEY)
    journal.release(opened, 'none')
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
    const opened = journal.open(KEY, 'b1', 'disk-0', 0)
    // The recovery applies the record: an edit the disk has not got.
    doc.generation = 1
    journal.release(opened, 'kept')
    await journal.idle()
    expect(db.map.has(KEY)).toBe(true)
    journal.saved('b1', 1, 'disk-1')
    await journal.idle()
    expect(db.map.has(KEY)).toBe(false)
  })

  it('at a leave the unconfirmed edit goes to localStorage; without one nothing is kept', async () => {
    const { local, journal, edit, db } = timed()
    journal.release(journal.open(KEY, 'b1', 'disk-0', 0), 'none')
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
    none.release(none.open(KEY, 'b1', 'disk-0', 0), 'none')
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
    const wait = { wait: true }
    db.map.set(KEY, newer)
    local.setItem(LOCAL_KEY, JSON.stringify(older))
    expect(
      titleIn(newest(await journal.take(KEY, 'b1', wait)) ?? undefined),
    ).toBe('New')
    db.map.set(KEY, older)
    local.setItem(LOCAL_KEY, JSON.stringify(newer))
    expect(
      titleIn(newest(await journal.take(KEY, 'b1', wait)) ?? undefined),
    ).toBe('New')
    local.setItem(LOCAL_KEY, JSON.stringify({ ...newer, at: 1 }))
    expect(
      titleIn(newest(await journal.take(KEY, 'b1', wait)) ?? undefined),
    ).toBe('Old')
    // A leave's record written while the open check held the journal is marked as such.
    local.setItem(LOCAL_KEY, JSON.stringify({ ...newer, held: true }))
    expect(need(await journal.take(KEY, 'b1', wait)).leftHeld).toBe(true)
    local.setItem(LOCAL_KEY, JSON.stringify({ ...newer, held: 'yes' }))
    expect(need(await journal.take(KEY, 'b1', wait)).leftHeld).toBe(false)
    // The unknown-folder record is read only when asked for.
    local.setItem(`photobooks:journal:?lib/b1`, JSON.stringify(newer))
    expect(need(await journal.take(KEY, 'b1', wait)).loose).toBeNull()
    expect(
      need(await journal.take(KEY, 'b1', { wait: true, loose: '?lib/b1' }))
        .loose,
    ).toEqual(newer)

    const broken = createEditJournal({
      store: () => ({
        get: () => Promise.reject(new Error('gone')),
        put: () => Promise.resolve(),
        del: () => Promise.resolve(),
        keys: () => Promise.resolve([]),
      }),
      fallback: () => null,
      current: () => ({ book: makeBook({ id: 'b1' }), generation: 0 }),
    })
    // A read that throws is not "no record": nothing is known.
    expect(await broken.take(KEY, 'b1', wait)).toEqual({ read: false })
    const noKeys = createEditJournal({
      store: () => ({
        ...db.store,
        keys: () => Promise.reject(new Error('gone')),
      }),
      fallback: () => null,
      current: () => ({ book: makeBook({ id: 'b1' }), generation: 0 }),
    })
    expect(await noKeys.take(KEY, 'b1', wait)).toEqual({ read: false })
  })

  it('take: a value of another version is foreign; found records come newest first, an unreadable one as null', async () => {
    const { db, journal } = timed()
    const record = journalRecord(makeBook({ id: 'b1' }), 's', null, 5)
    db.map.set(KEY, { version: 2, bookId: 'b1' } as unknown as JournalRecord)
    db.map.set(foundKey(KEY, 3), { ...record, at: 3 })
    db.map.set(foundKey(KEY, 12), { ...record, at: 12 })
    db.map.set(foundKey(KEY, 7), { version: 9 } as unknown as JournalRecord)
    db.map.set(foundKey('lib/b10', 9), record)
    const taken = need(await journal.take(KEY, 'b1', { wait: true }))
    expect(taken.live).toBeNull()
    expect(taken.foreign).toEqual({ version: 2, bookId: 'b1' })
    expect(taken.found.map((f) => [f.key, f.record?.at ?? null])).toEqual([
      [foundKey(KEY, 12), 12],
      [foundKey(KEY, 7), null],
      [foundKey(KEY, 3), 3],
    ])
    db.map.clear()
    expect(
      need(await journal.take(KEY, 'b1', { wait: true })).foreign,
    ).toBeUndefined()
    // A record of this version is live, never foreign.
    db.map.set(KEY, record)
    const read = need(await journal.take(KEY, 'b1', { wait: true }))
    expect([read.live, read.foreign]).toEqual([record, undefined])
    // An unknown-folder key has nothing in the database, so no found records.
    db.map.set(foundKey('?lib/b1', 3), record)
    expect(
      need(await journal.take('?lib/b1', 'b1', { wait: true })).found,
    ).toEqual([])
  })

  it('take without waiting: a database slower than a second is not read; with waiting it is', async () => {
    vi.useFakeTimers()
    try {
      const db = memoryStore()
      const record = journalRecord(makeBook({ id: 'b1' }), 's', null, 5)
      let answer: (value: unknown) => void = () => undefined
      const slow: JournalStore = {
        ...db.store,
        get: () =>
          new Promise((resolve) => {
            answer = resolve
          }),
      }
      const journal = createEditJournal({
        store: () => slow,
        fallback: () => null,
        current: () => ({ book: makeBook({ id: 'b1' }), generation: 0 }),
      })
      const shelf = journal.take(KEY, 'b1', { wait: false })
      await vi.advanceTimersByTimeAsync(1000)
      expect(await shelf).toEqual({ read: false })
      const opening = journal.take(KEY, 'b1', { wait: true })
      await vi.advanceTimersByTimeAsync(5000)
      answer(record)
      expect(need(await opening).live).toEqual(record)
      const hung: JournalStore = {
        ...db.store,
        keys: () => new Promise(() => undefined),
      }
      const keyless = createEditJournal({
        store: () => hung,
        fallback: () => null,
        current: () => ({ book: makeBook({ id: 'b1' }), generation: 0 }),
      })
      const late = keyless.take(KEY, 'b1', { wait: false })
      await vi.advanceTimersByTimeAsync(1000)
      expect(await late).toEqual({ read: false })
    } finally {
      vi.useRealTimers()
    }
  })

  it('park, drop, replace and forget each reach the database and clear the leave record', async () => {
    const { db, local, journal } = timed()
    const record = journalRecord(makeBook({ id: 'b1' }), 's', null, 1)
    local.setItem(LOCAL_KEY, JSON.stringify(record))
    db.map.set(KEY, record)
    // Park adds the question's record and touches nothing else.
    await journal.park(KEY, record)
    expect([...db.map.keys()]).toEqual([KEY, foundKey(KEY, 1)])
    expect(local.getItem(LOCAL_KEY)).not.toBeNull()
    await journal.park(KEY, { ...record, at: 2 })
    expect(db.map.size).toBe(3)
    await journal.dropFound(foundKey(KEY, 1))
    await journal.dropFound(foundKey(KEY, 2))
    await journal.dropLive(KEY)
    expect(db.map.size).toBe(0)
    // A value of another version moves to a key of its own; the book's key is free.
    db.map.set(KEY, record)
    await journal.setAside(KEY, { version: 2 }, 9)
    expect([...db.map.entries()]).toEqual([[foundKey(KEY, 9), { version: 2 }]])
    db.map.clear()
    local.setItem(LOCAL_KEY, JSON.stringify(record))
    journal.clearLocal(LOCAL_KEY.slice('photobooks:journal:'.length))
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    local.setItem(LOCAL_KEY, '{}')
    await journal.replace(KEY, record)
    expect(db.map.get(KEY)).toEqual(record)
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    local.setItem(LOCAL_KEY, '{}')
    await journal.dropLive(KEY)
    expect(db.map.size).toBe(0)
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    db.map.set(KEY, record)
    db.map.set(foundKey(KEY, 1), record)
    db.map.set(foundKey(KEY, 2), record)
    db.map.set(asideKey(KEY, 3), record)
    // Another book's (and another folder's) records stay.
    db.map.set(foundKey('lib/b10', 1), record)
    db.map.set('other/b1', record)
    local.setItem(LOCAL_KEY, '{}')
    local.setItem('photobooks:journal:?lib/b1', '{}')
    await journal.forget(KEY, '?lib/b1')
    expect([...db.map.keys()]).toEqual([foundKey('lib/b10', 1), 'other/b1'])
    expect(local.length).toBe(0)
    db.map.clear()
    // An unknown-folder key never reaches the database.
    db.map.set('?lib/b1', record)
    await journal.forget('?lib/b1')
    await journal.dropLive('?lib/b1')
    await journal.replace('?lib/b1', { ...record, at: 4 })
    expect(db.map.get('?lib/b1')).toEqual(record)
    db.map.clear()

    // Without a database: the leave record still goes.
    const bare = createEditJournal({
      store: () => null,
      fallback: () => local,
      current: () => ({ book: makeBook({ id: 'b1' }), generation: 0 }),
    })
    await bare.park(KEY, record)
    await bare.setAside(KEY, record, 1)
    local.setItem(LOCAL_KEY, '{}')
    await bare.forget(KEY)
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    local.setItem(LOCAL_KEY, '{}')
    await bare.dropLive(KEY)
    expect(local.getItem(LOCAL_KEY)).toBeNull()
    // A rename without a database keeps the renamed record in `localStorage`, never none.
    local.setItem(LOCAL_KEY, '{}')
    await bare.replace(KEY, record)
    expect(JSON.parse(local.getItem(LOCAL_KEY) ?? 'null')).toEqual(record)
    // A held leave record (asked about at the next open) is never written over.
    local.setItem(LOCAL_KEY, '{}')
    await bare.replace(KEY, record, true)
    expect(local.getItem(LOCAL_KEY)).toBe('{}')
    await bare.dropFound(foundKey(KEY, 1))
  })

  it('a question record has its own key; a stored value that is no object, or has no book text, is none', () => {
    expect(foundKey(KEY, 12)).toBe('found:lib/b1:12')
    expect(asideKey(KEY, 12)).toBe('aside:lib/b1:12')
    expect(journalKey('f1', 'b1')).toBe('f1/b1')
    expect(unknownFolderKey('lib', 'b1')).toBe('?lib/b1')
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
      expect(need(await journal.take(KEY, 'b1', { wait: false })).live).toEqual(
        record,
      )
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
    journal.release(journal.open(KEY, 'b1', 'disk-0', 0), 'none')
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
    journal.release(journal.open(KEY, 'b1', 'disk-0', 0), 'none')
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
    journal.release(journal.open(KEY, 'b1', 'disk-0', 0), 'none')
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
    journal.release(journal.open(KEY, 'b1', 'disk-0', 0), 'none')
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
    const opened = journal.open(KEY, 'b1', 'disk-0', 0)
    doc.generation = 1
    journal.release(opened, 'kept')
    journal.saved('b1', 1, 'disk-1')
    await journal.idle()
    expect(db.map.has(KEY)).toBe(false)
  })

  it('a kept record is older than the applied edit: it is not confirmed until written again', async () => {
    const { db, doc, journal } = timed()
    const opened = journal.open(KEY, 'b1', null, 0)
    doc.generation = 1
    journal.release(opened, 'kept')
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
