import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { fc, test } from '@fast-check/vitest'
import { describe, expect, it } from 'vitest'

import {
  parseBook,
  removeManyFromGallery,
  serializeBook,
  type Book,
} from '../core'
import { placeAsset } from '../core/ops/place'
import { ensureDefaultParent } from '../core/parentSpreads'
import { makeFrame } from '../core/testing/fixtures'
import { loadBookTextSync } from './fsa/bookLoadWorkerClient'
import { createFsaLibraryStorage } from './fsa/fsaLibraryStorage'
import type { LibraryDirectoryHandle, LibraryFileHandle } from './fsa/handles'
import { BOOK_JSON, BOOKS_DIR, PHOTOS_JSON } from './fsa/layout'
import {
  createMemoryDirectory,
  readMemoryFileText,
} from './fsa/memoryDirectory'
import { photoListFile, smallBookJson } from './photoList'
import {
  bigTrayBook as bigBook,
  splitPhotoList,
  trayPhoto as photo,
} from './photoList.test-helpers'

/*
 * photo-list-write: `saveBook` / `createBook` write `photos.json` (the whole
 * tray, only when it changed) and then a small `book.json`.
 */

const OLD = join(process.cwd(), 'e2e/fixtures/old-libraries')

interface Log {
  /** `getFile` of a file by name, in order. */
  opened: string[]
  /** Text written, by file name. */
  written: { name: string; length: number }[]
}

function recordFile(
  file: LibraryFileHandle,
  name: string,
  log: Log,
): LibraryFileHandle {
  return new Proxy(file, {
    get(target, key) {
      const value = Reflect.get(target, key) as unknown
      if (key === 'writeText') {
        return (text: string) => {
          log.written.push({ name, length: text.length })
          return target.writeText(text)
        }
      }
      return typeof value === 'function'
        ? (value.bind(target) as unknown)
        : value
    },
  })
}

/** The directory with each `getFile` and `writeText` logged, at any depth. */
function recorded(
  dir: LibraryDirectoryHandle,
  log: Log,
): LibraryDirectoryHandle {
  return new Proxy(dir, {
    get(target, key) {
      if (key === 'getDirectory') {
        return async (name: string, options?: { create?: boolean }) =>
          recorded(await target.getDirectory(name, options), log)
      }
      if (key === 'getFile') {
        return async (name: string, options?: { create?: boolean }) => {
          log.opened.push(name)
          return recordFile(await target.getFile(name, options), name, log)
        }
      }
      const value = Reflect.get(target, key) as unknown
      return typeof value === 'function'
        ? (value.bind(target) as unknown)
        : value
    },
  })
}

function harness(root = createMemoryDirectory()) {
  const log: Log = { opened: [], written: [] }
  const storage = createFsaLibraryStorage({
    root: recorded(root, log),
    loadBookText: loadBookTextSync,
  })
  const clear = () => {
    log.opened.length = 0
    log.written.length = 0
  }
  return { root, log, storage, clear }
}

const fileText = (
  root: LibraryDirectoryHandle,
  id: string,
  name: string,
): Promise<string | undefined> =>
  readMemoryFileText(root, [BOOKS_DIR, id, name])

function need<T>(value: T | undefined | null | false): T {
  if (value === undefined || value === null || value === false)
    throw new Error('missing')
  return value
}

function parsed(input: unknown): Book {
  const result = parseBook(input)
  if (!result.ok) throw new Error(result.code)
  return result.book
}

/** The book as the whole single-file save would bring it back. */
const reread = (book: Book): Book =>
  parsed(JSON.parse(JSON.stringify(serializeBook(book))))

