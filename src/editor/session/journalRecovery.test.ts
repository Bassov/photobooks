import assert from 'node:assert/strict'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Book } from '../../core'
import { makeBook } from '../../core/testing/fixtures'
import { bigTrayBook } from '../../project/photoList.test-helpers'
import {
  createEditJournal,
  foundKey,
  journalRecord,
  recordedBook,
  type JournalRecord,
  type JournalStore,
} from './editJournal'
import {
  askJournalQuestion,
  clearJournalQuestion,
  getJournalQuestion,
  subscribeJournalQuestion,
} from './journalQuestion'
import {
  journaledBook,
  OTHER_VERSION_KEPT,
  recoverJournal,
  retitleJournal,
  type JournalRecoveryHost,
} from './journalRecovery'

/* The open check's branches one by one (the session-level cases are in editJournalSession.test.ts). */

const KEY = 'lib/b1'
/** The key an older build set a value aside under: such values move under `found:`. */
const asideKey = (key: string, at: number) => `aside:${key}:${String(at)}`
const LOOSE = '?shelf/b1'
const FOUND = (at = 1) => foundKey(KEY, at)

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

function world() {
  const map = new Map<string, unknown>()
  const reads = { get: (key: string) => Promise.resolve(map.get(key)) }
  /** Each put waits for this first (a full or slow database). */
  const writes: { put: (key: string) => Promise<void> } = {
    put: () => Promise.resolve(),
  }
  const store: JournalStore = {
    get: (key) => reads.get(key),
    put: async (key, record) => {
      await writes.put(key)
      map.set(key, record)
    },
    del: (key) => {
      map.delete(key)
      return Promise.resolve()
    },
    keys: () => Promise.resolve([...map.keys()]),
  }
  const local = memoryLocal()
  const doc = { book: makeBook({ id: 'b1', title: 'Disk' }), generation: 0 }
  const disk = doc.book
  const journal = createEditJournal({
    store: () => store,
    fallback: () => local,
    current: () => doc,
  })
  const said: string[] = []
  const host: JournalRecoveryHost = {
    journal,
    key: KEY,
    keyReady: Promise.resolve(KEY),
    looseKey: LOOSE,
    diskState: 'disk-1',
    generation: () => doc.generation,
    book: () => doc.book,
    stillOpen: () => true,
    apply: vi.fn(),
    keepCopy: vi.fn((book: Book) =>
      Promise.resolve({
        ok: true as const,
        value: { ...book, id: 'b2', title: `${book.title ?? ''} 2` },
      }),
    ),
    say: (text) => said.push(text),
  }
  return { map, reads, writes, local, doc, disk, journal, host, said }
}

const edited = (base: string | null, title = 'Edited', at = 1): JournalRecord =>
  journalRecord(makeBook({ id: 'b1', title }), base, null, at)

const titleOf = (raw: unknown) =>
  (JSON.parse((raw as JournalRecord).book) as { title?: string }).title

const leave = (local: Storage, key: string, record: unknown) => {
  local.setItem(`photobooks:journal:${key}`, JSON.stringify(record))
}

