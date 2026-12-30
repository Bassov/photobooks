import { serializeBook, type Book } from '../../core'
import {
  parseLibrary,
  serializeLibrary,
  type LibraryParseResult,
} from '../libraryDocument'
import { serializePublished, type PublishedRevision } from '../publish'
import { photoListFile, smallBookJson } from '../photoList'
import type { LibraryMeta } from '../types'
import type { LibraryDirectoryHandle } from './handles'

export const LIBRARY_JSON = 'library.json'
export const BOOKS_DIR = 'books'
export const BOOK_JSON = 'book.json'
export const PUBLISHED_JSON = 'published.json'
/** A book's full tray when `book.json` has `photoList` (`src/project/photoList.ts`). */
export const PHOTOS_JSON = 'photos.json'

export async function readLibraryMeta(
  root: LibraryDirectoryHandle,
): Promise<LibraryParseResult> {
  try {
    const file = await root.getFile(LIBRARY_JSON)
    const text = await file.getText()
    if (text.trim() === '') {
      return parseLibrary(undefined)
    }
    return parseLibrary(JSON.parse(text))
  } catch (error) {
    if (isNotFoundError(error)) {
      return parseLibrary(undefined)
    }
    throw error
  }
}

export async function writeLibraryMeta(
  root: LibraryDirectoryHandle,
  meta: LibraryMeta,
): Promise<void> {
  const file = await root.getFile(LIBRARY_JSON, { create: true })
  await file.writeText(JSON.stringify(serializeLibrary(meta)))
}

export async function listBookIds(
  root: LibraryDirectoryHandle,
): Promise<string[]> {
  let books: LibraryDirectoryHandle
  try {
    books = await root.getDirectory(BOOKS_DIR)
  } catch (error) {
    if (isNotFoundError(error)) {
      return []
    }
    throw error
  }

  const entries = await books.list()
  return entries
    .filter((entry) => entry.kind === 'directory')
    .map((entry) => entry.name)
}

export async function bookDirectoryExists(
  root: LibraryDirectoryHandle,
  bookId: string,
): Promise<boolean> {
  try {
    const books = await root.getDirectory(BOOKS_DIR)
    await books.getDirectory(bookId)
    return true
  } catch (error) {
    if (isNotFoundError(error)) {
      return false
    }
    throw error
  }
}

export async function readBookJsonText(
  root: LibraryDirectoryHandle,
  bookId: string,
): Promise<string | undefined> {
  const listed = await readBookJsonListing(root, bookId)
  return listed?.text
}

/** book.json text + last-modified ms when the file exists. */
export async function readBookJsonListing(
  root: LibraryDirectoryHandle,
  bookId: string,
): Promise<{ text: string; editedAtMs: number } | undefined> {
  try {
    const bookDir = await getBookDirectory(root, bookId, false)
    const file = await bookDir.getFile(BOOK_JSON)
    const text = await file.getText()
    const editedAtMs = await file.getLastModifiedMs()
    return { text, editedAtMs }
  } catch (error) {
    if (isNotFoundError(error)) {
      return undefined
    }
    throw error
  }
}

export async function writeBookJson(
  root: LibraryDirectoryHandle,
  book: Book,
): Promise<void> {
  const bookDir = await getBookDirectory(root, book.id, true)
  const payload = JSON.stringify(serializeBook(book))
  const file = await bookDir.getFile(BOOK_JSON, { create: true })
  await file.writeText(payload)
}

/**
 * The book as two files: `photos.json` (the whole tray) when `withList`, then
 * the small `book.json` (`src/project/photoList.ts`). Both are serialised
 * before a writable opens; a failed list write throws before `book.json` is
 * opened, so it stays as it was.
 */
export async function writeSplitBook(
  root: LibraryDirectoryHandle,
  book: Book,
  withList: boolean,
  /** Without the list: the tray ids it does not hold, kept in `book.json`. */
  unlisted: ReadonlySet<string> = new Set(),
  /** Called with the `book.json` text once both files are serialised, before either opens. */
  beforeWrite?: (bookText: string) => Promise<void> | undefined,
): Promise<string> {
  const bookText = JSON.stringify(
    smallBookJson(book, withList ? undefined : unlisted),
  )
  const listText = withList ? JSON.stringify(photoListFile(book)) : undefined
  await beforeWrite?.(bookText)
  const bookDir = await getBookDirectory(root, book.id, true)
  if (listText !== undefined) {
    const list = await bookDir.getFile(PHOTOS_JSON, { create: true })
    await list.writeText(listText)
  }
  const file = await bookDir.getFile(BOOK_JSON, { create: true })
  await file.writeText(bookText)
  return bookText
}