describe('a page edit writes a small book.json', () => {
  it('with 8,333 photos: under 100 KB, photos.json not opened', async () => {
    const { root, log, storage, clear } = harness()
    const book = bigBook(8333, 120)
    expect((await storage.createBook(book)).ok).toBe(true)
    const list = need(await fileText(root, 'big', PHOTOS_JSON))
    // the whole tray is about 2.6 MB
    expect(list.length).toBeGreaterThan(2_000_000)

    // a reopen (the editor's load), then a crop change on a page
    const loaded = await storage.loadBook('big')
    const open = need(loaded.ok && loaded.value)
    const spread = need(open.spreads[0])
    const frame = need(spread.frames[0])
    const edited: Book = {
      ...open,
      spreads: [
        {
          ...spread,
          frames: [
            { ...frame, crop: { zoom: 1.5, center: { x: 0.4, y: 0.6 } } },
            ...spread.frames.slice(1),
          ],
        },
        ...open.spreads.slice(1),
      ],
    }
    clear()
    const saved = await storage.saveBook(edited)
    expect(saved.ok && saved.value).toBe(edited)
    expect(log.opened).toEqual([BOOK_JSON])
    expect(log.written).toEqual([
      { name: BOOK_JSON, length: expect.any(Number) as number },
    ])
    expect(need(log.written[0]).length).toBeLessThan(100_000)
    expect(await fileText(root, 'big', PHOTOS_JSON)).toBe(list)

    const again = await harness(root).storage.loadBook('big')
    expect(need(again.ok && again.value)).toEqual(reread(edited))
  })

  it('placing a tray photo keeps the list as it is', async () => {
    const { log, storage, clear } = harness()
    const book = bigBook(50, 3)
    await storage.createBook(book)
    clear()
    const placed = placeAsset(book, 's-0', 's-0-f3', 'p-40')
    expect(placed.gallery).toBe(book.gallery)
    await storage.saveBook(placed)
    expect(log.opened).toEqual([BOOK_JSON])
  })

  it('after a save that wrote a changed tray, a page edit on the same adapter skips the list', async () => {
    const { root, log, storage, clear } = harness()
    const book = bigBook(8333, 120)
    await storage.createBook(book)
    const reordered = { ...book, gallery: [...book.gallery].reverse() }
    clear()
    await storage.saveBook(reordered)
    expect(log.written.map((w) => w.name)).toEqual([PHOTOS_JSON, BOOK_JSON])
    const list = need(await fileText(root, 'big', PHOTOS_JSON))

    const edited: Book = { ...reordered, spreads: [...reordered.spreads] }
    clear()
    expect((await storage.saveBook(edited)).ok).toBe(true)
    expect(log.opened).toEqual([BOOK_JSON])
    expect(log.written.map((w) => w.name)).toEqual([BOOK_JSON])
    expect(need(log.written[0]).length).toBeLessThan(100_000)
    expect(await fileText(root, 'big', PHOTOS_JSON)).toBe(list)
  })
})

