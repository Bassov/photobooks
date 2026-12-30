import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { emptiedOnLoad, parseBook, serializeBook, type Book } from '../core'
import { processBookLoadRequest, type BookLoadResponse } from './fsa/bookLoad'
import { loadBookTextSync } from './fsa/bookLoadWorkerClient'
import { createFsaLibraryStorage } from './fsa/fsaLibraryStorage'
import type { LibraryDirectoryHandle } from './fsa/handles'
import {
  BOOK_JSON,
  BOOKS_DIR,
  bookDirectoryExists,
  PHOTOS_JSON,
  readPhotoListText,
} from './fsa/layout'
import {
  createMemoryDirectory,
  readMemoryFileText,
} from './fsa/memoryDirectory'
import {
  checkPhotoList,
  hasPhotoList,
  joinPhotoList,
  listLostOnLoad,
  mayHavePhotoList,
  sameRecord,
} from './photoList'
import { splitPhotoList } from './photoList.test-helpers'

/*
 * A book whose tray lies in `photos.json` (e2e/fixtures/v11-photo-list):
 * `book.json` holds the two photos it shows (rose on a page, bench on the
 * cover) and `photoList`; the list holds all five tray photos.
 */
const FIXTURE = join(process.cwd(), 'e2e/fixtures/v11-photo-list')
const OLD = join(process.cwd(), 'e2e/fixtures/old-libraries')
const ID = 'photo-list-book'
const BOOK_PATH = [BOOKS_DIR, ID, BOOK_JSON] as const
const LIST_PATH = [BOOKS_DIR, ID, PHOTOS_JSON] as const

const ROSE = 'asset-1-rose.jpg'
const BENCH = 'asset-2-bench.jpg'
const POND = 'asset-3-pond.jpg'
const GATE = 'asset-4-gate.jpg'
const HERON = 'asset-5-heron.jpg'
const FULL_TRAY = [POND, ROSE, GATE, BENCH, HERON]

type Json = Record<string, unknown>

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

const fixtureJson = (file: string): Json =>
  JSON.parse(readFileSync(join(FIXTURE, BOOKS_DIR, ID, file), 'utf8')) as Json

async function writeAt(
  root: LibraryDirectoryHandle,
  path: readonly string[],
  text: string,
): Promise<void> {
  let dir = root
  for (const name of path.slice(0, -1)) {
    dir = await dir.getDirectory(name, { create: true })
  }
  const file = await dir.getFile(path[path.length - 1] ?? '', {
    create: true,
  })
  await file.writeText(text)
}

/** A copy of the fixture, `book.json` and `photos.json` changed as the test needs. */
async function library(edit?: {
  book?: (book: Json) => void
  list?: (list: Json) => string | undefined
}) {
  const root = createMemoryDirectory()
  await writeTree(root, FIXTURE)
  if (edit?.book !== undefined) {
    const book = fixtureJson(BOOK_JSON)
    edit.book(book)
    await writeAt(root, BOOK_PATH, JSON.stringify(book))
  }
  if (edit?.list !== undefined) {
    const list = fixtureJson(PHOTOS_JSON)
    const text = edit.list(list)
    if (text === undefined) {
      const dir = await (await root.getDirectory(BOOKS_DIR)).getDirectory(ID)
      await dir.removeEntry(PHOTOS_JSON)
    } else {
      await writeAt(root, LIST_PATH, text)
    }
  }
  return root
}

const storageOf = (root: LibraryDirectoryHandle) =>
  createFsaLibraryStorage({ root, loadBookText: loadBookTextSync })

async function open(root: LibraryDirectoryHandle): Promise<Book> {
  const loaded = await storageOf(root).loadBook(ID)
  if (!loaded.ok) throw new Error(`does not open: ${loaded.code}`)
  return loaded.value
}

/** Pages, cover and crops: what the list may never change. */
const pagesOf = (book: Book) => ({
  spreads: book.spreads,
  cover: book.cover,
  rose: book.assets[ROSE],
  bench: book.assets[BENCH],
})

