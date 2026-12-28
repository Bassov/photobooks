import { createFsaAssetSource, type ScannedEntry } from '../../assets'
import type { Book } from '../../core'
import { getVisibleAssetIds, type ImportFileError } from '../../photo/assetPool'
import { directoryHandleFromFiles } from '../../photo/directoryHandleFromFiles'
import { isHeicByName } from '../../photo/heic'
import {
  isAcceptedPhotoPath,
  isClearFolderSkipPath,
  isHiddenPhotoPath,
} from '../../photo/pickPhotos'
import type { StorageFailureCode } from '../../project/types'
import { persistScannedEntryIndex } from '../../project/session/sourceRootEntryIndex'
import { registerAssetSource } from '../assetSourceRegistry'
import {
  getBookStoreSnapshot,
  getGalleryRelativePathIndex,
  setImportRunning,
} from '../bookStore'
import { applyChromeImportHint } from '../chromeImportHint'
import {
  PHOTO_FOLDER_NOT_REMEMBERED_STATUS,
  setEditorStatus,
} from '../editorStatus'
import { enqueueScannedGalleryList } from '../enqueueScannedGalleryList'
import { importErrorsStatusText } from '../importErrorsStatus'
import { setImportProgress } from '../importProgressStore'
import { appendImportErrors } from '../importErrorsStore'
import type { ImportPhotoResult, ImportProgress } from '../importPhotos'
import { orderScannedForVisibleFirst } from '../orderScannedForVisibleFirst'
import {
  bindPhotoFolder,
  cancelFolderRescan,
  clearBoundPhotoFolderForReplace,
  endUnfinishedRead,
  getPhotoRootSessionSnapshot,
  importFilesInBatches,
  importScannedEntriesInBatches,
  persistBoundPhotoFolder,
  photoFolderBookKey,
  regrantSamePhotoFolder,
  registerBoundPhotoFolderSource,
  rescanPhotoFolderNow,
  supersedeFolderReads,
} from '../photoRootSession'
import {
  createBookInLibrary,
  deleteBookInLibrary,
  isLibraryBacked,
  listLibraryBooks,
} from '../projectSession'
import { yieldForPaint } from '../relink/yieldForPaint'

/** Folder non-image skips → editor status line (never toast). */
export function folderSkippedStatusText(skipped: number): string {
  return skipped === 1
    ? '1 non-image file skipped'
    : `${String(skipped)} non-image files skipped`
}

/** What the caller's UI hears from an import (all optional; no React here). */
export interface FolderImportHooks {
  onImportProgress?: (progress: ImportProgress | null) => void
  onErrors?: (errors: readonly ImportFileError[]) => void
  /** The picker/import busy flag of the caller. */
  setBusy?: (busy: boolean) => void
  /** Paint the early "Importing" state now (the old hook passes `flushSync`). */
  flush?: (paint: () => void) => void
}

/** Quiet inline status only (filmstrip status opens the files panel). */
function reportImportErrors(next: readonly ImportFileError[]): void {
  if (next.length === 0) {
    return
  }
  const snapshot = [...next]
  appendImportErrors(snapshot)
  setEditorStatus(importErrorsStatusText(snapshot))
}

/**
 * Read the photos of `directory` (bound as `sourceRootId`) into the open book:
 * `knownFiles` when the caller has them, else the folder's walk (`scanned`
 * reuses one). `null`: the folder could not be read, or the book is no longer
 * open (`stillOpen`), so nothing more of the folder lands in the one open now.
 */