describe('when the list is written', () => {
  it('createBook writes photos.json first, then book.json', async () => {
    const { log, storage } = harness()
    const book = bigBook(10, 2)
    const created = await storage.createBook(book)
    expect(created.ok && created.value).toBe(book)
    expect(log.written.map((w) => w.name)).toEqual([PHOTOS_JSON, BOOK_JSON])
  })

  it('a tray change, a record change, another adapter or a book from a leave copy writes it', async () => {
    const { root, log, storage, clear } = harness()
    const book = bigBook(10, 2)
    await storage.createBook(book)

    // each step from the one before: only the named object is new
    const steps: ((at: Book) => Book)[] = [
      (at) => ({ ...at, gallery: [...at.gallery].reverse() }),
      (at) => ({ ...at, assets: { ...at.assets } }),
      // a leave copy: the book parsed again, other objects
      (at) => reread(at),
    ]
    let at = book
    for (const change of steps) {
      at = change(at)
      clear()
      await storage.saveBook(at)
      expect(log.written.map((w) => w.name)).toEqual([PHOTOS_JSON, BOOK_JSON])
    }

    const other = harness(root)
    await other.storage.saveBook(book)
    expect(other.log.written.map((w) => w.name)).toEqual([
      PHOTOS_JSON,
      BOOK_JSON,
    ])
  })

  it('undo across a save: the older tray is written again', async () => {
    const { root, log, storage, clear } = harness()
    const book = bigBook(10, 2)
    await storage.createBook(book)
    const fewer = { ...book, gallery: book.gallery.slice(0, 5) }
    await storage.saveBook(fewer)
    clear()
    await storage.saveBook(book)
    expect(log.written.map((w) => w.name)).toEqual([PHOTOS_JSON, BOOK_JSON])
    const loaded = await harness(root).storage.loadBook('big')
    expect(need(loaded.ok && loaded.value).gallery).toEqual(book.gallery)
  })

  it('a failed load forgets the list: the next save writes it', async () => {
    const { root, log, storage, clear } = harness()
    const book = bigBook(10, 2)
    await storage.createBook(book)
    const books = await root.getDirectory(BOOKS_DIR)
    const dir = await books.getDirectory('big')
    const good = need(await fileText(root, 'big', BOOK_JSON))
    await (await dir.getFile(BOOK_JSON)).writeText('{')
    expect((await storage.loadBook('big')).ok).toBe(false)
    await (await dir.getFile(BOOK_JSON)).writeText(good)
    clear()
    await storage.saveBook(book)
    expect(log.written.map((w) => w.name)).toEqual([PHOTOS_JSON, BOOK_JSON])
  })

  it('a book opened with its list lost writes no shorter list until its tray changes', async () => {
    const { root, log, storage, clear } = harness()
    const book = bigBook(10, 2)
    await storage.createBook(book)
    const dir = await (await root.getDirectory(BOOKS_DIR)).getDirectory('big')
    await (await dir.getFile(PHOTOS_JSON)).writeText('not json')

    const loaded = await storage.loadBook('big')
    const short = need(loaded.ok && loaded.value)
    expect(short.gallery).toEqual(['p-0', 'p-1'])
    clear()
    await storage.saveBook({ ...short, title: 'Renamed' })
    expect(log.opened).toEqual([BOOK_JSON])
    expect(await fileText(root, 'big', PHOTOS_JSON)).toBe('not json')

    // the folder rescan refills the tray: that tray is written
    await storage.saveBook(book)
    const reopened = await harness(root).storage.loadBook('big')
    expect(need(reopened.ok && reopened.value).gallery).toEqual(book.gallery)
  })

  it('delete takes both files along', async () => {
    const { root, storage } = harness()
    await storage.createBook(bigBook(10, 2))
    expect((await storage.deleteBook('big')).ok).toBe(true)
    expect(await fileText(root, 'big', PHOTOS_JSON)).toBeUndefined()
    expect((await storage.loadBook('big')).ok).toBe(false)
  })

  it('a book deleted and written again whole by someone else gets its list at the next save', async () => {
    const { log, storage, clear } = harness()
    const book = bigBook(10, 2)
    await storage.createBook(book)
    await storage.deleteBook('big')
    await storage.seedRawBook('big', serializeBook(book))
    clear()
    await storage.saveBook(book)
    expect(log.written.map((w) => w.name)).toEqual([PHOTOS_JSON, BOOK_JSON])
  })

  it('the list file skips a tray id without a record', () => {
    const book = bigBook(3, 1)
    const stray = { ...book, gallery: ['p-0', 'ghost', 'p-2'] }
    const file = photoListFile(stray)
    expect(file.gallery).toEqual(['p-0', 'p-2'])
    expect(Object.keys(file.assets)).toEqual(['p-0', 'p-2'])
    expect(photoListFile({ ...book, gallery: [] })).toEqual({
      version: 1,
      bookId: 'big',
      gallery: [],
      assets: {},
    })
  })

  it('the small book.json skips a kept tray id without a record', () => {
    const book = bigBook(3, 1)
    const stray = { ...book, gallery: ['p-0', 'ghost', 'p-2'] }
    const small = smallBookJson(stray, new Set(['ghost', 'p-2']))
    expect(small.gallery).toEqual(['p-0', 'p-2'])
    expect(Object.hasOwn(small.assets as object, 'ghost')).toBe(false)
    expect(parseBook(small).ok).toBe(true)
  })
})

async function writeTree(
  dir: LibraryDirectoryHandle,
  path: string,
): Promise<void> {
  for (const name of readdirSync(path)) {
    const full = join(path, name)
    if (statSync(full).isDirectory()) {
      await writeTree(await dir.getDirectory(name, { create: true }), full)
    } else {
      const file = await dir.getFile(name, { create: true })
      await file.writeText(readFileSync(full, 'utf8'))
    }
  }
}

