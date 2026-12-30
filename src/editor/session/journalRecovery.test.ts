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
  recoverJournal,
  retitleJournal,
  type JournalRecoveryHost,
} from './journalRecovery'

/* The open check's branches one by one (the session-level cases are in editJournalSession.test.ts). */

const KEY = 'lib/b1'

function world() {
  const map = new Map<string, unknown>()
  const store: JournalStore = {
    get: (key) => Promise.resolve(map.get(key)),
    put: (key, record) => {
      map.set(key, record)
      return Promise.resolve()
    },
    del: (key) => {
      map.delete(key)
      return Promise.resolve()
    },
  }
  const disk = makeBook({ id: 'b1', title: 'Disk' })
  const journal = createEditJournal({
    store: () => store,
    fallback: () => null,
    current: () => ({ book: disk, generation: 0 }),
  })
  const said: string[] = []
  const host: JournalRecoveryHost = {
    journal,
    key: KEY,
    diskState: 'disk-1',
    generation: () => 0,
    book: () => disk,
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
  return { map, disk, journal, host, said }
}

const edited = (base: string | null, title = 'Edited'): JournalRecord =>
  journalRecord(makeBook({ id: 'b1', title }), base, null, 1)

const titleOf = (raw: unknown) =>
  (JSON.parse((raw as JournalRecord).book) as { title?: string }).title

describe('recoverJournal', () => {
  afterEach(() => {
    clearJournalQuestion()
  })

  it('a book closed while its records are read: nothing applied, nothing asked', async () => {
    const { map, host } = world()
    map.set(KEY, edited('disk-1'))
    await recoverJournal({ ...host, stillOpen: () => false })
    expect(host.apply).not.toHaveBeenCalled()
    expect(getJournalQuestion()).toBeNull()
    expect(map.has(KEY)).toBe(true)
  })

  it('a waiting record that no longer parses as the book goes without a question', async () => {
    const { map, host } = world()
    map.set(foundKey(KEY), { ...edited('disk-0'), book: '{' })
    await recoverJournal(host)
    await host.journal.idle()
    expect(getJournalQuestion()).toBeNull()
    expect(map.size).toBe(0)
  })

  it('Keep as a copy: a copy is written, the record goes, the person is told its title', async () => {
    const { map, host, said } = world()
    map.set(KEY, edited('disk-0'))
    await recoverJournal(host)
    expect(host.apply).not.toHaveBeenCalled()
    expect([...map.keys()]).toEqual([foundKey(KEY)])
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
      expect([...map.keys()]).toEqual([foundKey(KEY)])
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
    expect(map.has(foundKey(KEY))).toBe(false)
  })

  it('a record with the content of the file, or one that does not parse, goes; nothing applied or asked', async () => {
    for (const record of [
      (disk: Book) => journalRecord(disk, 'disk-1', null, 1),
      () => ({ ...edited('disk-1'), book: '{' }),
    ]) {
      const { map, host, disk } = world()
      // The disk book as a load gives it (parsed), so the same content reads the same.
      const loaded = recordedBook(journalRecord(disk, null, null, 0), disk)
      assert(loaded !== null)
      map.set(KEY, record(loaded))
      await recoverJournal({ ...host, book: () => loaded })
      await host.journal.idle()
      expect(host.apply).not.toHaveBeenCalled()
      expect(getJournalQuestion()).toBeNull()
      expect(map.size).toBe(0)
    }
  })

  it('an edit made while the records were read wins: the record is asked about, not applied', async () => {
    const { map, host } = world()
    map.set(KEY, edited('disk-1'))
    let generation = 0
    const store = host.journal
    const take = store.take.bind(store)
    vi.spyOn(store, 'take').mockImplementation(async (...args) => {
      const taken = await take(...args)
      generation = 1
      return taken
    })
    await recoverJournal({ ...host, generation: () => generation })
    expect(host.apply).not.toHaveBeenCalled()
    expect(getJournalQuestion()?.title).toBe('Disk')
    expect([...map.keys()]).toEqual([foundKey(KEY)])
  })

  it('a record set aside earlier is asked about again; nothing else is dropped', async () => {
    const { map, host } = world()
    map.set(foundKey(KEY), edited('disk-0'))
    const dropLive = vi.spyOn(host.journal, 'dropLive')
    await recoverJournal(host)
    expect(dropLive).not.toHaveBeenCalled()
    expect(host.apply).not.toHaveBeenCalled()
    expect(getJournalQuestion()?.title).toBe('Disk')
  })

  it('a book closed before the question: the record is set aside, nothing asked', async () => {
    const { map, host } = world()
    map.set(KEY, edited('disk-0'))
    const stillOpen = vi
      .fn<() => boolean>()
      .mockReturnValueOnce(true)
      .mockReturnValue(false)
    await recoverJournal({ ...host, stillOpen })
    expect(getJournalQuestion()).toBeNull()
    expect([...map.keys()]).toEqual([foundKey(KEY)])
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
    const { map, disk, journal } = world()
    expect(await journaledBook(journal, KEY, disk, 'disk-1')).toBe(disk)
    map.set(KEY, edited('disk-0'))
    expect(await journaledBook(journal, KEY, disk, 'disk-1')).toBe(disk)
    expect((await journaledBook(journal, KEY, disk, 'disk-0')).title).toBe(
      'Edited',
    )
    map.set(KEY, { ...edited('disk-0'), book: '{' })
    expect(await journaledBook(journal, KEY, disk, 'disk-0')).toBe(disk)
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