async function readFolderPhotos(
  directory: FileSystemDirectoryHandle,
  sourceRootId: string,
  read: {
    knownFiles: readonly File[] | null
    scanned: readonly ScannedEntry[] | null
    onImportProgress: (progress: ImportProgress | null) => void
    onErrors: (errors: readonly ImportFileError[]) => void
    stillOpen: () => boolean
  },
): Promise<ImportPhotoResult | null> {
  const { knownFiles, scanned, onImportProgress, onErrors, stillOpen } = read
  if (knownFiles !== null) {
    return importFilesInBatches(knownFiles, {
      sourceRootId,
      libraryBacked: isLibraryBacked(),
      onProgress: onImportProgress,
      onErrors,
    })
  }
  // A walk the caller made already counts the folder: a making began at that count, and a provisional 1 here
  // would cut it to one file (its show, and the tray's reading strip with it, would hold a single photo for the
  // whole read; polka-fling-during-import). Only a folder still to be walked starts at 1.
  onImportProgress({
    total: Math.max(scanned?.length ?? 1, 1),
    completed: 0,
    errors: [],
    running: true,
  })
  const source = createFsaAssetSource({
    rootId: sourceRootId,
    directory,
  })
  registerAssetSource(sourceRootId, source)
  const walked =
    scanned === null
      ? await source.scanRoot(sourceRootId)
      : { ok: true as const, value: [...scanned] }
  if (!stillOpen()) {
    return null
  }
  if (!walked.ok) {
    onImportProgress(null)
    setEditorStatus('Could not read photo folder')
    return null
  }
  // Always-walk result: persist entry index, then list-first placeholders.
  await persistScannedEntryIndex(sourceRootId, walked.value)
  if (!stillOpen()) {
    return null
  }
  enqueueScannedGalleryList(sourceRootId, walked.value)
  const folderSkipped = walked.value.filter((entry) =>
    isClearFolderSkipPath(entry.relativePath),
  ).length
  // Resolve image-like + extension-less (HEIC sniff); skip clear non-images.
  const forImport = walked.value.filter(
    (entry) => !isClearFolderSkipPath(entry.relativePath),
  )
  onImportProgress({
    total: Math.max(forImport.length, 1),
    completed: 0,
    errors: [],
    running: true,
  })
  // Let filmstrip mount so visible ids prefer first-window 320 decode.
  await yieldForPaint()
  await yieldForPaint()
  // the batches below note the book open when they start
  if (!stillOpen()) {
    return null
  }
  const visibleIds = new Set(getVisibleAssetIds())
  const visiblePaths = new Set<string>()
  for (const [path, id] of getGalleryRelativePathIndex()) {
    if (visibleIds.has(id)) {
      visiblePaths.add(path)
    }
  }
  const ordered = orderScannedForVisibleFirst(forImport, visiblePaths)
  const imported = await importScannedEntriesInBatches(directory, ordered, {
    sourceRootId,
    libraryBacked: isLibraryBacked(),
    listAlreadyEnqueued: true,
    onProgress: onImportProgress,
    onErrors,
  })
  return { ...imported, skipped: imported.skipped + folderSkipped }
}

/** A read that ended in its book: the skipped non-images, then the browser's import hint. */
function sayFolderRead(
  result: ImportPhotoResult,
  knownFiles: readonly File[] | null,
): void {
  if (result.skipped > 0 && result.errors.length === 0) {
    setEditorStatus(folderSkippedStatusText(result.skipped))
  }
  applyChromeImportHint(
    result.imported,
    knownFiles?.length ?? result.imported + result.skipped,
  )
}

/**
 * Bind `directory` as the open book's photo folder and import it: the old
 * editor's Choose / drop path. `replace` drops the prior folder's photos.
 * `scanned` reuses a walk the caller already made (the folder is read once).
 */
