import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Book } from '../core'
import { CURRENT_SCHEMA_VERSION } from '../core/schema'
import { loadBookTextSync } from './fsa/bookLoadWorkerClient'
import { createFsaLibraryStorage } from './fsa/fsaLibraryStorage'
import { BOOK_JSON, BOOKS_DIR, LIBRARY_JSON } from './fsa/layout'
import {
  createMemoryDirectory,
  readMemoryFileText,
} from './fsa/memoryDirectory'
import type { LibraryDirectoryHandle } from './fsa/handles'

/*
 * Libraries written by older versions (e2e/fixtures/old-libraries, shapes
 * from the git history of src/core/schema.ts): the oldest book format still
 * read (v1) and the books of the last three changes of what a save writes
 * (#1193 master letters, #1499 dead photos, #1511 removed photos). Each
 * holds one `assets` entry the book neither uses nor keeps in its tray.
 */
const FIXTURES = join(process.cwd(), 'e2e/fixtures/old-libraries')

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

async function openFixture(name: string) {
  const root = createMemoryDirectory()
  await writeTree(root, join(FIXTURES, name))
  const storage = createFsaLibraryStorage({
    root,
    loadBookText: loadBookTextSync,
  })
  return { root, storage }
}

function need<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null) throw new Error(`no ${what}`)
  return value
}

async function load(
  storage: ReturnType<typeof createFsaLibraryStorage>,
  id: string,
): Promise<Book> {
  const loaded = await storage.loadBook(id)
  if (!loaded.ok) throw new Error(`book ${id} does not open: ${loaded.code}`)
  return loaded.value
}

/** What a person sees of a book: pages, photos, crops and texts, field by field. */
function seen(book: Book) {
  const own = (id: string | undefined) =>
    id === undefined ? undefined : need(book.assets[id], `asset ${id}`)
  return {
    title: book.title,
    trim: book.settings.trim,
    grid: book.layoutGrid,
    pages: book.spreads.map((spread) => ({
      id: spread.id,
      parentId: spread.parentId,
      frames: spread.frames.map((frame) => ({
        id: frame.id,
        kind: frame.kind,
        rect: frame.rect,
        rotationDeg: frame.rotationDeg,
        assetId: frame.assetId,
        photo: own(frame.assetId),
        crop: frame.crop,
        content: frame.content,
        caption: frame.caption,
      })),
    })),
    tray: book.gallery.map((id) => ({ id, photo: own(id) })),
    cover: {
      front: book.cover.front,
      spine: book.cover.spine,
      back: book.cover.back,
      photo: own(book.cover.front.assetId),
    },
    endpapers: {
      front: book.endpapers.front,
      back: book.endpapers.back,
      photo: own(book.endpapers.front.assetId),
    },
    masters: book.parents?.map(({ id, name, letter }) => ({
      id,
      name,
      letter,
    })),
    removedPhotos: book.removedPhotos,
  }
}

type Seen = ReturnType<typeof seen>

const frame = (
  f: Partial<Seen['pages'][number]['frames'][number]> & {
    id: string
    rect: Book['spreads'][number]['frames'][number]['rect']
  },
) => ({
  kind: undefined,
  rotationDeg: undefined,
  assetId: undefined,
  photo: undefined,
  crop: undefined,
  content: undefined,
  caption: undefined,
  ...f,
})

const grid = (margins: { inside: number; outside: number }) => ({
  columns: 2,
  rows: 2,
  columnGutterMm: 5,
  rowGutterMm: 5,
  margins: { top: 15, bottom: 15, ...margins },
})

interface Case {
  name: string
  bookId: string
  foreign: string
  expected: Seen
}

const sea = (path: string, byteSize: number, mtimeMs: number) => ({
  sourceRootId: 'root-sea',
  relativePath: path,
  byteSize,
  mtimeMs,
})

