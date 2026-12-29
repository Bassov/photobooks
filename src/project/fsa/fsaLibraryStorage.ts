import type { Book } from '../../core'
import { bookSummaryFromBook } from '../bookSummary'
import { mayHavePhotoList, type PhotoListText } from '../photoList'
import type { LibraryParseResult } from '../libraryDocument'
import { parsePublished, type PublishedRevision } from '../publish'
import type {
  BookSummary,
  LibraryChange,
  LibraryMeta,
  LibraryStorage,
  StorageFailure,
  StorageResult,
} from '../types'
import type { BookLoadResponse } from './bookLoad'
import { loadBookTextViaWorker } from './bookLoadWorkerClient'
import type { LibraryDirectoryHandle } from './handles'
import { fromFileSystemDirectoryHandle } from './handles'
import {
  bookDirectoryExists,
  listBookIds,
  readBookJsonListing,
  readBookJsonText,
  readLibraryMeta,
  readPhotoListText,
  readPublishedText,
  removeBookDirectory,
  writeBookJson,
  writeLibraryMeta,
  writePublishedJson,
  writeRawBookJson,
} from './layout'
import {
  createLibraryChangeChannel,
  libraryLockName,
  withLibraryLock,
} from './libraryWriteLock'

export type FsaLibraryStorage = LibraryStorage & {
  setPermissionRequired: (required: boolean) => void
  setLockedElsewhere: (locked: boolean) => void
  /** Adapter-local seam for contract suite corrupt / newer-schema seeds. */
  seedRawBook: (id: string, raw: unknown) => Promise<void>
}

export interface CreateFsaLibraryStorageOptions {
  root: LibraryDirectoryHandle | FileSystemDirectoryHandle
  /**
   * Injected load path (defaults to Web Worker). Tests may pass a sync
   * `processBookLoadRequest` wrapper so Vitest need not spawn workers.
   */
  loadBookText?: (
    text: string,
    photoList?: PhotoListText,
  ) => Promise<BookLoadResponse>
  /** Used when `loadBookText` is omitted; defaults to the Vite worker URL. */
  workerFactory?: () => Worker
  /**
   * Cross-tab lock / change channel of `library.json` (`libraryLockName`);
   * defaults from a browser handle's folder name, none for a bare protocol
   * root.
   */
  lockName?: string
}

function failure(code: StorageFailure['code']): StorageFailure {
  return { ok: false, code }
}

function success<T>(value: T): StorageResult<T> {
  return { ok: true, value }
}

function libraryResult(parsed: LibraryParseResult): StorageResult<LibraryMeta> {
  return parsed.ok ? success(parsed.meta) : failure(parsed.code)
}

function isLibraryDirectoryHandle(
  root: LibraryDirectoryHandle | FileSystemDirectoryHandle,
): root is LibraryDirectoryHandle {
  return (
    typeof (root as LibraryDirectoryHandle).list === 'function' &&
    typeof (root as LibraryDirectoryHandle).getFile === 'function'
  )
}