export async function importFolderIntoBook(
  directory: FileSystemDirectoryHandle,
  knownFiles: readonly File[] | null,
  replace: boolean,
  hooks: FolderImportHooks = {},
  scanned: readonly ScannedEntry[] | null = null,
): Promise<void> {
  const onImportProgress = hooks.onImportProgress ?? (() => undefined)
  const onErrors = hooks.onErrors ?? reportImportErrors
  const setBusy = hooks.setBusy ?? (() => undefined)
  const flush =
    hooks.flush ??
    ((paint: () => void) => {
      paint()
    })
  cancelFolderRescan()
  // This read takes the book's photos over: one begun before (Change photo
  // folder… picked again while it reads) stops and keeps nothing of its own.
  const superseded = supersedeFolderReads()
  const earlyProgress =
    replace && (knownFiles === null || knownFiles.length > 0)
  const priorRootCleared = replace
    ? clearBoundPhotoFolderForReplace()
    : Promise.resolve()
  if (earlyProgress) {
    flush(() => {
      setImportRunning(true, knownFiles?.length ?? 1)
      onImportProgress({
        total: knownFiles?.length ?? 1,
        completed: 0,
        errors: [],
        running: true,
      })
    })
  }
  setBusy(true)
  // The read belongs to the book open now: once another book opens, or a
  // newer folder read takes over, nothing more of it lands there (no
  // binding, list, photo, status or mark).
  const bookId = photoFolderBookKey()
  const stillOpen = (): boolean =>
    photoFolderBookKey() === bookId && !superseded()
  try {
    const { sourceRootId } = await bindPhotoFolder({
      directory,
      replace: false,
      persist: false,
      registerSource: false,
    })
    // Register FSA early so worker scanRoot / path resolve work during import.
    registerAssetSource(
      sourceRootId,
      createFsaAssetSource({ rootId: sourceRootId, directory }),
    )
    // The book's binding to the folder, marked as an unfinished read, before a
    // photo is read: no saved state points at photos without a folder, and a
    // reload in the read reads on.
    await priorRootCleared
    if (!stillOpen()) {
      return
    }
    const remembered = await persistBoundPhotoFolder(
      sourceRootId,
      directory,
      'folder',
    )
    registerBoundPhotoFolderSource(sourceRootId, directory)
    try {
      const result = await readFolderPhotos(directory, sourceRootId, {
        knownFiles,
        scanned,
        onImportProgress,
        onErrors,
        stillOpen,
      })
      // a book switched in the read stopped it short: its mark stays
      if (result === null || !stillOpen()) {
        return
      }
      sayFolderRead(result, knownFiles)
      await endUnfinishedRead(bookId, sourceRootId)
    } finally {
      if (!remembered) {
        setEditorStatus(PHOTO_FOLDER_NOT_REMEMBERED_STATUS)
      }
    }
  } catch (error) {
    // Any abort (not only replace) must not leave "Importing x / y" up.
    setImportRunning(false)
    onImportProgress(null)
    throw error
  } finally {
    setBusy(false)
  }
}

export type MakeBookResult =
  | { ok: true; book: Book }
  | {
      ok: false
      reason: 'no-photos'
      folder: string
      /** `null`: the folder holds no file at all. */
      files: { count: number; heic: number } | null
    }
  | { ok: false; code: StorageFailureCode }
  /** Another book opened while the folder was walked: nothing was made. */
  | { ok: false; reason: 'left' }

/** A5 portrait (148 × 210 mm), what the Create book dialog gives untouched. */
const DEFAULT_BOOK_TRIM = { widthMm: 148, heightMm: 210 } as const

/** `<name>`, then `<name> (2)`, `(3)`…: the first title no book has. */
function freeFolderTitle(name: string, taken: ReadonlySet<string>): string {
  let candidate = name
  for (let n = 2; taken.has(candidate); n += 1) {
    candidate = `${name} (${String(n)})`
  }
  return candidate
}

/**
 * The folder's listing → `no-photos` when nothing in it is a photo the
 * product imports (HEIC/HEIF only show "not supported"), else `null`.
 */
function noPhotosIn(
  folder: string,
  paths: readonly string[],
): MakeBookResult | null {
  const visible = paths.filter((path) => !isHiddenPhotoPath(path))
  const importable = visible.some(
    (path) => isAcceptedPhotoPath(path) && !isHeicByName(path),
  )
  if (importable) {
    return null
  }
  return {
    ok: false,
    reason: 'no-photos',
    folder,
    files:
      visible.length === 0
        ? null
        : {
            count: visible.length,
            heic: visible.filter((path) => isHeicByName(path)).length,
          },
  }
}