describe('an old library is split at its first save, never on open', () => {
  for (const libraryName of readdirSync(OLD)) {
    it(libraryName, async () => {
      const root = createMemoryDirectory()
      await writeTree(root, join(OLD, libraryName))
      const [id] = readdirSync(join(OLD, libraryName, BOOKS_DIR))
      const bookId = need(id)
      const before = need(await fileText(root, bookId, BOOK_JSON))
      const { log, storage } = harness(root)

      const loaded = await storage.loadBook(bookId)
      const book = need(loaded.ok && loaded.value)
      expect(log.written).toEqual([])
      expect(await fileText(root, bookId, BOOK_JSON)).toBe(before)

      await storage.saveBook(book)
      expect(log.written.map((w) => w.name)).toEqual([PHOTOS_JSON, BOOK_JSON])
      const small = JSON.parse(
        need(await fileText(root, bookId, BOOK_JSON)),
      ) as { photoList?: unknown }
      expect(small.photoList).toEqual({ count: book.gallery.length })
      const again = await harness(root).storage.loadBook(bookId)
      expect(need(again.ok && again.value)).toEqual(reread(book))
    })
  }
})

/*
 * Split and join give the same book after random edits: the model book is
 * edited as the store does (structural sharing), saved and opened again
 * through the adapter, with reopens by the same and by a new adapter.
 */
type Step =
  | { type: 'title'; title: string }
  | { type: 'add'; n: number }
  | { type: 'drop'; at: number }
  | { type: 'place'; at: number; frame: number }
  | { type: 'unplace'; frame: number }
  | { type: 'reorder' }
  | { type: 'record'; at: number }
  | { type: 'reopen'; fresh: boolean }

const step: fc.Arbitrary<Step> = fc.oneof(
  fc.record({ type: fc.constant('title' as const), title: fc.string() }),
  fc.record({
    type: fc.constant('add' as const),
    n: fc.integer({ min: 1, max: 4 }),
  }),
  fc.record({ type: fc.constant('drop' as const), at: fc.nat() }),
  fc.record({
    type: fc.constant('place' as const),
    at: fc.nat(),
    frame: fc.nat({ max: 7 }),
  }),
  fc.record({
    type: fc.constant('unplace' as const),
    frame: fc.nat({ max: 7 }),
  }),
  fc.record({ type: fc.constant('reorder' as const) }),
  fc.record({ type: fc.constant('record' as const), at: fc.nat() }),
  fc.record({ type: fc.constant('reopen' as const), fresh: fc.boolean() }),
)

const FRAMES = [0, 1].flatMap((s) =>
  [0, 1, 2, 3].map((f) => ({
    spread: `s-${String(s)}`,
    frame: `s-${String(s)}-f${String(f)}`,
  })),
)

function placedIds(book: Book): Set<string> {
  return new Set(
    book.spreads.flatMap((s) =>
      s.frames.flatMap((f) => (f.assetId === undefined ? [] : [f.assetId])),
    ),
  )
}