export function createFsaLibraryStorage(
  options: CreateFsaLibraryStorageOptions,
): FsaLibraryStorage {
  const root = isLibraryDirectoryHandle(options.root)
    ? options.root
    : fromFileSystemDirectoryHandle(options.root)
  const workerFactory = options.workerFactory
  const loadBookText =
    options.loadBookText ??
    ((text: string, photoList?: PhotoListText) =>
      workerFactory === undefined
        ? loadBookTextViaWorker(text, undefined, photoList)
        : loadBookTextViaWorker(text, workerFactory, photoList))
  let permissionRequired = false
  let lockedElsewhere = false
  const lockName =
    options.lockName ??
    (isLibraryDirectoryHandle(options.root)
      ? undefined
      : libraryLockName(options.root.name))
  const changes = createLibraryChangeChannel(lockName)

  const gateRead = async <T>(
    run: () => Promise<StorageResult<T>>,
  ): Promise<StorageResult<T>> => {
    if (permissionRequired) {
      return failure('permission-required')
    }
    return run()
  }

  const gateWrite = async <T>(
    run: () => Promise<StorageResult<T>>,
  ): Promise<StorageResult<T>> => {
    if (permissionRequired) {
      return failure('permission-required')
    }
    if (lockedElsewhere) {
      return failure('locked-elsewhere')
    }
    return run()
  }

  return {
    setPermissionRequired(required: boolean) {
      permissionRequired = required
    },
    setLockedElsewhere(locked: boolean) {
      lockedElsewhere = locked
    },
    async seedRawBook(id: string, raw: unknown) {
      await writeRawBookJson(root, id, raw)
    },
    getLibrary() {
      return gateRead(async () => libraryResult(await readLibraryMeta(root)))
    },
    updateLibrary(change: LibraryChange | LibraryMeta) {
      return gateWrite(() =>
        withLibraryLock(lockName, async () => {
          const existing = await readLibraryMeta(root)
          if (!existing.ok) {
            return libraryResult(existing)
          }
          const next =
            typeof change === 'function' ? change(existing.meta) : change
          await writeLibraryMeta(root, next)
          changes?.post()
          return libraryResult(await readLibraryMeta(root))
        }),
      )
    },
    ...(changes === null ? {} : { subscribeLibraryChanges: changes.subscribe }),
    listBooks() {
      return gateRead(async () => {
        const ids = await listBookIds(root)
        const summaries: BookSummary[] = []
        for (const id of ids) {
          const listed = await readBookJsonListing(root, id)
          if (listed === undefined) {
            summaries.push({ id, title: '' })
            continue
          }
          const loaded = await loadBookText(listed.text)
          if (loaded.ok) {
            summaries.push(
              bookSummaryFromBook(loaded.book, {
                editedAtMs: listed.editedAtMs,
              }),
            )
          } else {
            summaries.push({ id, title: '', editedAtMs: listed.editedAtMs })
          }
        }
        return success(summaries)
      })
    },
    createBook(book: Book) {
      return gateWrite(async () => {
        if (await bookDirectoryExists(root, book.id)) {
          return failure('already-exists')
        }
        await writeBookJson(root, book)
        return success(structuredClone(book))
      })
    },
    loadBook(id: string) {
      return gateRead(async () => {
        const text = await readBookJsonText(root, id)
        if (text === undefined) {
          return failure('not-found')
        }
        const list = mayHavePhotoList(text)
          ? await readPhotoListText(root, id)
          : undefined
        const loaded = await loadBookText(
          text,
          list?.kind === 'unread' ? { kind: 'unread' } : list,
        )
        if (!loaded.ok) {
          if (loaded.code === 'photo-list-unread') {
            // As a failed book.json read: no short tray to save over the list.
            // Stryker disable next-line ConditionalExpression,OptionalChaining: the worker answers so only to an unread list
            throw list?.kind === 'unread'
              ? list.error
              : new Error('Photo list read failed')
          }
          return failure(loaded.code)
        }
        return success(loaded.book)
      })
    },
    saveBook(book: Book) {
      return gateWrite(async () => {
        if (!(await bookDirectoryExists(root, book.id))) {
          return failure('not-found')
        }
        await writeBookJson(root, book)
        return success(structuredClone(book))
      })
    },
    deleteBook(id: string) {
      return gateWrite(async () => {
        const removed = await removeBookDirectory(root, id)
        if (!removed) {
          return failure('not-found')
        }
        return success(undefined)
      })
    },
    loadPublished(bookId: string) {
      return gateRead(async () => {
        const text = await readPublishedText(root, bookId)
        if (text === undefined) {
          return failure('not-found')
        }
        let raw: unknown
        try {
          raw = JSON.parse(text)
        } catch {
          return failure('corrupted')
        }
        const parsed = parsePublished(raw)
        return parsed.ok ? success(parsed.revision) : failure(parsed.code)
      })
    },
    savePublished(revision: PublishedRevision) {
      return gateWrite(async () => {
        if (!(await bookDirectoryExists(root, revision.bookId))) {
          return failure('not-found')
        }
        await writePublishedJson(root, revision)
        return success(structuredClone(revision))
      })
    },
  }
}