async function createAndImport(
  directory: FileSystemDirectoryHandle,
  knownFiles: readonly File[] | null,
  scanned: readonly ScannedEntry[] | null,
  hooks: FolderImportHooks,
  /** The book open when the book was asked for: another one opened since, nothing is made. */
  openedFrom: string = photoFolderBookKey(),
): Promise<MakeBookResult> {
  const listed = await listLibraryBooks()
  if (photoFolderBookKey() !== openedFrom) {
    return MAKING_LEFT
  }
  const title = freeFolderTitle(
    directory.name.trim(),
    new Set(listed.ok ? listed.value.map((book) => book.title.trim()) : []),
  )
  const created = await createBookInLibrary(title, { trim: DEFAULT_BOOK_TRIM })
  if (!created.ok) {
    return { ok: false, code: created.code }
  }
  // The book opens with its empty pages; the folder's photos land in the tray
  // as it is read, its reading line counting them (the tray's Change folder
  // reports the same way); a reload reads on. Nothing is placed: filling is
  // the person's (the tray's fill button).
  try {
    await importFolderIntoBook(
      directory,
      knownFiles,
      false,
      { onImportProgress: setImportProgress, ...hooks },
      scanned,
    )
  } catch (error) {
    await removeHalfMade(created.value.id)
    throw error
  }
  return { ok: true, book: created.value }
}

/** Another book opened while the book was asked for: nothing was made. */
const MAKING_LEFT = { ok: false, reason: 'left' } as const

/** A making that failed leaves nothing behind: its folder binding, then its book. */
async function removeHalfMade(bookId: string): Promise<void> {
  try {
    if (photoFolderBookKey() === bookId) {
      await clearBoundPhotoFolderForReplace()
    }
    await deleteBookInLibrary(bookId)
  } catch {
    // the making's own error is what the caller says
  }
}

/**
 * A new library book from a picked folder: read the folder first (nothing is
 * written when it has no photo), title it after the folder, open it in the
 * editor with its empty pages, bind the folder and import its photos into the
 * tray (none placed). Resolves after the import.
 */
export async function makeBookFromFolder(
  directory: FileSystemDirectoryHandle,
  hooks: FolderImportHooks = {},
): Promise<MakeBookResult> {
  const scanRootId = 'book-from-folder-scan'
  const openedFrom = photoFolderBookKey()
  const walked = await createFsaAssetSource({
    rootId: scanRootId,
    directory,
  }).scanRoot(scanRootId)
  if (!walked.ok) {
    return { ok: false, code: walked.code }
  }
  const noPhotos = noPhotosIn(
    directory.name,
    walked.value.map((entry) => entry.relativePath),
  )
  if (noPhotos !== null) {
    return noPhotos
  }
  return createAndImport(directory, null, walked.value, hooks, openedFrom)
}

/** Test seam: {@link makeBookFromFolder} over Files (Playwright input). */
export async function makeBookFromFiles(
  name: string,
  files: readonly File[],
): Promise<MakeBookResult> {
  const directory = directoryHandleFromFiles(files, name)
  const noPhotos = noPhotosIn(
    name,
    files.map((file) => file.name),
  )
  if (noPhotos !== null) {
    return noPhotos
  }
  return createAndImport(directory, files, null, {})
}

/**
 * Rescan the open book's photo folder now and import what is new; resolves
 * with the number of photos added to the book (0 with no readable folder).
 */
export async function checkForNewPhotos(): Promise<number> {
  const before = new Set(getBookStoreSnapshot().book.gallery)
  if (!(await rescanPhotoFolderNow())) {
    return 0
  }
  return getBookStoreSnapshot().book.gallery.filter((id) => !before.has(id))
    .length
}

/**
 * Today's Change photo folder. The book's own folder picked again reads again
 * under its root (access back, nothing else changes). Another folder: the
 * prior folder's unplaced photos leave the tray (placed ones stay) and
 * `directory` is imported. The question to the user is the caller's.
 */
export async function changePhotoFolder(
  directory: FileSystemDirectoryHandle,
  hooks: FolderImportHooks = {},
): Promise<void> {
  if (await regrantSamePhotoFolder(directory)) {
    return
  }
  return importFolderIntoBook(
    directory,
    null,
    getPhotoRootSessionSnapshot().hasPhotoFolder,
    hooks,
  )
}
