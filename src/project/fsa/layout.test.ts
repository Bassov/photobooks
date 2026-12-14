import { describe, expect, it } from 'vitest'

import { parseBook } from '../../core'
import { makeBook } from '../../core/testing/fixtures'
import type { LibraryDirectoryHandle, LibraryFileHandle } from './handles'
import {
  BOOK_JSON,
  BOOKS_DIR,
  LIBRARY_JSON,
  listBookIds,
  readBookFile,
  readBookJsonText,
  readLibraryMeta,
  writeBookFile,
  writeBookJson,
  writeLibraryMeta,
} from './layout'
import { createMemoryDirectory, readMemoryFileText } from './memoryDirectory'

const BOOK_JSON_BAK = 'book.json.bak'

const EMPTY_META = {
  books: {},
  templates: [],
  printProfiles: [],
  defaultPrintProfileId: 'generic',
}

describe('a file beside the book (P38b)', () => {
  const FONT = 'Lato-Regular.ttf'
  const bytes = new Uint8Array([0, 1, 0, 0, 0xc3, 0x28, 0xff])

  /** A book folder whose files exist but reject every bytes read with `error`. */
  function failingReads(error: Error): LibraryDirectoryHandle {
    const file: LibraryFileHandle = {
      getText: () => Promise.reject(error),
      writeText: () => Promise.resolve(),
      getBytes: () => Promise.reject(error),
      writeBytes: () => Promise.resolve(),
      getLastModifiedMs: () => Promise.resolve(0),
    }
    const dir: LibraryDirectoryHandle = {
      getDirectory: () => Promise.resolve(dir),
      getFile: () => Promise.resolve(file),
      removeEntry: () => Promise.resolve(),
      list: () => Promise.resolve([]),
    }
    return dir
  }

  it('writes the bytes into the book folder and reads them back', async () => {
    const root = createMemoryDirectory()
    await writeBookFile(root, 'b1', FONT, bytes)

    expect(await readBookFile(root, 'b1', FONT)).toEqual({
      kind: 'read',
      bytes,
    })
    const books = await root.getDirectory(BOOKS_DIR)
    const folder = await books.getDirectory('b1')
    expect(await folder.list()).toEqual([{ name: FONT, kind: 'file' }])
  })

  it('is gone when the book or the file is not there', async () => {
    const root = createMemoryDirectory()
    expect(await readBookFile(root, 'b1', FONT)).toEqual({ kind: 'gone' })
    await writeBookJson(root, makeBook({ id: 'b1' }))
    expect(await readBookFile(root, 'b1', FONT)).toEqual({ kind: 'gone' })
  })

  it.each([
    new DOMException('busy', 'NotReadableError'),
    new DOMException('no', 'NotAllowedError'),
    new Error('other'),
  ])('is unread when the read fails (%s)', async (error) => {
    expect(await readBookFile(failingReads(error), 'b1', FONT)).toEqual({
      kind: 'unread',
    })
  })

  it('keeps the title font and the added fonts through write → read (M4)', async () => {
    const root = createMemoryDirectory()
    const plain = makeBook({ id: 'b1' })
    const own = { name: 'Lato', file: FONT }
    const withFonts = makeBook({
      id: 'b2',
      cover: {
        ...plain.cover,
        style: { ...plain.cover.style, titleFontFile: own },
        fonts: [own, { name: 'Source Sans 3', file: 'SourceSans3.otf' }],
      },
    })
    await writeBookJson(root, plain)
    await writeBookJson(root, withFonts)

    /** Open the saved book and save it again: its text after. */
    const reopen = async (id: string) => {
      const parsed = parseBook(
        JSON.parse((await readBookJsonText(root, id)) ?? 'null'),
      )
      if (!parsed.ok) throw new Error('not parsed')
      await writeBookJson(root, parsed.book)
      return { book: parsed.book, text: await readBookJsonText(root, id) }
    }
    for (const book of [plain, withFonts]) {
      const first = await reopen(book.id)
      expect(first.book).toEqual(book)
      expect((await reopen(book.id)).text).toBe(first.text)
    }
    expect(await readBookJsonText(root, plain.id)).not.toMatch(
      /titleFontFile|"fonts"/,
    )
    expect(await readBookJsonText(root, withFonts.id)).toMatch(
      /"titleFontFile":\{"name":"Lato","file":"Lato-Regular.ttf"\}/,
    )
  })
})

describe('fsa layout helpers', () => {
  it('creates books/ on demand and overwrites book.json without a bak', async () => {
    const root = createMemoryDirectory()
    const book = makeBook({ id: 'layout-book' })

    await writeBookJson(root, book)
    expect(await listBookIds(root)).toEqual(['layout-book'])
    expect(
      await readMemoryFileText(root, [BOOKS_DIR, book.id, BOOK_JSON]),
    ).toContain(book.id)

    const updated = {
      ...book,
      settings: { ...book.settings, bleedMm: 9 },
    }
    await writeBookJson(root, updated)

    const bak = await readMemoryFileText(root, [
      BOOKS_DIR,
      book.id,
      BOOK_JSON_BAK,
    ])
    const current = await readMemoryFileText(root, [
      BOOKS_DIR,
      book.id,
      BOOK_JSON,
    ])
    expect(bak).toBeUndefined()
    expect(current).toContain('"bleedMm":9')
  })

  it('treats missing, empty, and non-object library.json as empty meta', async () => {
    const root = createMemoryDirectory()
    const empty_ = { ok: true, meta: EMPTY_META }
    expect(await readLibraryMeta(root)).toEqual(empty_)

    const empty = await root.getFile(LIBRARY_JSON, { create: true })
    await empty.writeText('   ')
    expect(await readLibraryMeta(root)).toEqual(empty_)

    await empty.writeText('null')
    expect(await readLibraryMeta(root)).toEqual(empty_)

    await empty.writeText('[]')
    expect(await readLibraryMeta(root)).toEqual(empty_)

    await empty.writeText('{}')
    expect(await readLibraryMeta(root)).toEqual(empty_)

    await writeLibraryMeta(root, {})
    expect(await readLibraryMeta(root)).toEqual(empty_)
    expect(await readMemoryFileText(root, [LIBRARY_JSON])).toBe(
      '{"schemaVersion":4,"books":{},"templates":[],"printProfiles":[],"defaultPrintProfileId":"generic"}',
    )
  })

  it('upgrades a v1 library.json to v4 on read', async () => {
    const root = createMemoryDirectory()
    const file = await root.getFile(LIBRARY_JSON, { create: true })
    await file.writeText('{"schemaVersion":1}')
    expect(await readLibraryMeta(root)).toEqual({
      ok: true,
      meta: EMPTY_META,
    })
  })

  it('reports a newer library.json instead of reading it', async () => {
    const root = createMemoryDirectory()
    const file = await root.getFile(LIBRARY_JSON, { create: true })
    await file.writeText('{"schemaVersion":99}')
    expect(await readLibraryMeta(root)).toMatchObject({
      ok: false,
      code: 'newer-schema',
      schemaVersion: 99,
    })
  })
})