/** `getFile(name)` fails as a disk or permission error does, at any depth. */
function failingOn(
  dir: LibraryDirectoryHandle,
  name: string,
): LibraryDirectoryHandle {
  return {
    ...dir,
    getDirectory: async (child, options) =>
      failingOn(await dir.getDirectory(child, options), name),
    getFile: (child, options) =>
      child === name
        ? Promise.reject(new DOMException('disk', 'NotReadableError'))
        : dir.getFile(child, options),
    removeEntry: (child, options) => dir.removeEntry(child, options),
    list: () => dir.list(),
  }
}

describe('a book whose tray is in photos.json', () => {
  it('opens with its full tray in the list order, pages and records of book.json kept', async () => {
    const book = await open(await library())
    expect(book.gallery).toEqual(FULL_TRAY)
    expect(listLostOnLoad(book)).toBe(false)
    expect(Object.keys(book.assets).sort()).toEqual([...FULL_TRAY].sort())
    // book.json wins for a photo in both: the list's rose has no meta.
    expect(book.assets[ROSE]?.meta).toEqual({
      title: 'The first rose',
      camera: 'Canon EOS R5',
    })
    expect(book.assets[HERON]).toEqual({
      sourceRootId: 'root-pond',
      relativePath: 'birds/heron.jpg',
      byteSize: 2048,
      mtimeMs: 1798387643499,
      capturedAt: '2026-05-14T06:10:00.000Z',
    })
    expect(book.spreads[0]?.frames[0]?.assetId).toBe(ROSE)
    expect(book.cover.front.assetId).toBe(BENCH)
  })

  it('is saved small in book.json with the field, the list left as it was while the tray is the same', async () => {
    const root = await library()
    const storage = storageOf(root)
    const loaded = await storage.loadBook(ID)
    const book = need(loaded.ok ? loaded.value : undefined)
    const edited = { ...book, title: 'Pond again' }
    const saved = await storage.saveBook(edited)
    // the book it was given, not a clone
    expect(saved.ok && saved.value).toBe(edited)
    const file = JSON.parse(
      need(await readMemoryFileText(root, [...BOOK_PATH])),
    ) as Json
    expect(file.photoList).toEqual({ count: FULL_TRAY.length })
    expect(file.gallery).toEqual([ROSE, BENCH])
    expect(Object.keys(file.assets as Json).sort()).toEqual([ROSE, BENCH])
    expect(await readMemoryFileText(root, [...LIST_PATH])).toBe(
      readFileSync(join(FIXTURE, ...LIST_PATH), 'utf8'),
    )
    expect(await open(root)).toEqual(edited)
  })

  it('writes the list again once the tray changed', async () => {
    const root = await library()
    const storage = storageOf(root)
    const loaded = await storage.loadBook(ID)
    const book = need(loaded.ok ? loaded.value : undefined)
    const fewer = { ...book, gallery: book.gallery.filter((id) => id !== GATE) }
    expect((await storage.saveBook(fewer)).ok).toBe(true)
    const list = JSON.parse(
      need(await readMemoryFileText(root, [...LIST_PATH])),
    ) as Json
    expect(list.gallery).toEqual([POND, ROSE, BENCH, HERON])
    expect((await open(root)).gallery).toEqual([POND, ROSE, BENCH, HERON])
  })

  it('is listed from book.json alone', async () => {
    const listed = await storageOf(
      failingOn(await library(), PHOTOS_JSON),
    ).listBooks()
    expect(listed.ok && listed.value.map((b) => [b.id, b.title])).toEqual([
      [ID, 'Pond'],
    ])
  })

  it('opens with the photos it uses when the list is missing', async () => {
    const whole = await open(await library())
    const book = await open(await library({ list: () => undefined }))
    expect(book.gallery).toEqual([ROSE, BENCH])
    // the open says the list is lost (interrupted-import-dates)
    expect(listLostOnLoad(book)).toBe(true)
    expect(listLostOnLoad(whole)).toBe(false)
    expect(pagesOf(book)).toEqual(pagesOf(whole))
  })

  it('opens with the photos it uses when the list is broken', async () => {
    const whole = await open(await library())
    const broken = [
      () => '{"version":1,',
      () => '',
      () => '[]',
      (list: Json) => JSON.stringify({ ...list, version: 2 }),
      (list: Json) => JSON.stringify({ ...list, bookId: 'another-book' }),
      (list: Json) => JSON.stringify({ ...list, gallery: 'all' }),
      (list: Json) => JSON.stringify({ ...list, assets: [] }),
    ]
    for (const list of broken) {
      const book = await open(await library({ list }))
      expect(book.gallery).toEqual([ROSE, BENCH])
      expect(pagesOf(book)).toEqual(pagesOf(whole))
      expect(listLostOnLoad(book)).toBe(true)
    }
  })

  it('drops only a bad row of the list', async () => {
    const book = await open(
      await library({
        list: (list) => {
          const assets = list.assets as Record<string, Json>
          assets[HERON] = { ...assets[HERON], byteSize: -1 }
          list.gallery = [
            ...(list.gallery as string[]),
            7,
            '',
            '__proto__',
            POND,
            'asset-without-record.jpg',
          ]
          return JSON.stringify(list)
        },
      }),
    )
    expect(book.gallery).toEqual([POND, ROSE, GATE, BENCH])
    expect(book.assets).not.toHaveProperty(HERON)
  })

  it('joins a list older than book.json: its new photos last, removed ones out unless used', async () => {
    const book = await open(
      await library({
        book: (raw) => {
          const assets = raw.assets as Json
          assets['asset-6-duck.jpg'] = {
            sourceRootId: 'root-pond',
            relativePath: 'duck.jpg',
            byteSize: 300,
          }
          raw.gallery = [ROSE, BENCH, 'asset-6-duck.jpg']
          raw.removedPhotos = [
            { sourceRootId: 'root-pond', relativePath: 'gate.jpg' },
            // A file put back on the page later: the book has it, it stays.
            { sourceRootId: 'root-pond', relativePath: 'rose.jpg' },
            // Same name, other file (size): not the one removed.
            {
              sourceRootId: 'root-pond',
              relativePath: 'birds/heron.jpg',
              byteSize: 1,
            },
          ]
        },
      }),
    )
    expect(book.gallery).toEqual([POND, ROSE, BENCH, HERON, 'asset-6-duck.jpg'])
    expect(book.assets).not.toHaveProperty(GATE)
  })

  it('fails the open when reading the list fails, and writes nothing', async () => {
    const root = await library()
    const storage = storageOf(failingOn(root, PHOTOS_JSON))
    await expect(storage.loadBook(ID)).rejects.toMatchObject({
      name: 'NotReadableError',
    })
    expect(await readMemoryFileText(root, [...BOOK_PATH])).toBe(
      readFileSync(join(FIXTURE, ...BOOK_PATH), 'utf8'),
    )
  })

  it('ignores photos.json beside a book.json without the field', async () => {
    const root = await library({
      book: (raw) => {
        delete raw.photoList
      },
    })
    const book = await open(root)
    expect(book.gallery).toEqual([ROSE, BENCH])
    expect(await open(failingOn(root, PHOTOS_JSON))).toEqual(book)
  })

  it('the worker answers photo-list-unread only for a book that needs its list', () => {
    const text = JSON.stringify(fixtureJson(BOOK_JSON))
    expect(
      processBookLoadRequest({ id: 'r1', text, photoList: { kind: 'unread' } }),
    ).toEqual({ ok: false, id: 'r1', code: 'photo-list-unread' })
    const whole = fixtureJson(BOOK_JSON)
    delete whole.photoList
    const loaded = processBookLoadRequest({
      id: 'r2',
      text: JSON.stringify(whole),
      photoList: { kind: 'unread' },
    })
    expect(loaded.ok && loaded.book.gallery).toEqual([ROSE, BENCH])
    // A book without the field has no list to lose.
    expect(loaded.ok && listLostOnLoad(loaded.book)).toBe(false)
    expect('listLost' in loaded).toBe(false)
    expect(
      processBookLoadRequest({ id: 'r4', text, photoList: { kind: 'gone' } }),
    ).toMatchObject({ ok: true, listLost: true })
    // A bad book.json stays corrupted whatever the list says.
    expect(
      processBookLoadRequest({
        id: 'r3',
        text: '{"photoList":{"count":1}}',
        photoList: { kind: 'unread' },
      }),
    ).toEqual({ ok: false, id: 'r3', code: 'corrupted' })
  })

  it('marks: the field is an object, the text check is a cheap superset', () => {
    expect(hasPhotoList({ photoList: { count: 5 } })).toBe(true)
    expect(hasPhotoList({ photoList: 5 })).toBe(false)
    expect(hasPhotoList({ photoList: [] })).toBe(false)
    expect(hasPhotoList({ photoList: null })).toBe(false)
    expect(hasPhotoList(null)).toBe(false)
    expect(hasPhotoList({})).toBe(false)
    expect(mayHavePhotoList('{"photoList":{"count":5}}')).toBe(true)
    expect(mayHavePhotoList('{"photoListed":1}')).toBe(false)
    expect(mayHavePhotoList('{"gallery":[]}')).toBe(false)
  })
})

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