function edit(book: Book, s: Step, next: () => number): Book {
  switch (s.type) {
    case 'title':
      return { ...book, title: s.title }
    case 'add': {
      const added = Array.from({ length: s.n }, () => `p-${String(next())}`)
      return {
        ...book,
        gallery: [...book.gallery, ...added],
        assets: {
          ...book.assets,
          ...Object.fromEntries(added.map((id, i) => [id, photo(next() + i)])),
        },
      }
    }
    case 'drop': {
      const placed = placedIds(book)
      const free = book.gallery.filter((id) => !placed.has(id))
      const id = free[s.at % Math.max(free.length, 1)]
      if (id === undefined) return book
      const assets = Object.fromEntries(
        Object.entries(book.assets).filter(([key]) => key !== id),
      )
      return { ...book, gallery: book.gallery.filter((g) => g !== id), assets }
    }
    case 'place': {
      const id = book.gallery[s.at % Math.max(book.gallery.length, 1)]
      const at = need(FRAMES[s.frame])
      return id === undefined ? book : placeAsset(book, at.spread, at.frame, id)
    }
    case 'unplace': {
      const at = need(FRAMES[s.frame])
      return {
        ...book,
        spreads: book.spreads.map((sp) =>
          sp.id !== at.spread
            ? sp
            : {
                ...sp,
                frames: sp.frames.map((f) => {
                  if (f.id !== at.frame || f.assetId === undefined) return f
                  const rest = { ...f }
                  delete rest.assetId
                  delete rest.crop
                  return rest
                }),
              },
        ),
      }
    }
    case 'reorder':
      return { ...book, gallery: [...book.gallery].reverse() }
    case 'record': {
      const id = book.gallery[s.at % Math.max(book.gallery.length, 1)]
      if (id === undefined) return book
      const asset = need(book.assets[id])
      return {
        ...book,
        assets: {
          ...book.assets,
          [id]: { ...asset, byteSize: (asset.byteSize ?? 0) + 1 },
        },
      }
    }
    case 'reopen':
      return book
  }
}

describe('split and join give the same book after random edits', () => {
  // A run saves and reopens up to 20 times: 100 runs, with room on a loaded machine.
  test.prop([fc.array(step, { minLength: 1, maxLength: 20 })], {
    numRuns: 100,
  })(
    'every reopen equals the book last saved',
    async (steps) => {
      const root = createMemoryDirectory()
      let storage = harness(root).storage
      let book = bigBook(6, 5)
      let counter = 100
      const next = () => (counter += 1)
      await storage.createBook(book)
      for (const s of steps) {
        if (s.type === 'reopen') {
          if (s.fresh) storage = harness(root).storage
          const loaded = await storage.loadBook('big')
          book = need(loaded.ok && loaded.value)
          continue
        }
        book = edit(book, s, next)
        await storage.saveBook(book)
        const reopened = await harness(root).storage.loadBook('big')
        expect(need(reopened.ok && reopened.value)).toEqual(reread(book))
      }
    },
    60_000,
  )

  test.prop([fc.array(step, { maxLength: 25 })], { numRuns: 150 })(
    'the two files are the split of the whole book',
    (steps) => {
      let book = bigBook(6, 5)
      let counter = 100
      for (const s of steps) {
        book = edit(book, s, () => (counter += 1))
      }
      const { bookJson, photosJson } = splitPhotoList(book)
      expect(JSON.parse(JSON.stringify(smallBookJson(book)))).toEqual(
        JSON.parse(JSON.stringify(bookJson)),
      )
      expect(photoListFile(book)).toEqual(photosJson)
    },
  )
})

/*
 * The second data review of #1583 (F1–F3): a tray photo is in one of the
 * two files after every save, whatever the list was at load.
 */

/** The directory with `writeText` of the file named `fail.name` refused (a full disk). */
function failing(
  dir: LibraryDirectoryHandle,
  fail: { name?: string },
): LibraryDirectoryHandle {
  return new Proxy(dir, {
    get(target, key) {
      if (key === 'getDirectory') {
        return async (name: string, options?: { create?: boolean }) =>
          failing(await target.getDirectory(name, options), fail)
      }
      if (key === 'getFile') {
        return async (name: string, options?: { create?: boolean }) => {
          const file = await target.getFile(name, options)
          return new Proxy(file, {
            get(f, k) {
              if (k === 'writeText') {
                return (text: string) =>
                  fail.name === name
                    ? Promise.reject(new Error('disk full'))
                    : f.writeText(text)
              }
              const value = Reflect.get(f, k) as unknown
              return typeof value === 'function'
                ? (value.bind(f) as unknown)
                : value
            },
          })
        }
      }
      const value = Reflect.get(target, key) as unknown
      return typeof value === 'function'
        ? (value.bind(target) as unknown)
        : value
    },
  })
}

type ListDamage = 'gone' | 'not-json' | 'short' | 'version-2' | 'older'

/**
 * Damages `photos.json` of book `big` as a copy, a sync or a newer app may
 * leave it. `older` is a list a sync left behind: the text `older` when
 * given, else this list with an older record (another `byteSize`) in
 * every row.
 */
