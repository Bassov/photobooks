/**
 * Invariant support (FV2-8): a two-book library on each storage adapter and a
 * snapshot of everything one book owns, so a test can run an operation on
 * book A and assert book B is byte-identical afterwards.
 */
import { loadBookTextSync } from './fsa/bookLoadWorkerClient'
import { createFsaLibraryStorage } from './fsa/fsaLibraryStorage'
import type { LibraryDirectoryHandle } from './fsa/handles'
import { BOOKS_DIR, writeBookFile } from './fsa/layout'
import { createMemoryDirectory } from './fsa/memoryDirectory'
import { createMemoryLibraryStorage } from './memory'
import type { LibraryStorage } from './types'

/** Everything one book owns, keyed by file path or record name. */
type BookFiles = Record<string, string>

export interface InvariantLibrary {
  storage: LibraryStorage
  /** Every file / record of `bookId`, as comparable text. */
  snapshotBook: (bookId: string) => Promise<BookFiles>
  /** Adds a file beside the book (a person's font); no-op without folders. */
  writeBookFile: (
    bookId: string,
    file: string,
    bytes: Uint8Array,
  ) => Promise<void>
}

const strictUtf8 = new TextDecoder('utf-8', { fatal: true })

function fileText(bytes: Uint8Array): string {
  try {
    return strictUtf8.decode(bytes)
  } catch {
    return `base64:${Buffer.from(bytes).toString('base64')}`
  }
}

async function walkFiles(
  dir: LibraryDirectoryHandle,
  prefix: string,
  out: BookFiles,
): Promise<void> {
  for (const entry of await dir.list()) {
    const path = `${prefix}/${entry.name}`
    if (entry.kind === 'directory') {
      await walkFiles(await dir.getDirectory(entry.name), path, out)
      continue
    }
    const file = await dir.getFile(entry.name)
    out[path] = fileText(await file.getBytes())
    out[`${path}@mtime`] = String(await file.getLastModifiedMs())
  }
}

/** Every file under `books/<id>/` (bytes and mtime); `{}` when the folder is gone. */
async function bookFolderFiles(
  root: LibraryDirectoryHandle,
  bookId: string,
): Promise<BookFiles> {
  const out: BookFiles = {}
  let dir: LibraryDirectoryHandle
  try {
    dir = await (await root.getDirectory(BOOKS_DIR)).getDirectory(bookId)
  } catch {
    return out
  }
  await walkFiles(dir, `${BOOKS_DIR}/${bookId}`, out)
  return out
}

/** The book's records as the storage reads them back (any adapter). */
async function storageRecords(
  storage: LibraryStorage,
  bookId: string,
): Promise<BookFiles> {
  const [book, published, list, library] = await Promise.all([
    storage.loadBook(bookId),
    storage.loadPublished(bookId),
    storage.listBooks(),
    storage.getLibrary(),
  ])
  return {
    'record:book': JSON.stringify(book),
    'record:published': JSON.stringify(published),
    'record:summary': JSON.stringify(
      list.ok ? list.value.find((summary) => summary.id === bookId) : list,
    ),
    'record:library.json#books': JSON.stringify(
      library.ok ? (library.value.books?.[bookId] ?? null) : library,
    ),
  }
}

function memoryLibrary(): InvariantLibrary {
  const storage = createMemoryLibraryStorage()
  return {
    storage,
    snapshotBook: (bookId) => storageRecords(storage, bookId),
    writeBookFile: () => Promise.resolve(),
  }
}

function fsaLibrary(): InvariantLibrary {
  const root = createMemoryDirectory()
  const storage = createFsaLibraryStorage({
    root,
    loadBookText: loadBookTextSync,
  })
  return {
    storage,
    snapshotBook: async (bookId) => ({
      ...(await storageRecords(storage, bookId)),
      ...(await bookFolderFiles(root, bookId)),
    }),
    writeBookFile: (bookId, file, bytes) =>
      writeBookFile(root, bookId, file, Uint8Array.from(bytes)),
  }
}

/** `describe.each` rows: the in-memory adapter and FSA over a memory folder. */
export const invariantLibraries: [string, () => InvariantLibrary][] = [
  ['memory', memoryLibrary],
  ['fsa', fsaLibrary],
]