const beach = {
  ...sea('beach.jpg', 120400, 1780000000000),
  widthPx: 4000,
  heightPx: 3000,
  capturedAt: '2026-07-02T09:30:00.000Z',
  meta: { camera: 'Fujifilm X-T5' },
}
const boat = sea('boat.jpg', 98000, 1780000001000)
const gull = sea('gull.jpg', 77000, 1780000002000)
const sand = sea('sand.jpg', 51000, 1780000003000)
const peak = {
  sourceRootId: 'root-alps',
  relativePath: 'day1/peak.jpg',
  byteSize: 200100,
  mtimeMs: 1781000000000,
}
const hut = {
  sourceRootId: 'root-alps',
  relativePath: 'day2/hut.jpg',
  byteSize: 150200,
  mtimeMs: 1781000001000,
}
const rose = {
  sourceRootId: 'root-garden',
  relativePath: 'rose.jpg',
  byteSize: 833,
  mtimeMs: 1798387643482,
  capturedAt: '2026-05-12T04:35:00.000Z',
  meta: { title: 'The first rose', camera: 'Canon EOS R5' },
}
const bench = {
  sourceRootId: 'root-garden',
  relativePath: 'bench.jpg',
  byteSize: 88,
  mtimeMs: 1798387643479,
}
const masterA = [
  { id: 'parent-1', name: 'Master A', letter: undefined as string | undefined },
]