async function damageList(
  root: LibraryDirectoryHandle,
  how: ListDamage,
  id = 'p-1',
  older?: string,
): Promise<void> {
  const dir = await (await root.getDirectory(BOOKS_DIR)).getDirectory('big')
  if (!(await dir.list()).some((entry) => entry.name === PHOTOS_JSON)) {
    return
  }
  if (how === 'gone') {
    await dir.removeEntry(PHOTOS_JSON)
    return
  }
  const file = await dir.getFile(PHOTOS_JSON)
  if (older !== undefined) {
    await file.writeText(older)
    return
  }
  if (how === 'not-json') {
    await file.writeText('not json')
    return
  }
  const text = await file.getText()
  if (!text.startsWith('{')) {
    // already not JSON
    return
  }
  const list = JSON.parse(text) as {
    version: number
    gallery: string[]
    assets: Record<string, Record<string, unknown>>
  }
  if (how === 'version-2') {
    list.version = 2
  } else if (how === 'older') {
    list.assets = Object.fromEntries(
      Object.entries(list.assets).map(([key, record]) => [
        key,
        { ...record, byteSize: Number(record.byteSize ?? 0) + 1000 },
      ]),
    )
  } else {
    list.gallery = list.gallery.filter((g) => g !== id)
    list.assets = Object.fromEntries(
      Object.entries(list.assets).filter(([key]) => key !== id),
    )
  }
  await file.writeText(JSON.stringify(list))
}

/** `book` with frame `n` of the first spread empty. */
function unplaceFirst(book: Book, n: number): Book {
  return edit(book, { type: 'unplace', frame: n }, () => 0)
}

async function open(
  storage: ReturnType<typeof harness>['storage'],
): Promise<Book> {
  const loaded = await storage.loadBook('big')
  return need(loaded.ok && loaded.value)
}