describe('recoverJournal', () => {
  afterEach(() => {
    clearJournalQuestion()
    vi.useRealTimers()
  })

  it('a book closed while its records are read: nothing applied, nothing asked', async () => {
    const { map, host } = world()
    map.set(KEY, edited('disk-1'))
    await recoverJournal({ ...host, stillOpen: () => false })
    expect(host.apply).not.toHaveBeenCalled()
    expect(getJournalQuestion()).toBeNull()
    expect(map.has(KEY)).toBe(true)
  })

  it('Keep as a copy: a copy is written, the record goes, the person is told its title', async () => {
    const { map, host, said } = world()
    map.set(KEY, edited('disk-0'))
    await recoverJournal(host)
    expect(host.apply).not.toHaveBeenCalled()
    expect([...map.keys()]).toEqual([FOUND()])
    const asked = getJournalQuestion()
    expect(asked?.title).toBe('Disk')
    await asked?.keep()
    expect(host.keepCopy).toHaveBeenCalledOnce()
    expect(map.size).toBe(0)
    expect(said).toEqual(['Kept as “Edited 2”'])
    expect(getJournalQuestion()).toBeNull()
  })

  it('a Keep that fails or throws says so, and the record stays for the next open', async () => {
    for (const keepCopy of [
      () => Promise.resolve({ ok: false as const, code: 'not-found' as const }),
      () => Promise.reject(new Error('disk')),
    ]) {
      const { map, host, said } = world()
      map.set(KEY, edited('disk-0'))
      await recoverJournal({ ...host, keepCopy })
      await getJournalQuestion()?.keep()
      expect(said).toEqual([
        'Could not keep the copy. The edits stay in this browser.',
      ])
      expect([...map.keys()]).toEqual([FOUND()])
      expect(getJournalQuestion()).toBeNull()
    }
  })

  it('Discard: the record goes, nothing written', async () => {
    const { map, host } = world()
    map.set(KEY, edited('disk-0'))
    await recoverJournal(host)
    await getJournalQuestion()?.discard()
    expect(map.size).toBe(0)
    expect(host.keepCopy).not.toHaveBeenCalled()
    expect(getJournalQuestion()).toBeNull()
  })

  it('closed without an answer (Esc): the record stays and is asked about at the next open', async () => {
    const { map, host } = world()
    map.set(KEY, edited('disk-0'))
    await recoverJournal(host)
    getJournalQuestion()?.dismiss()
    expect(getJournalQuestion()).toBeNull()
    await host.journal.idle()
    expect([...map.keys()]).toEqual([FOUND()])
    await recoverJournal(host)
    expect(getJournalQuestion()?.title).toBe('Disk')
  })

  it('no record: nothing applied, asked or dropped', async () => {
    const { map, host } = world()
    const dropFound = vi.spyOn(host.journal, 'dropFound')
    await recoverJournal(host)
    expect(dropFound).not.toHaveBeenCalled()
    expect(host.apply).not.toHaveBeenCalled()
    expect(getJournalQuestion()).toBeNull()
    expect(map.size).toBe(0)
  })

  it('a record that follows from the file just read is applied without a question', async () => {
    const { map, host } = world()
    map.set(KEY, edited('disk-1'))
    await recoverJournal(host)
    expect(host.apply).toHaveBeenCalledOnce()
    expect(vi.mocked(host.apply).mock.calls[0]?.[0].title).toBe('Edited')
    expect(getJournalQuestion()).toBeNull()
    expect(map.has(FOUND())).toBe(false)
  })

  it('a record with the content of the file goes; nothing applied or asked', async () => {
    const { map, host, disk } = world()
    // The disk book as a load gives it (parsed), so the same content reads the same.
    const loaded = recordedBook(journalRecord(disk, null, null, 0), disk)
    assert(loaded !== null)
    map.set(KEY, journalRecord(loaded, 'disk-1', null, 1))
    await recoverJournal({ ...host, book: () => loaded })
    await host.journal.idle()
    expect(host.apply).not.toHaveBeenCalled()
    expect(getJournalQuestion()).toBeNull()
    expect(map.size).toBe(0)
  })

  it('an edit made while the records were read wins: the record is asked about, not applied', async () => {
    const { map, doc, host } = world()
    map.set(KEY, edited('disk-1'))
    const take = host.journal.take.bind(host.journal)
    vi.spyOn(host.journal, 'take').mockImplementation(async (...args) => {
      const taken = await take(...args)
      doc.book = { ...doc.book, title: 'Typed meanwhile' }
      doc.generation = 1
      return taken
    })
    await recoverJournal(host)
    expect(host.apply).not.toHaveBeenCalled()
    expect(getJournalQuestion()?.title).toBe('Typed meanwhile')
    await host.journal.idle()
    // The record waits for the answer; the edit made meanwhile is the book's record now.
    expect(titleOf(map.get(FOUND()))).toBe('Edited')
    expect(titleOf(map.get(KEY))).toBe('Typed meanwhile')
  })

  it('photos a folder read added while the records were read are no edit: the record is applied onto the tray as it is now', async () => {
    const { map, doc, host } = world()
    map.set(KEY, edited('disk-1'))
    const take = host.journal.take.bind(host.journal)
    vi.spyOn(host.journal, 'take').mockImplementation(async (...args) => {
      const taken = await take(...args)
      // A portion of the read lands: two more photos in the tray, a new generation.
      const grown = bigTrayBook(2, 0)
      doc.book = {
        ...doc.book,
        gallery: [...doc.book.gallery, ...grown.gallery],
        assets: { ...doc.book.assets, ...grown.assets },
      }
      doc.generation = 1
      return taken
    })
    await recoverJournal(host)
    expect(getJournalQuestion()).toBeNull()
    expect(host.apply).toHaveBeenCalledOnce()
    const applied = vi.mocked(host.apply).mock.calls[0]?.[0]
    expect(applied?.title).toBe('Edited')
    expect(applied?.gallery).toEqual(doc.book.gallery)
  })

  it('a record set aside earlier is asked about again; nothing else is dropped', async () => {
    const { map, host } = world()
    map.set(FOUND(), edited('disk-0'))
    const dropLive = vi.spyOn(host.journal, 'dropLive')
    await recoverJournal(host)
    expect(dropLive).not.toHaveBeenCalled()
    expect(host.apply).not.toHaveBeenCalled()
    expect(getJournalQuestion()?.title).toBe('Disk')
  })

  it('a second moved-on record never overwrites the first: both are kept and asked about, newest first', async () => {
    const { map, host } = world()
    map.set(FOUND(1), edited('disk-0', 'First', 1))
    map.set(KEY, edited('disk-0', 'Second', 2))
    await recoverJournal(host)
    expect([...map.keys()].sort()).toEqual([FOUND(1), FOUND(2)])
    await getJournalQuestion()?.keep()
    expect(vi.mocked(host.keepCopy).mock.calls[0]?.[0].title).toBe('Second')
    expect([...map.keys()]).toEqual([FOUND(1)])
    // The next one is asked about at once.
    await getJournalQuestion()?.discard()
    expect(map.size).toBe(0)
    expect(getJournalQuestion()).toBeNull()
    expect(host.keepCopy).toHaveBeenCalledOnce()
  })

  it('a book closed while its record is set aside: the copy is kept, the source is not moved, nothing asked; the next open asks once', async () => {
    const { map, host } = world()
    map.set(KEY, edited('disk-0'))
    const stillOpen = vi
      .fn<() => boolean>()
      .mockReturnValueOnce(true)
      .mockReturnValueOnce(true)
      .mockReturnValue(false)
    await recoverJournal({ ...host, stillOpen })
    await host.journal.idle()
    expect(getJournalQuestion()).toBeNull()
    expect([...map.keys()].sort()).toEqual([FOUND(), KEY].sort())
    await recoverJournal(host)
    await host.journal.idle()
    expect(getJournalQuestion()).not.toBeNull()
    await getJournalQuestion()?.discard()
    await host.journal.idle()
    expect(getJournalQuestion()).toBeNull()
    expect(map.size).toBe(0)
  })

  it('a book left between two answers: the next record is not asked about', async () => {
    const { map, host } = world()
    map.set(FOUND(1), edited('disk-0', 'First', 1))
    map.set(FOUND(2), edited('disk-0', 'Second', 2))
    const open = { now: true }
    await recoverJournal({ ...host, stillOpen: () => open.now })
    open.now = false
    await getJournalQuestion()?.discard()
    expect(getJournalQuestion()).toBeNull()
    expect([...map.keys()]).toEqual([FOUND(1)])
  })

  it('a database read that fails: nothing applied, asked, put over or deleted, also after later edits and saves', async () => {
    const { map, reads, doc, host } = world()
    const old = edited('disk-1')
    map.set(KEY, old)
    reads.get = () => Promise.reject(new Error('gone'))
    await recoverJournal(host)
    expect(host.apply).not.toHaveBeenCalled()
    expect(getJournalQuestion()).toBeNull()
    doc.book = { ...doc.book, title: 'Later' }
    doc.generation = 1
    host.journal.edited()
    await host.journal.idle()
    // The leave still keeps the edit in `localStorage` (held: it never shadows the record it could not read).
    expect(host.journal.keepAtLeave()).toBe(true)
    host.journal.saved('b1', 1, 'disk-2')
    await host.journal.idle()
    expect([...map.entries()]).toEqual([[KEY, old]])
  })

  it('a database slower than a second (a busy page) is still read: the record is applied, never taken for none', async () => {
    vi.useFakeTimers()
    const { map, reads, doc, host } = world()
    map.set(KEY, edited('disk-1'))
    let answer: () => void = () => undefined
    reads.get = (key) =>
      new Promise((resolve) => {
        answer = () => {
          resolve(map.get(key))
        }
      })
    const done = recoverJournal(host)
    // An edit while the check waits writes nothing over the record.
    doc.generation = 1
    host.journal.edited()
    await vi.advanceTimersByTimeAsync(5000)
    expect(titleOf(map.get(KEY))).toBe('Edited')
    answer()
    reads.get = (key) => Promise.resolve(map.get(key))
    await done
    expect(host.apply).toHaveBeenCalledOnce()
  })

  it('a leave while the check was held never shadows the database record: that one is applied, the leave’s asked about', async () => {
    const { map, local, host } = world()
    map.set(KEY, edited('disk-1', 'In the database', 1))
    leave(local, KEY, { ...edited('disk-1', 'At the leave', 5), held: true })
    await recoverJournal(host)
    expect(vi.mocked(host.apply).mock.calls[0]?.[0].title).toBe(
      'In the database',
    )
    expect(map.has(FOUND(5))).toBe(true)
    expect(local.length).toBe(0)
    expect(getJournalQuestion()).not.toBeNull()
  })

  it('a held leave record with no database record is the book’s record; a newer plain one wins, an older loses', async () => {
    for (const [stored, left, wins] of [
      [null, { ...edited('disk-1', 'Left', 5), held: true }, 'Left'],
      [edited('disk-1', 'Stored', 1), edited('disk-1', 'Left', 5), 'Left'],
      [edited('disk-1', 'Stored', 9), edited('disk-1', 'Left', 5), 'Stored'],
    ] as const) {
      const { map, local, host } = world()
      if (stored !== null) map.set(KEY, stored)
      leave(local, KEY, left)
      await recoverJournal(host)
      expect(vi.mocked(host.apply).mock.calls[0]?.[0].title).toBe(wins)
      expect(getJournalQuestion()).toBeNull()
      clearJournalQuestion()
    }
  })

  it('a record of a page that could not name its folder is never applied: it is asked about', async () => {
    const { map, local, host } = world()
    leave(local, LOOSE, edited('disk-1', 'Loose', 3))
    await recoverJournal(host)
    expect(host.apply).not.toHaveBeenCalled()
    expect(map.has(FOUND(3))).toBe(true)
    expect(local.length).toBe(0)
    expect(getJournalQuestion()).not.toBeNull()
  })

  it('a folder not named yet: the check waits for its key; a database that failed reads the leave record only', async () => {
    const { map, local, host } = world()
    map.set(KEY, edited('disk-1', 'Database'))
    let name: (key: string) => void = () => undefined
    const keyReady = new Promise<string>((resolve) => {
      name = resolve
    })
    const done = recoverJournal({ ...host, key: LOOSE, keyReady })
    expect(host.journal.openedKey()).toBe(LOOSE)
    name(KEY)
    await done
    expect(host.journal.openedKey()).toBe(KEY)
    expect(vi.mocked(host.apply).mock.calls[0]?.[0].title).toBe('Database')

    const other = world()
    other.map.set(KEY, edited('disk-1', 'Database'))
    leave(other.local, LOOSE, edited('disk-1', 'Leave'))
    await recoverJournal({
      ...other.host,
      key: LOOSE,
      keyReady: Promise.resolve(LOOSE),
    })
    expect(vi.mocked(other.host.apply).mock.calls[0]?.[0].title).toBe('Leave')
    expect(local.length).toBe(0)
  })

  it('the check of a book left already never releases the book open now', async () => {
    const { map, reads, doc, host } = world()
    let answer: () => void = () => undefined
    reads.get = (key) =>
      new Promise((resolve) => {
        answer = () => {
          resolve(map.get(key))
        }
      })
    const first = recoverJournal(host)
    await Promise.resolve()
    // The next book opens (its own check holds the journal).
    host.journal.open('lib/b2', 'b1', 'disk-1', 0)
    answer()
    await first
    doc.generation = 1
    host.journal.edited()
    await host.journal.idle()
    expect(map.size).toBe(0)
    expect(host.apply).not.toHaveBeenCalled()
  })

  it('a value of another version under the book’s key is kept aside and the person told; the key is free for edits', async () => {
    const { map, host, said } = world()
    map.set(KEY, { version: 2, bookId: 'b1', book: '{}', at: 4 })
    await recoverJournal(host)
    await host.journal.idle()
    expect(map.has(KEY)).toBe(false)
    expect([...map.keys()].some((k) => k.startsWith(`found:${KEY}:`))).toBe(
      true,
    )
    expect(said).toEqual([OTHER_VERSION_KEPT])
    expect(host.apply).not.toHaveBeenCalled()
  })

  it('a record whose book this build cannot read (a newer schema) goes under found:, never dropped, and is told once', async () => {
    const { map, host, said } = world()
    const record = { ...edited('disk-1'), book: '{' }
    map.set(KEY, record)
    await recoverJournal(host)
    await host.journal.idle()
    expect([...map.entries()]).toEqual([[FOUND(), record]])
    expect(said).toEqual([OTHER_VERSION_KEPT])
  })

  it('a record of a newer book schema is asked about once a build reads it (found: is read at every open)', async () => {
    const { map, host, said } = world()
    const readable = edited('disk-1', 'Newer build')
    const book = JSON.parse(readable.book) as { schemaVersion: number }
    const newer = {
      ...readable,
      book: JSON.stringify({ ...book, schemaVersion: book.schemaVersion + 1 }),
    }
    map.set(KEY, newer)
    await recoverJournal(host)
    await host.journal.idle()
    expect(said).toEqual([OTHER_VERSION_KEPT])
    expect(getJournalQuestion()).toBeNull()
    expect([...map.keys()]).toEqual([FOUND()])
    // The build that reads that schema opens the book: the record is asked about.
    map.set(FOUND(), readable)
    await recoverJournal(host)
    expect(getJournalQuestion()).not.toBeNull()
    expect(host.apply).not.toHaveBeenCalled()
  })

  it('a value set aside earlier as another version’s is read again: one this build reads is asked about, Discard takes it', async () => {
    const { map, host, said } = world()
    map.set(asideKey(KEY, 3), edited('disk-0', 'Kept aside', 3))
    map.set(asideKey(KEY, 4), { version: 2 })
    await recoverJournal(host)
    expect(said).toEqual([])
    const question = getJournalQuestion()
    assert(question !== null, 'expected the question')
    await question.discard()
    await host.journal.idle()
    expect([...map.keys()]).toEqual([foundKey(KEY, 4)])
  })

  it('a record of the book under another folder’s name (moved, new drive letter, a broken handle) is asked about, never applied', async () => {
    const { map, host, said } = world()
    const OLD = 'old/b1'
    map.set(OLD, edited('disk-1', 'Before the move', 5))
    map.set(foundKey(OLD, 2), edited('disk-0', 'Moved on there', 2))
    // Not this book's, not a record: passed over.
    map.set('old/b9', journalRecord(makeBook({ id: 'b9' }), 'disk-1', null, 1))
    map.set('answered:old/b1', ['x'])
    // An answer list of another shape keeps only its names.
    map.set(`answered:${KEY}`, [5, null])
    await recoverJournal(host)
    expect(host.apply).not.toHaveBeenCalled()
    expect(said).toEqual([])
    const first = getJournalQuestion()
    assert(first !== null, 'expected the question')
    await first.discard()
    const second = getJournalQuestion()
    assert(second !== null, 'expected the second question')
    await second.keep()
    await host.journal.idle()
    expect(host.keepCopy).toHaveBeenCalledOnce()
    // Answered here, they stay there (that folder may be a copy in use).
    expect(map.has(OLD)).toBe(true)
    expect(map.has(foundKey(OLD, 2))).toBe(true)
    expect(map.get(`answered:${KEY}`)).toEqual([
      `${OLD}#5`,
      `${foundKey(OLD, 2)}#2`,
    ])
    // The next open does not ask again; a newer write there is asked about.
    clearJournalQuestion()
    await recoverJournal(host)
    expect(getJournalQuestion()).toBeNull()
    map.set(OLD, edited('disk-1', 'Later there', 7))
    await recoverJournal(host)
    expect(getJournalQuestion()).not.toBeNull()
    clearJournalQuestion()
    // An answer list that is no list counts as none.
    map.delete(foundKey(OLD, 2))
    map.set(`answered:${KEY}`, 'nonsense')
    await recoverJournal(host)
    await getJournalQuestion()?.discard()
    await host.journal.idle()
    expect(map.get(`answered:${KEY}`)).toEqual([`${OLD}#7`])
  })

  it('another folder’s record with the content of this file is not asked about, nothing said', async () => {
    const { map, host, disk, said } = world()
    // The disk book as a load gives it (parsed), so the same content reads the same.
    const loaded = recordedBook(journalRecord(disk, null, null, 0), disk)
    assert(loaded !== null)
    map.set('old/b1', journalRecord(loaded, 'disk-1', null, 5))
    await recoverJournal({ ...host, book: () => loaded })
    expect(getJournalQuestion()).toBeNull()
    expect(said).toEqual([])
    expect(map.has('old/b1')).toBe(true)
  })

  /** The check runs until `step` is under way; then the book is left (`other`: another book in the editor). */
  async function leaveDuring(
    w: ReturnType<typeof world>,
    step: 'park' | 'setAside',
    other: boolean,
  ): Promise<void> {
    let open = true
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    let started: () => void = () => undefined
    const underWay = new Promise<void>((resolve) => {
      started = resolve
    })
    const { journal } = w.host
    if (step === 'park') {
      const park = journal.park.bind(journal)
      journal.park = async (key, record) => {
        started()
        await gate
        return park(key, record)
      }
    } else {
      const setAside = journal.setAside.bind(journal)
      journal.setAside = async (key, value, at) => {
        started()
        await gate
        return setAside(key, value, at)
      }
    }
    const checked = recoverJournal({ ...w.host, stillOpen: () => open })
    await underWay
    if (other) {
      w.doc.book = makeBook({ id: 'other', title: 'Other' })
    }
    open = false
    release()
    await checked
    await journal.idle()
    expect(w.host.apply).not.toHaveBeenCalled()
    expect(getJournalQuestion()).toBeNull()
  }

  it('a book left while a held leave record is set aside: nothing more is moved, the other book’s content is never taken for it', async () => {
    const w = world()
    w.map.set(KEY, edited('disk-1', 'Crash', 1))
    leave(w.local, KEY, { ...edited('disk-1', 'Held', 2), held: true })
    await leaveDuring(w, 'park', true)
    // The database's record stays under its key; only the held one went to found:.
    expect(titleOf(w.map.get(KEY))).toBe('Crash')
    expect([...w.map.keys()].sort()).toEqual([FOUND(2), KEY].sort())
  })

  it('a book left while a loose leave record is set aside: the database’s record is not moved', async () => {
    const w = world()
    w.map.set(KEY, edited('disk-1', 'Crash', 1))
    leave(w.local, LOOSE, edited('disk-1', 'Loose', 2))
    await leaveDuring(w, 'park', true)
    expect([...w.map.keys()].sort()).toEqual([FOUND(2), KEY].sort())
  })

  it('a book left while another version’s value is set aside: the leave record is neither moved nor cleared', async () => {
    const w = world()
    w.map.set(KEY, { version: 2 })
    leave(w.local, KEY, edited('disk-1', 'Left', 2))
    await leaveDuring(w, 'setAside', false)
    expect(
      [...w.map.keys()].filter((k) => !k.startsWith(`found:${KEY}:`)),
    ).toEqual([])
    // The same book still in the journal (its next check not begun): it never clears what it did not set aside.
    w.host.journal.edited()
    await w.host.journal.idle()
    expect(w.local.getItem(`photobooks:journal:${KEY}`)).toContain('Left')
  })

  it('a check whose book was left keeps the database’s record from later edits of the same book', async () => {
    const w = world()
    w.map.set(KEY, edited('disk-1', 'Crash', 1))
    leave(w.local, KEY, { ...edited('disk-1', 'Held', 2), held: true })
    await leaveDuring(w, 'park', false)
    w.doc.book = makeBook({ id: 'b1', title: 'Later' })
    w.doc.generation = 1
    w.host.journal.edited()
    await w.host.journal.idle()
    expect(titleOf(w.map.get(KEY))).toBe('Crash')
  })

  /** A record of `title` whose book a newer build wrote (a newer book schema): this build cannot read it. */
  const ofNewerBook = (title: string, at: number) => {
    const readable = edited('disk-0', title, at)
    const book = JSON.parse(readable.book) as { schemaVersion: number }
    const schemaVersion = book.schemaVersion + 1
    return { ...readable, book: JSON.stringify({ ...book, schemaVersion }) }
  }

  it('a set-aside record this build cannot read stays where it is; the person is told once', async () => {
    for (const unread of [{ version: 2 }, ofNewerBook('Edited', 1)]) {
      const { map, host, said } = world()
      map.set(FOUND(), unread)
      await recoverJournal(host)
      await host.journal.idle()
      expect([...map.entries()]).toEqual([[FOUND(), unread]])
      expect(said).toEqual([OTHER_VERSION_KEPT])
      expect(getJournalQuestion()).toBeNull()
    }
  })

  it('a set-aside record this build cannot read is passed over: the next one is asked about', async () => {
    const { map, host, said } = world()
    map.set(FOUND(9), ofNewerBook('Newer', 9))
    map.set(FOUND(2), edited('disk-0', 'Older', 2))
    await recoverJournal(host)
    expect(said).toEqual([OTHER_VERSION_KEPT])
    expect(getJournalQuestion()).not.toBeNull()
    await getJournalQuestion()?.discard()
    await host.journal.idle()
    expect([...map.keys()]).toEqual([FOUND(9)])
  })

  it('a book closed while the database answered: nothing applied, asked or dropped', async () => {
    const { map, host } = world()
    map.set(KEY, edited('disk-1'))
    const stillOpen = vi
      .fn<() => boolean>()
      .mockReturnValueOnce(true)
      .mockReturnValue(false)
    await recoverJournal({ ...host, stillOpen })
    await host.journal.idle()
    expect(host.apply).not.toHaveBeenCalled()
    expect(getJournalQuestion()).toBeNull()
    expect(map.has(KEY)).toBe(true)
  })

  describe('a record goes from where it was only once its found: or aside: write has committed', () => {
    type World = ReturnType<typeof world>
    const LEFT = `photobooks:journal:${KEY}`
    const setsAside = (key: string) =>
      key.startsWith('found:') || key.startsWith('aside:')
    const failures = {
      'throws (a full database)': () =>
        Promise.reject(new DOMException('full', 'QuotaExceededError')),
      'is slower than a second': () =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, 1_200)
        }),
    }

    /** The open check with every found:/aside: put failing as `fail` says; the check gives a slow one up after a second. */
    async function recoverWith(w: World, fail: () => Promise<void>) {
      vi.useFakeTimers()
      w.writes.put = (key) => (setsAside(key) ? fail() : Promise.resolve())
      const done = recoverJournal(w.host)
      await vi.advanceTimersByTimeAsync(1_100)
      await done
    }

    /** An edit and its save in the open that could not set the record aside. */
    async function editAndSave(w: World) {
      w.doc.book = { ...w.doc.book, title: 'Later' }
      w.doc.generation = 1
      w.host.journal.edited()
      await vi.advanceTimersByTimeAsync(10)
      w.host.journal.saved('b1', 1, 'disk-2')
      await vi.advanceTimersByTimeAsync(10)
    }

    /** The next open, with a database that works (a slow put has committed by then): it asks once. */
    async function nextOpenAsksOnce(w: World) {
      await vi.advanceTimersByTimeAsync(200)
      vi.useRealTimers()
      w.writes.put = () => Promise.resolve()
      await recoverJournal(w.host)
      const asked = getJournalQuestion()
      expect(asked).not.toBeNull()
      await asked?.discard()
      expect(getJournalQuestion()).toBeNull()
      await w.host.journal.idle()
    }

    it('a held leave record set aside goes from localStorage at once, also when the book’s own record cannot be written', async () => {
      const w = world()
      w.map.set(KEY, edited('disk-1', 'In the database', 1))
      leave(w.local, KEY, {
        ...edited('disk-1', 'At the leave', 5),
        held: true,
      })
      vi.mocked(w.host.apply).mockImplementation((book) => {
        w.doc.book = book
        w.doc.generation = 1
      })
      w.writes.put = (key) =>
        key === KEY ? Promise.reject(new Error('full')) : Promise.resolve()
      await recoverJournal(w.host)
      await w.host.journal.idle()
      expect(w.map.has(FOUND(5))).toBe(true)
      expect(w.local.length).toBe(0)
    })

    for (const [how, fail] of Object.entries(failures)) {
      describe(`a put that ${how}`, () => {
        it('moved on: the database record stays, later edits and saves never put over or delete it', async () => {
          const w = world()
          const old = edited('disk-0')
          w.map.set(KEY, old)
          await recoverWith(w, fail)
          expect(w.map.get(KEY)).toEqual(old)
          expect(getJournalQuestion()).toBeNull()
          await editAndSave(w)
          expect(w.map.get(KEY)).toEqual(old)
          // The record was the database's: the leave's `localStorage` key is free for a later edit.
          w.doc.generation = 2
          expect(w.host.journal.keepAtLeave()).toBe(true)
          w.local.clear()
          await nextOpenAsksOnce(w)
          expect(w.map.has(KEY)).toBe(false)
        })

        it('moved on, the newer record a leave’s: its localStorage record stays, never cleared or written over', async () => {
          const w = world()
          const stored = edited('disk-0', 'Stored', 1)
          w.map.set(KEY, stored)
          leave(w.local, KEY, edited('disk-0', 'Left', 5))
          const before = w.local.getItem(LEFT)
          await recoverWith(w, fail)
          expect(w.local.getItem(LEFT)).toBe(before)
          await editAndSave(w)
          w.doc.generation = 2
          expect(w.host.journal.keepAtLeave()).toBe(false)
          expect(w.local.getItem(LEFT)).toBe(before)
          expect(w.map.get(KEY)).toEqual(stored)
          await nextOpenAsksOnce(w)
          expect(w.local.getItem(LEFT)).toBeNull()
        })

        it('a held leave record: its localStorage copy stays (the database’s record is applied); the next open asks', async () => {
          const w = world()
          w.map.set(KEY, edited('disk-1', 'In the database', 1))
          leave(w.local, KEY, {
            ...edited('disk-1', 'At the leave', 5),
            held: true,
          })
          const before = w.local.getItem(LEFT)
          // As the editor applies it: an unsaved edit.
          vi.mocked(w.host.apply).mockImplementation((book) => {
            w.doc.book = book
            w.doc.generation = 1
          })
          await recoverWith(w, fail)
          expect(w.doc.book.title).toBe('In the database')
          expect(getJournalQuestion()).toBeNull()
          await vi.advanceTimersByTimeAsync(10)
          expect(w.local.getItem(LEFT)).toBe(before)
          // A later edit the database has not confirmed: the leave never writes it over the held record.
          w.doc.generation = 2
          expect(w.host.journal.keepAtLeave()).toBe(false)
          expect(w.local.getItem(LEFT)).toBe(before)
          await nextOpenAsksOnce(w)
          expect(w.local.getItem(LEFT)).toBeNull()
        })

        it('a record of a page that could not name its folder stays under its key; the next open asks', async () => {
          const w = world()
          leave(w.local, LOOSE, edited('disk-1', 'Loose', 3))
          const before = w.local.getItem(`photobooks:journal:${LOOSE}`)
          await recoverWith(w, fail)
          expect(getJournalQuestion()).toBeNull()
          await editAndSave(w)
          expect(w.local.getItem(`photobooks:journal:${LOOSE}`)).toBe(before)
          await nextOpenAsksOnce(w)
          expect(w.local.length).toBe(0)
        })

        it('a value this build cannot read stays under the book’s key, never written over by later edits', async () => {
          for (const value of [
            { version: 2, bookId: 'b1', book: '{}', at: 4 },
            { ...edited('disk-1'), book: '{' },
          ]) {
            const w = world()
            w.map.set(KEY, value)
            await recoverWith(w, fail)
            expect(w.said).toEqual([OTHER_VERSION_KEPT])
            await editAndSave(w)
            expect(w.map.get(KEY)).toEqual(value)
            vi.useRealTimers()
          }
        })
      })
    }
  })

  it('a book of 20,000 photos recovers its last edit with its full tray', async () => {
    // The session path (memory library, open, kill) runs on a smaller tray in editJournalSession.test.ts.
    const { map, host } = world()
    const disk = bigTrayBook(20_000, 120)
    const record = journalRecord(
      { ...disk, title: 'Edited 2-up' },
      'disk-1',
      null,
      1,
    )
    expect(record.book.length).toBeLessThan(100_000)
    map.set(KEY, record)
    const apply = vi.fn<(book: Book) => void>()
    await recoverJournal({ ...host, book: () => disk, apply })
    expect(apply).toHaveBeenCalledOnce()
    const applied = apply.mock.calls[0]?.[0]
    expect(applied?.title).toBe('Edited 2-up')
    expect(applied?.gallery).toHaveLength(20_000)
    expect(applied?.gallery).toEqual(disk.gallery)
    expect(Object.keys(applied?.assets ?? {})).toHaveLength(20_000)
    expect(getJournalQuestion()).toBeNull()
  })
})