const CASES: readonly Case[] = [
  {
    name: 'v1',
    bookId: 'old-v1-book',
    foreign: 'photo-from-another-book',
    expected: {
      title: '',
      trim: { widthMm: 210, heightMm: 297 },
      grid: {
        columns: 3,
        rows: 2,
        columnGutterMm: 4,
        rowGutterMm: 6,
        margins: { top: 12, bottom: 12, outside: 18, inside: 14 },
      },
      pages: [
        {
          id: 'spread-1',
          parentId: undefined,
          frames: [
            frame({
              id: 'f-lake',
              kind: 'image',
              rect: { x: 18, y: 12, width: 178, height: 273 },
              rotationDeg: 0,
              assetId: 'photo-lake',
              photo: {},
              crop: { zoom: 1.25, center: { x: 0.3, y: 0.6 } },
            }),
            frame({
              id: 'f-hill',
              kind: 'image',
              rect: { x: 224, y: 12, width: 178, height: 273 },
              rotationDeg: 0,
              assetId: 'photo-hill',
              photo: {},
              crop: { zoom: 1, center: { x: 0.5, y: 0.5 } },
            }),
          ],
        },
        {
          id: 'spread-2',
          parentId: undefined,
          frames: [
            frame({
              id: 'f-empty',
              kind: 'image',
              rect: { x: 40, y: 40, width: 100, height: 80 },
              rotationDeg: 0,
            }),
          ],
        },
      ],
      tray: [
        { id: 'photo-lake', photo: {} },
        { id: 'photo-hill', photo: {} },
        { id: 'photo-tray', photo: {} },
      ],
      cover: {
        front: { text: '' },
        spine: { text: '' },
        back: { text: '' },
        photo: undefined,
      },
      endpapers: { front: {}, back: {}, photo: undefined },
      masters: undefined,
      removedPhotos: undefined,
    },
  },
  {
    name: 'v11-master-letters',
    bookId: 'old-letters-book',
    foreign: 'asset-9-anna-birthday.jpg',
    expected: {
      title: 'Summer by the sea',
      trim: { widthMm: 280, heightMm: 210 },
      grid: grid({ inside: 15, outside: 15 }),
      pages: [
        {
          id: 'spread-1',
          parentId: 'parent-2',
          frames: [
            frame({
              id: 'spread-1-f0',
              rect: { x: 15, y: 15, width: 250, height: 150 },
              assetId: 'asset-2-boat.jpg',
              photo: boat,
              crop: { zoom: 2, center: { x: 0.7, y: 0.4 } },
              caption: 'The boat at noon',
            }),
            frame({
              id: 'spread-1-t0',
              kind: 'text',
              rect: { x: 15, y: 170, width: 250, height: 20 },
              content: { type: 'static', text: 'Day one: the harbour' },
            }),
            frame({
              id: 'spread-1-f1',
              rect: { x: 295, y: 15, width: 250, height: 180 },
              rotationDeg: 3,
              assetId: 'asset-1-beach.jpg',
              photo: beach,
            }),
          ],
        },
        {
          id: 'spread-2',
          parentId: undefined,
          frames: [
            frame({
              id: 'spread-2-t0',
              kind: 'text',
              rect: { x: 40, y: 40, width: 200, height: 40 },
              content: { type: 'template', template: '{title} · {spread}' },
            }),
          ],
        },
      ],
      tray: [
        { id: 'asset-1-beach.jpg', photo: beach },
        { id: 'asset-2-boat.jpg', photo: boat },
        { id: 'asset-3-gull.jpg', photo: gull },
      ],
      cover: {
        front: {
          text: 'Summer by the sea',
          assetId: 'asset-1-beach.jpg',
          crop: { zoom: 1.4, center: { x: 0.45, y: 0.35 } },
        },
        spine: { text: 'Summer 2026' },
        back: { text: 'Printed at home' },
        photo: beach,
      },
      endpapers: {
        front: { assetId: 'asset-4-sand.jpg' },
        back: {},
        photo: sand,
      },
      masters: [
        { id: 'parent-1', name: 'Master A', letter: 'A' },
        { id: 'parent-2', name: 'Photo pages', letter: 'B' },
      ],
      removedPhotos: undefined,
    },
  },
  {
    name: 'v11-dead-refs',
    bookId: 'old-dead-refs-book',
    foreign: 'asset-7-office-party.jpg',
    expected: {
      title: 'Mountains',
      trim: { widthMm: 200, heightMm: 200 },
      grid: grid({ inside: 15, outside: 15 }),
      pages: [
        {
          id: 'spread-1',
          parentId: undefined,
          frames: [
            frame({
              id: 'spread-1-f0',
              rect: { x: 15, y: 15, width: 170, height: 170 },
              assetId: 'asset-1-peak.jpg',
              photo: peak,
              crop: { zoom: 1.1, center: { x: 0.5, y: 0.2 } },
            }),
            // its photo had left the book before the save (#1499): it opens empty
            frame({
              id: 'spread-1-f1',
              rect: { x: 215, y: 15, width: 170, height: 170 },
            }),
          ],
        },
        {
          id: 'spread-2',
          parentId: undefined,
          frames: [
            frame({
              id: 'spread-2-t0',
              kind: 'text',
              rect: { x: 20, y: 20, width: 160, height: 30 },
              content: { type: 'static', text: 'The hut on day two' },
            }),
          ],
        },
      ],
      tray: [
        { id: 'asset-1-peak.jpg', photo: peak },
        { id: 'asset-2-hut.jpg', photo: hut },
      ],
      cover: {
        front: { text: 'Mountains' },
        spine: { text: 'Mountains' },
        back: { text: '' },
        photo: undefined,
      },
      endpapers: { front: {}, back: {}, photo: undefined },
      masters: masterA,
      removedPhotos: undefined,
    },
  },
  {
    name: 'v11-removed-photos',
    bookId: 'old-removed-book',
    foreign: 'asset-3-shed.jpg',
    expected: {
      title: 'Garden',
      trim: { widthMm: 148, heightMm: 210 },
      grid: grid({ inside: 15, outside: 15 }),
      pages: [
        {
          id: 'spread-1',
          parentId: undefined,
          frames: [
            frame({
              id: 'spread-1-f0',
              rect: { x: 15, y: 15, width: 118, height: 180 },
              assetId: 'asset-1-rose.jpg',
              photo: rose,
              crop: { zoom: 1.6, center: { x: 0.4, y: 0.55 } },
            }),
            frame({
              id: 'spread-1-t0',
              kind: 'text',
              rect: { x: 163, y: 15, width: 118, height: 40 },
              content: { type: 'template', template: '{bookTitle}' },
            }),
          ],
        },
        {
          id: 'spread-2',
          parentId: undefined,
          frames: [
            frame({
              id: 'spread-2-f0',
              rect: { x: 15, y: 15, width: 118, height: 180 },
            }),
          ],
        },
      ],
      tray: [
        { id: 'asset-1-rose.jpg', photo: rose },
        { id: 'asset-2-bench.jpg', photo: bench },
      ],
      cover: {
        front: { text: 'Garden' },
        spine: { text: 'Garden' },
        back: { text: 'Garden' },
        photo: undefined,
      },
      endpapers: { front: {}, back: {}, photo: undefined },
      masters: [{ id: 'parent-1', name: 'Master A', letter: 'A' }],
      removedPhotos: [
        {
          sourceRootId: 'root-garden',
          relativePath: 'shed.jpg',
          byteSize: 640,
          mtimeMs: 1798387643470,
        },
      ],
    },
  },
]