describe('a tray photo is in one of the two files after every save', () => {
  it.each(['gone', 'not-json', 'short'] as const)(
    'F1: list %s at load, a photo taken off its page stays in the tray',
    async (how) => {
      const root = createMemoryDirectory()
      await harness(root).storage.createBook(bigBook(10, 3))
      await damageList(root, how)
      const { storage } = harness(root)
      const opened = await open(storage)
      expect(opened.gallery).toContain('p-1')
      // gallery and assets stay the very objects: the list is not written
      const edited = unplaceFirst(opened, 1)
      expect(edited.gallery).toBe(opened.gallery)
      await storage.saveBook(edited)
      const again = await open(harness(root).storage)
      expect(again.gallery).toEqual(edited.gallery)
      // and a second save with the same tray keeps it as well
      await storage.saveBook({ ...edited, title: 'Again' })
      expect((await open(harness(root).storage)).gallery).toEqual(
        edited.gallery,
      )
    },
  )

  it('F1: once the tray changes the list is written whole and book.json is small again', async () => {
    const root = createMemoryDirectory()
    await harness(root).storage.createBook(bigBook(10, 3))
    await damageList(root, 'gone')
    const { storage } = harness(root)
    const edited = unplaceFirst(await open(storage), 1)
    await storage.saveBook(edited)
    const changed = { ...edited, gallery: [...edited.gallery].reverse() }
    await storage.saveBook(changed)
    const small = JSON.parse(
      need(await fileText(root, 'big', BOOK_JSON)),
    ) as Book
    expect(small.gallery).toEqual(['p-2', 'p-0'])
    expect((await open(harness(root).storage)).gallery).toEqual(changed.gallery)
  })

  it('F2: of two tray photos of one file, removing one keeps the other', async () => {
    const root = createMemoryDirectory()
    const { storage } = harness(root)
    const base = bigBook(10, 3)
    const book = {
      ...base,
      assets: { ...base.assets, 'p-9': { ...need(base.assets['p-8']) } },
    }
    await storage.createBook(book)
    const removed = removeManyFromGallery(book, ['p-8'])
    expect(removed.gallery).toContain('p-9')
    await storage.saveBook(removed)
    expect(await open(harness(root).storage)).toEqual(reread(removed))
  })

  it('F3: a failed book.json write does not let the retry overwrite a lost list', async () => {
    const root = createMemoryDirectory()
    const fail: { name?: string } = {}
    const storage = createFsaLibraryStorage({
      root: failing(root, fail),
      loadBookText: loadBookTextSync,
    })
    await storage.createBook(bigBook(10, 2))
    await damageList(root, 'version-2')
    const newer = need(await fileText(root, 'big', PHOTOS_JSON))
    const edited = { ...(await open(storage)), title: 'n' }
    fail.name = BOOK_JSON
    await expect(storage.saveBook(edited)).rejects.toThrow('disk full')
    delete fail.name
    expect(await fileText(root, 'big', PHOTOS_JSON)).toBe(newer)
    await storage.saveBook(edited)
    expect(await fileText(root, 'big', PHOTOS_JSON)).toBe(newer)
  })

  it('F4: an older list with an older record of a page photo keeps the newer record', async () => {
    const root = createMemoryDirectory()
    const book = bigBook(10, 3)
    await harness(root).storage.createBook(book)
    const older = need(await fileText(root, 'big', PHOTOS_JSON))
    const relinked = {
      ...book,
      assets: {
        ...book.assets,
        'p-1': {
          ...need(book.assets['p-1']),
          sourceRootId: 'relink-new',
          relativePath: 'moved/a.jpg',
        },
      },
    }
    await harness(root).storage.saveBook(relinked)
    // a lagging sync puts back the list from before the relink
    await damageList(root, 'older', 'p-1', older)
    const { storage } = harness(root)
    const opened = await open(storage)
    expect(opened.assets['p-1']?.relativePath).toBe('moved/a.jpg')
    // p-1 leaves its page; gallery and assets stay the very objects
    const edited = unplaceFirst(opened, 1)
    expect(edited.assets).toBe(opened.assets)
    expect(placedIds(edited).has('p-1')).toBe(false)
    await storage.saveBook(edited)
    const again = await open(harness(root).storage)
    expect(again.assets['p-1']).toEqual(opened.assets['p-1'])
    expect(again).toEqual(reread(edited))
  })

  it("round trip: new → 5cbadcf's whole-book writer → new", async () => {
    const root = createMemoryDirectory()
    const book = bigBook(30, 6)
    await harness(root).storage.createBook(book)
    // 5cbadcf reads as this reader (slice C) and saves `serializeBook` whole.
    const older = harness(root).storage
    const read = await open(older)
    expect(read).toEqual(reread(book))
    const cut = removeManyFromGallery(read, ['p-20', 'p-2'])
    await older.seedRawBook('big', serializeBook(cut))
    expect(await fileText(root, 'big', BOOK_JSON)).not.toContain('photoList')

    const newer = harness(root).storage
    const back = await open(newer)
    expect(back).toEqual(reread(cut))
    await newer.saveBook({ ...back, title: 'x' })
    const again = await open(harness(root).storage)
    expect(again).toEqual(reread({ ...cut, title: 'x' }))
    await older.seedRawBook('big', serializeBook(again))
    expect(await open(harness(root).storage)).toEqual(again)
  })
})

/*
 * The property test again with what the review asked for: removed photos
 * (and twins of their files), photos on the cover, the endpapers and a
 * master, a list damaged between saves, and a write of either file that
 * fails once.
 */
type MoreStep =
  | Step
  | { type: 'remove'; at: number }
  | { type: 'twin'; at: number }
  | { type: 'cover'; at: number; back: boolean }
  | { type: 'endpaper'; at: number; back: boolean }
  | { type: 'master'; at: number }
  | { type: 'damage'; how: ListDamage; at: number }
  | { type: 'fail'; file: typeof BOOK_JSON | typeof PHOTOS_JSON }