function parsed(input: unknown): Book {
  const result = parseBook(input)
  if (!result.ok) throw new Error(result.code)
  return result.book
}

function loadedBook(response: BookLoadResponse): Book {
  if (!response.ok) throw new Error(response.code)
  return response.book
}

const OLD_BOOKS = readdirSync(OLD).flatMap((libraryName) =>
  readdirSync(join(OLD, libraryName, BOOKS_DIR)).map((bookId) => ({
    libraryName,
    bookId,
  })),
)

describe('the four old libraries split and join back equal', () => {
  it('has the four of them', () => {
    expect(OLD_BOOKS).toHaveLength(4)
  })

  for (const { libraryName, bookId } of OLD_BOOKS) {
    it(`${libraryName}/${bookId}`, () => {
      const text = readFileSync(
        join(OLD, libraryName, BOOKS_DIR, bookId, BOOK_JSON),
        'utf8',
      )
      // Each fixture holds one photo it neither uses nor keeps: not written.
      const whole = parsed(serializeBook(parsed(JSON.parse(text))))
      const { bookJson, photosJson } = splitPhotoList(whole)
      expect(bookJson.photoList).toEqual({ count: whole.gallery.length })
      expect(photosJson.gallery).toEqual(whole.gallery)

      // An older app opens the small file: pages kept, the field dropped.
      const older = parsed(structuredClone(bookJson))
      expect(older.spreads).toEqual(whole.spreads)
      expect(older.cover).toEqual(whole.cover)
      expect(older).not.toHaveProperty('photoList')
      expect(serializeBook(older)).not.toHaveProperty('photoList')

      const joined = loadedBook(
        processBookLoadRequest({
          id: bookId,
          text: JSON.stringify(bookJson),
          photoList: { kind: 'read', text: JSON.stringify(photosJson) },
        }),
      )
      for (const key of Object.keys(whole) as (keyof Book)[]) {
        expect(joined[key], key).toEqual(whole[key])
      }
      expect(serializeBook(joined)).toEqual(serializeBook(whole))
    })
  }

  it('the check keeps rows in order, the join keeps a whole book whole', () => {
    expect(checkPhotoList('{}', ID)).toBeUndefined()
    const rows = checkPhotoList(
      JSON.stringify({
        version: 1,
        bookId: ID,
        gallery: ['b', 'a', 'b'],
        assets: { a: { byteSize: 1, extra: true }, b: {} },
      }),
      ID,
    )
    expect(rows).toEqual([
      { id: 'b', asset: {} },
      { id: 'a', asset: { byteSize: 1 } },
    ])
    // Each guard on its own: ids that are not a usable key, though a record exists.
    expect(
      checkPhotoList(
        JSON.stringify({
          version: 1,
          bookId: ID,
          gallery: [7, '', '__proto__', 'bad', 'good'],
          assets: JSON.parse(
            '{"7":{},"":{},"__proto__":{},"bad":{"widthPx":0},"good":{}}',
          ) as unknown,
        }),
        ID,
      ),
    ).toEqual([{ id: 'good', asset: {} }])
    const small = parsed(fixtureJson(BOOK_JSON))
    const empty = joinPhotoList(small, [])
    expect(empty.gallery).toEqual([ROSE, BENCH])
    expect(empty.assets).toEqual(small.assets)
  })

  it('splits the fixture book back into its two files', async () => {
    const { bookJson, photosJson } = splitPhotoList(await open(await library()))
    expect(bookJson.gallery).toEqual([ROSE, BENCH])
    expect(Object.keys(bookJson.assets as Json)).toEqual([ROSE, BENCH])
    expect(photosJson.gallery).toEqual(FULL_TRAY)
    expect(Object.keys(photosJson.assets).sort()).toEqual([...FULL_TRAY].sort())
  })

  it('keeps the count of photos the parse emptied on the joined book', () => {
    const raw = fixtureJson(BOOK_JSON)
    raw.assets = { [BENCH]: (raw.assets as Json)[BENCH] }
    raw.gallery = [BENCH]
    const loaded = loadedBook(
      processBookLoadRequest({
        id: 'dead',
        text: JSON.stringify(raw),
        photoList: {
          kind: 'read',
          text: JSON.stringify(fixtureJson(PHOTOS_JSON)),
        },
      }),
    )
    expect(loaded.gallery).toEqual([POND, ROSE, GATE, BENCH, HERON])
    expect(emptiedOnLoad(loaded)).toBe(1)
  })
})