describe('the question store', () => {
  it('tells its listeners when asked and when cleared, once; an unsubscribed one hears nothing', () => {
    const heard = vi.fn()
    const stop = subscribeJournalQuestion(heard)
    const question = {
      title: 'Lake',
      keep: () => Promise.resolve(),
      discard: () => Promise.resolve(),
      dismiss: () => undefined,
    }
    askJournalQuestion(question)
    expect(getJournalQuestion()).toBe(question)
    clearJournalQuestion()
    clearJournalQuestion()
    expect(heard).toHaveBeenCalledTimes(2)
    stop()
    askJournalQuestion(question)
    clearJournalQuestion()
    expect(heard).toHaveBeenCalledTimes(2)
  })
})

describe('a closed book on the shelf', () => {
  it('Duplicate takes the record only when it follows from the file', async () => {
    const { map, local, disk, journal } = world()
    expect(await journaledBook(journal, KEY, disk, 'disk-1')).toBe(disk)
    map.set(KEY, edited('disk-0'))
    expect(await journaledBook(journal, KEY, disk, 'disk-1')).toBe(disk)
    expect((await journaledBook(journal, KEY, disk, 'disk-0')).title).toBe(
      'Edited',
    )
    map.set(KEY, { ...edited('disk-0'), book: '{' })
    expect(await journaledBook(journal, KEY, disk, 'disk-0')).toBe(disk)
    // A newer leave record wins; an older one does not.
    map.set(KEY, edited('disk-0', 'Stored', 5))
    leave(local, KEY, edited('disk-0', 'Left', 9))
    expect((await journaledBook(journal, KEY, disk, 'disk-0')).title).toBe(
      'Left',
    )
    leave(local, KEY, edited('disk-0', 'Left', 2))
    expect((await journaledBook(journal, KEY, disk, 'disk-0')).title).toBe(
      'Stored',
    )
    map.delete(KEY)
    expect((await journaledBook(journal, KEY, disk, 'disk-0')).title).toBe(
      'Left',
    )
  })

  it('a database that does not answer: Duplicate takes the file, a rename leaves the record', async () => {
    vi.useFakeTimers()
    try {
      const { map, reads, disk, journal } = world()
      map.set(KEY, edited('disk-0'))
      reads.get = () => new Promise(() => undefined)
      const duplicate = journaledBook(journal, KEY, disk, 'disk-0')
      const rename = retitleJournal(journal, KEY, disk, 'New', 'disk-0', 'd2')
      await vi.advanceTimersByTimeAsync(1000)
      expect(await duplicate).toBe(disk)
      await rename
      expect(titleOf(map.get(KEY))).toBe('Edited')
    } finally {
      vi.useRealTimers()
    }
  })

  it('a held leave record never shadows the database’s on the shelf: rename and Duplicate take the database’s, the held one stays', async () => {
    const { map, local, disk, journal } = world()
    map.set(KEY, edited('disk-0', 'Crash', 1))
    leave(local, KEY, { ...edited('disk-0', 'Held', 9), held: true })
    expect((await journaledBook(journal, KEY, disk, 'disk-0')).title).toBe(
      'Crash',
    )
    await retitleJournal(journal, KEY, disk, 'Shelf', 'disk-0', 'disk-2')
    expect(titleOf(map.get(KEY))).toBe('Shelf')
    expect((map.get(KEY) as JournalRecord).base).toBe('disk-2')
    // Asked about at the next open.
    expect(local.getItem(`photobooks:journal:${KEY}`)).toContain('Held')
  })

  it('a rename clears a leave record it covers: an older plain one, or a held one with no database record', async () => {
    const { map, local, disk, journal } = world()
    const LOCAL = `photobooks:journal:${KEY}`
    map.set(KEY, edited('disk-0', 'Stored', 5))
    leave(local, KEY, edited('disk-0', 'Older', 2))
    await retitleJournal(journal, KEY, disk, 'Shelf', 'disk-0', 'disk-2')
    expect(titleOf(map.get(KEY))).toBe('Shelf')
    expect(local.getItem(LOCAL)).toBeNull()
    map.clear()
    leave(local, KEY, { ...edited('disk-0', 'Held only', 2), held: true })
    await retitleJournal(journal, KEY, disk, 'Shelf 2', 'disk-0', 'disk-2')
    expect(titleOf(map.get(KEY))).toBe('Shelf 2')
    expect(local.getItem(LOCAL)).toBeNull()
  })

  it('a leave record written at the same moment as the database’s does not win', async () => {
    const { map, local, disk, journal } = world()
    map.set(KEY, edited('disk-0', 'Stored', 5))
    leave(local, KEY, edited('disk-0', 'Left', 5))
    expect((await journaledBook(journal, KEY, disk, 'disk-0')).title).toBe(
      'Stored',
    )
  })

  it('a rename under the unknown-folder key writes the renamed record back to localStorage', async () => {
    const { local, disk, journal } = world()
    leave(local, LOOSE, edited('disk-0', 'Only copy', 2))
    await retitleJournal(journal, LOOSE, disk, 'Shelf', 'disk-0', 'disk-2')
    const kept = JSON.parse(
      local.getItem(`photobooks:journal:${LOOSE}`) ?? 'null',
    ) as JournalRecord
    expect(titleOf(kept)).toBe('Shelf')
    expect(kept.base).toBe('disk-2')
  })

  it('a rename gives a record that follows from the file the new title and the renamed file as its base', async () => {
    const { map, disk, journal } = world()
    await retitleJournal(journal, KEY, disk, 'New', 'disk-0', 'disk-2')
    expect(map.size).toBe(0)

    map.set(KEY, edited('disk-9'))
    await retitleJournal(journal, KEY, disk, 'New', 'disk-0', 'disk-2')
    expect(titleOf(map.get(KEY))).toBe('Edited')

    map.set(KEY, { ...edited('disk-0'), book: '{' })
    await retitleJournal(journal, KEY, disk, 'New', 'disk-0', 'disk-2')
    expect((map.get(KEY) as JournalRecord).book).toBe('{')

    map.set(KEY, edited('disk-0'))
    await retitleJournal(journal, KEY, disk, 'New', 'disk-0', 'disk-2')
    expect(titleOf(map.get(KEY))).toBe('New')
    expect((map.get(KEY) as JournalRecord).base).toBe('disk-2')

    map.set(KEY, edited('disk-0'))
    await retitleJournal(journal, KEY, disk, 'Newer', 'disk-0', undefined)
    expect((map.get(KEY) as JournalRecord).base).toBeNull()
  })
})