const moreStep: fc.Arbitrary<MoreStep> = fc.oneof(
  step,
  fc.record({ type: fc.constant('remove' as const), at: fc.nat() }),
  fc.record({ type: fc.constant('twin' as const), at: fc.nat() }),
  fc.record({
    type: fc.constant('cover' as const),
    at: fc.nat(),
    back: fc.boolean(),
  }),
  fc.record({
    type: fc.constant('endpaper' as const),
    at: fc.nat(),
    back: fc.boolean(),
  }),
  fc.record({ type: fc.constant('master' as const), at: fc.nat() }),
  {
    arbitrary: fc.record({
      type: fc.constant('damage' as const),
      how: fc.constantFrom<ListDamage>(
        'gone',
        'not-json',
        'short',
        'version-2',
        'older',
        'older',
      ),
      at: fc.nat(),
    }),
    weight: 2,
  },
  // A photo taken off its page keeps the tray objects: the list is not
  // written, so `book.json` alone must keep what an older list lacks.
  {
    arbitrary: fc.record({
      type: fc.constant('unplace' as const),
      frame: fc.nat({ max: 7 }),
    }),
    weight: 2,
  },
  fc.record({
    type: fc.constant('fail' as const),
    file: fc.constantFrom(BOOK_JSON, PHOTOS_JSON),
  }),
)

function editMore(book: Book, s: MoreStep, next: () => number): Book {
  const pickId = (at: number) =>
    book.gallery[at % Math.max(book.gallery.length, 1)]
  switch (s.type) {
    case 'remove': {
      const id = pickId(s.at)
      return id === undefined ? book : removeManyFromGallery(book, [id])
    }
    case 'twin': {
      const id = pickId(s.at)
      if (id === undefined) return book
      const twin = `p-${String(next())}`
      return {
        ...book,
        gallery: [...book.gallery, twin],
        assets: { ...book.assets, [twin]: { ...need(book.assets[id]) } },
      }
    }
    case 'cover': {
      const id = pickId(s.at)
      if (id === undefined) return book
      const side = s.back ? 'back' : 'front'
      return {
        ...book,
        cover: { ...book.cover, [side]: { ...book.cover[side], assetId: id } },
      }
    }
    case 'endpaper': {
      const id = pickId(s.at)
      if (id === undefined) return book
      const side = s.back ? 'back' : 'front'
      return {
        ...book,
        endpapers: {
          ...book.endpapers,
          [side]: { ...book.endpapers[side], assetId: id },
        },
      }
    }
    case 'master': {
      const id = pickId(s.at)
      if (id === undefined) return book
      return {
        ...book,
        parents: need(book.parents).map((p, i) =>
          i === 0
            ? { ...p, frames: [makeFrame({ id: 'm-0', assetId: id })] }
            : p,
        ),
      }
    }
    case 'damage':
    case 'fail':
      return book
    default:
      return edit(book, s, next)
  }
}

describe('split and join give the same book with removals, covers, masters and lost lists', () => {
  test.prop([fc.array(moreStep, { minLength: 1, maxLength: 20 })], {
    numRuns: 100,
  })(
    'every reopen equals the book last saved',
    async (steps) => {
      const root = createMemoryDirectory()
      const fail: { name?: string } = {}
      const make = () =>
        createFsaLibraryStorage({
          root: failing(root, fail),
          loadBookText: loadBookTextSync,
        })
      let storage = make()
      let book = ensureDefaultParent(bigBook(6, 5))
      let counter = 100
      const next = () => (counter += 1)
      await storage.createBook(book)
      for (const s of steps) {
        if (s.type === 'reopen' || s.type === 'damage') {
          if (s.type === 'damage') {
            await damageList(root, s.how, pickTray(book, s.at))
          }
          if (s.type === 'damage' || s.fresh) storage = make()
          book = await open(storage)
          continue
        }
        if (s.type === 'fail') {
          fail.name = s.file
          const saved = await storage.saveBook(book).then(
            (r) => r.ok,
            () => false,
          )
          delete fail.name
          // A write may fail only when it has a file of that name to write.
          if (!saved) expect((await storage.saveBook(book)).ok).toBe(true)
        } else {
          book = editMore(book, s, next)
          expect((await storage.saveBook(book)).ok).toBe(true)
        }
        expect(await open(make())).toEqual(reread(book))
      }
    },
    60_000,
  )
})

function pickTray(book: Book, at: number): string {
  return book.gallery[at % Math.max(book.gallery.length, 1)] ?? 'p-1'
}