describe('a library of an old version opens without loss', () => {
  describe.each(CASES)('$name', ({ name, bookId, foreign, expected }) => {
    it('lists and opens its book with the same pages, photos, crops and texts', async () => {
      const { storage } = await openFixture(name)
      const library = await storage.getLibrary()
      expect(library.ok).toBe(true)
      const listed = await storage.listBooks()
      expect(listed.ok && listed.value.map((b) => [b.id, b.title])).toEqual([
        [bookId, expected.title],
      ])
      const book = await load(storage, bookId)
      expect(seen(book)).toEqual(expected)
      // the file's foreign entry still opens: nothing asks to repair anything
      expect(book.assets[foreign]).toBeDefined()
    })

    it('saves only its own photos; the reopened book is the same, field by field', async () => {
      const { root, storage } = await openFixture(name)
      const opened = await load(storage, bookId)
      const saved = await storage.saveBook(opened)
      expect(saved.ok).toBe(true)

      const raw = JSON.parse(
        need(
          await readMemoryFileText(root, [BOOKS_DIR, bookId, BOOK_JSON]),
          'book.json',
        ),
      ) as Book
      expect(raw.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
      expect(Object.keys(raw.assets)).not.toContain(foreign)
      expect(JSON.stringify(raw)).not.toContain(foreign)

      const reopened = await load(storage, bookId)
      expect(seen(reopened)).toEqual(expected)
      const ownAssets = Object.fromEntries(
        Object.entries(opened.assets).filter(([id]) => id !== foreign),
      )
      expect(reopened).toEqual({ ...opened, assets: ownAssets })
      // a second save writes the same file
      await storage.saveBook(reopened)
      expect(
        await readMemoryFileText(root, [BOOKS_DIR, bookId, BOOK_JSON]),
      ).toBe(JSON.stringify(raw))
    })
  })

  it('an empty library opens with no books', async () => {
    const root = createMemoryDirectory()
    const file = await root.getFile(LIBRARY_JSON, { create: true })
    await file.writeText(
      readFileSync(join(FIXTURES, 'v1', LIBRARY_JSON), 'utf8'),
    )
    const storage = createFsaLibraryStorage({
      root,
      loadBookText: loadBookTextSync,
    })
    expect((await storage.getLibrary()).ok).toBe(true)
    const listed = await storage.listBooks()
    expect(listed.ok && listed.value).toEqual([])
  })

  it('a hundred old books each open the same and save only their own photos', async () => {
    const text = readFileSync(
      join(
        FIXTURES,
        'v11-master-letters',
        BOOKS_DIR,
        'old-letters-book',
        BOOK_JSON,
      ),
      'utf8',
    )
    const root = createMemoryDirectory()
    const books = await root.getDirectory(BOOKS_DIR, { create: true })
    const ids = Array.from(
      { length: 100 },
      (_, i) => `old-${String(i).padStart(3, '0')}`,
    )
    for (const id of ids) {
      const dir = await books.getDirectory(id, { create: true })
      const file = await dir.getFile(BOOK_JSON, { create: true })
      await file.writeText(
        text.replace('"old-letters-book"', JSON.stringify(id)),
      )
    }
    const storage = createFsaLibraryStorage({
      root,
      loadBookText: loadBookTextSync,
    })
    const listed = await storage.listBooks()
    expect(listed.ok && listed.value.map((b) => b.id).sort()).toEqual(ids)
    const expected = need(CASES[1], 'case').expected
    for (const id of ids) {
      const book = await load(storage, id)
      expect(seen(book)).toEqual(expected)
      await storage.saveBook(book)
      expect(Object.keys((await load(storage, id)).assets)).not.toContain(
        'asset-9-anna-birthday.jpg',
      )
    }
  })
})