export async function writeRawBookJson(
  root: LibraryDirectoryHandle,
  bookId: string,
  raw: unknown,
): Promise<void> {
  const bookDir = await getBookDirectory(root, bookId, true)
  const file = await bookDir.getFile(BOOK_JSON, { create: true })
  await file.writeText(JSON.stringify(raw))
}

/**
 * A file beside the book: its bytes, or why not (rd-cover-1 4.9.5). The same
 * shape as core's `BookFileRead` (`pdfFonts.ts`; core may not import this).
 */
export type BookFileRead =
  { kind: 'read'; bytes: Uint8Array } | { kind: 'gone' } | { kind: 'unread' }

/** Writes `file` (a bare name, e.g. a person's font) into the book's folder. */
export async function writeBookFile(
  root: LibraryDirectoryHandle,
  bookId: string,
  file: string,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<void> {
  const bookDir = await getBookDirectory(root, bookId, true)
  const handle = await bookDir.getFile(file, { create: true })
  await handle.writeBytes(bytes)
}

/** `file`'s bytes from the book's folder: `gone` when it is not there, `unread` when the read fails. */
export async function readBookFile(
  root: LibraryDirectoryHandle,
  bookId: string,
  file: string,
): Promise<BookFileRead> {
  try {
    const bookDir = await getBookDirectory(root, bookId, false)
    const handle = await bookDir.getFile(file)
    return { kind: 'read', bytes: await handle.getBytes() }
  } catch (error) {
    return { kind: isNotFoundError(error) ? 'gone' : 'unread' }
  }
}

/** `photos.json` as read; `unread` keeps the error so the open can fail with it. */
export type PhotoListRead =
  | { kind: 'read'; text: string }
  | { kind: 'gone' }
  | { kind: 'unread'; error: unknown }

/** The book's photo list (`photos.json`, `src/project/photoList.ts`): its text, not there, or why the read failed. */
export async function readPhotoListText(
  root: LibraryDirectoryHandle,
  bookId: string,
): Promise<PhotoListRead> {
  try {
    const bookDir = await getBookDirectory(root, bookId, false)
    const file = await bookDir.getFile(PHOTOS_JSON)
    return { kind: 'read', text: await file.getText() }
  } catch (error) {
    return isNotFoundError(error) ? { kind: 'gone' } : { kind: 'unread', error }
  }
}

/** `published.json` text, if the book has one. */
export async function readPublishedText(
  root: LibraryDirectoryHandle,
  bookId: string,
): Promise<string | undefined> {
  try {
    const bookDir = await getBookDirectory(root, bookId, false)
    const file = await bookDir.getFile(PUBLISHED_JSON)
    return await file.getText()
  } catch (error) {
    if (isNotFoundError(error)) {
      return undefined
    }
    throw error
  }
}

export async function writePublishedJson(
  root: LibraryDirectoryHandle,
  revision: PublishedRevision,
): Promise<void> {
  const bookDir = await getBookDirectory(root, revision.bookId, false)
  const file = await bookDir.getFile(PUBLISHED_JSON, { create: true })
  await file.writeText(JSON.stringify(serializePublished(revision)))
}

export async function removeBookDirectory(
  root: LibraryDirectoryHandle,
  bookId: string,
): Promise<boolean> {
  try {
    const books = await root.getDirectory(BOOKS_DIR)
    await books.removeEntry(bookId, { recursive: true })
    return true
  } catch (error) {
    if (isNotFoundError(error)) {
      return false
    }
    throw error
  }
}

async function getBookDirectory(
  root: LibraryDirectoryHandle,
  bookId: string,
  create: boolean,
): Promise<LibraryDirectoryHandle> {
  const books = await root.getDirectory(BOOKS_DIR, { create })
  return books.getDirectory(bookId, { create })
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotFoundError'
}
