import { describe, expect, it } from 'vitest'
import type { JournalStore } from './editJournal'
import {
  createJournalFolders,
  FOLDERS_KEY,
  journalFolderId,
  sameFolder,
} from './journalFolder'

/* The journal's own name for each library folder: a copy of a folder (same library id, same book ids) gets a
   name of its own, so its records never mix with the first folder's. */

function memory(options: { failGet?: boolean; failPut?: boolean } = {}) {
  const map = new Map<string, unknown>()
  const store: JournalStore = {
    get: (key) =>
      options.failGet === true
        ? Promise.reject(new Error('gone'))
        : Promise.resolve(map.get(key)),
    put: (key, value) => {
      if (options.failPut === true) return Promise.reject(new Error('full'))
      map.set(key, value)
      return Promise.resolve()
    },
    del: (key) => {
      map.delete(key)
      return Promise.resolve()
    },
    keys: () => Promise.resolve([...map.keys()]),
  }
  return { map, store }
}

/** A handle as the browser gives it: `isSameEntry` says whether two name one folder. */
const handle = (path: string, broken = false) => ({
  path,
  isSameEntry: (other: unknown) =>
    broken
      ? Promise.reject(new Error('gone'))
      : Promise.resolve((other as { path?: string }).path === path),
})

describe('journal folder names', () => {
  it('one folder keeps its name; another folder (a copy) gets a new one', async () => {
    const { map, store } = memory()
    let n = 0
    const newId = () => `f${String((n += 1))}`
    expect(await journalFolderId(store, handle('/a'), newId)).toBe('f1')
    expect(await journalFolderId(store, handle('/a'), newId)).toBe('f1')
    expect(await journalFolderId(store, handle('/b'), newId)).toBe('f2')
    expect(await journalFolderId(store, handle('/b'), newId)).toBe('f2')
    expect((map.get(FOLDERS_KEY) as unknown[]).length).toBe(2)
  })

  it('a stored list of another shape counts as none; entries without an id are skipped', async () => {
    const { map, store } = memory()
    map.set(FOLDERS_KEY, 'nonsense')
    expect(await journalFolderId(store, handle('/a'), () => 'x')).toBe('x')
    map.set(FOLDERS_KEY, [
      null,
      { handle: handle('/a') },
      { id: 'y', handle: handle('/a') },
    ])
    expect(await journalFolderId(store, handle('/a'), () => 'z')).toBe('y')
  })

  it('a database that fails names no folder', async () => {
    expect(
      await journalFolderId(
        memory({ failGet: true }).store,
        handle('/a'),
        () => 'x',
      ),
    ).toBeNull()
    expect(
      await journalFolderId(
        memory({ failPut: true }).store,
        handle('/a'),
        () => 'x',
      ),
    ).toBeNull()
  })

  it('same folder: the same object, isSameEntry (a throw is no), else equal plain fields', async () => {
    const a = handle('/a')
    expect(await sameFolder(a, a)).toBe(true)
    expect(await sameFolder(handle('/a'), handle('/a'))).toBe(true)
    expect(await sameFolder(handle('/a'), handle('/b'))).toBe(false)
    expect(await sameFolder(handle('/a', true), handle('/a'))).toBe(false)
    expect(await sameFolder({ name: 'L' }, { name: 'L' })).toBe(true)
    expect(await sameFolder({ name: 'L' }, { name: 'M' })).toBe(false)
    expect(await sameFolder(null, { name: 'L' })).toBe(false)
    expect(await sameFolder({ name: 'L' }, null)).toBe(false)
    expect(await sameFolder('L', 'M')).toBe(false)
    // The same handle is one folder before any field is read (a cyclic one cannot be compared by fields).
    const cyclic: { self?: unknown } = {}
    cyclic.self = cyclic
    expect(await sameFolder(cyclic, cyclic)).toBe(true)
  })

  it('keys by storage: the unknown-folder key until named, the folder key after; none without a database', async () => {
    const { store } = memory()
    const folders = createJournalFolders(
      () => store,
      () => 'f1',
    )
    const storage = {}
    const before = folders.keys(storage, 'lib', 'b1')
    expect(before.now).toBe('?lib/b1')
    expect(before.loose).toBe('?lib/b1')
    folders.register(storage, handle('/a'))
    const pending = folders.keys(storage, 'lib', 'b1')
    expect(pending.now).toBe('?lib/b1')
    expect(await pending.ready).toBe('f1/b1')
    expect(folders.keys(storage, 'lib', 'b1').now).toBe('f1/b1')
    // A second register of the same storage changes nothing.
    folders.register(storage, handle('/b'))
    expect(folders.keys(storage, 'lib', 'b1').now).toBe('f1/b1')
    expect(await folders.keys(null, 'lib', 'b1').ready).toBe('?lib/b1')

    const bare = createJournalFolders(
      () => null,
      () => 'f9',
    )
    const other = {}
    bare.register(other, handle('/a'))
    expect(bare.keys(other, 'lib', 'b1').now).toBe('?lib/b1')
    expect(await bare.keys(other, 'lib', 'b1').ready).toBe('?lib/b1')

    const broken = createJournalFolders(
      () => memory({ failGet: true }).store,
      () => 'f9',
    )
    broken.register(other, handle('/a'))
    expect(await broken.keys(other, 'lib', 'b1').ready).toBe('?lib/b1')
  })
})
