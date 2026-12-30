import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { fc, test } from '@fast-check/vitest'
import { describe, expect, it } from 'vitest'

import { parseBook, serializeBook, type Book } from '../core'
import { placeAsset } from '../core/ops/place'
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