describe('reading photos.json', () => {
  it('gives its text, gone for a missing file or book, and creates nothing', async () => {
    const root = await library()
    expect(await readPhotoListText(root, ID)).toEqual({
      kind: 'read',
      text: readFileSync(join(FIXTURE, ...LIST_PATH), 'utf8'),
    })
    expect(await readPhotoListText(root, 'no-such-book')).toEqual({
      kind: 'gone',
    })
    expect(await bookDirectoryExists(root, 'no-such-book')).toBe(false)
    const failed = await readPhotoListText(failingOn(root, PHOTOS_JSON), ID)
    expect(failed).toMatchObject({
      kind: 'unread',
      error: { name: 'NotReadableError' },
    })
  })

  it('hands the loader a failed read without its error, only for a book that names a list', async () => {
    const seen: unknown[] = []
    const root = failingOn(await library(), PHOTOS_JSON)
    const storage = createFsaLibraryStorage({
      root,
      loadBookText: (text, photoList) => {
        seen.push(photoList)
        return loadBookTextSync(text, photoList)
      },
    })
    await expect(storage.loadBook(ID)).rejects.toMatchObject({
      name: 'NotReadableError',
    })
    expect(seen).toEqual([{ kind: 'unread' }])
  })
})

describe('sameRecord: a list row holds its photo only with the same record', () => {
  const a = {
    relativePath: 'a.jpg',
    meta: { keywords: ['x', 'y'], gps: { lat: 1, lon: 2 } },
  }

  it.each([
    [
      'the same fields in another order',
      { meta: a.meta, relativePath: 'a.jpg' },
    ],
    ['a deep copy', structuredClone(a)],
  ])('equal: %s', (_, b) => {
    expect(sameRecord(a, b)).toBe(true)
  })

  it.each([
    ['another value', { ...a, relativePath: 'b.jpg' }],
    ['one field more', { ...a, mtimeMs: 1 }],
    ['one field less', { relativePath: 'a.jpg' }],
    ['the same count, another field', { relativePath: 'a.jpg', mime: 'x' }],
    [
      'another nested value',
      { ...a, meta: { ...a.meta, gps: { lat: 1, lon: 3 } } },
    ],
    ['a shorter array', { ...a, meta: { ...a.meta, keywords: ['x'] } }],
    ['another array item', { ...a, meta: { ...a.meta, keywords: ['x', 'z'] } }],
    ['an array for an object', { ...a, meta: [] }],
    ['null', null],
    ['undefined', undefined],
  ])('not equal: %s', (_, b) => {
    expect(sameRecord(a, b)).toBe(false)
    expect(sameRecord(b, a)).toBe(false)
  })

  it('a field undefined on one side is not a field the other lacks', () => {
    const x = { mime: undefined, byteSize: 1 }
    const y = { byteSize: 1, mtimeMs: undefined }
    expect(sameRecord(x, y)).toBe(false)
    expect(sameRecord(y, x)).toBe(false)
  })

  it('arrays of equal items are equal', () => {
    expect(sameRecord(['x', { y: 1 }], ['x', { y: 1 }])).toBe(true)
  })
})
