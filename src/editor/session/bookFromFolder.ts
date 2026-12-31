import {
  type AssetSourceResult,
  createFsaAssetSource,
  isImportablePhotoPath,
  type ScannedEntry,
} from '../../assets'
import type { Book } from '../../core'
import { getVisibleAssetIds, type ImportFileError } from '../../photo/assetPool'
import { directoryHandleFromFiles } from '../../photo/directoryHandleFromFiles'
import { isHeicByName } from '../../photo/heic'
import {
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
import { getImportProgress, setImportProgress } from '../importProgressStore'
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
import { withWalkedFiles } from '../importBodyReads'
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
  /** A making's book is made and open (its folder reads on behind it). */
  onBookOpened?: () => void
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
    scanned: FolderWalk | null
    onImportProgress: (progress: ImportProgress | null) => void
    onErrors: (errors: readonly ImportFileError[]) => void
    stillOpen: () => boolean
    /** A newer folder read took the book's photos (and the reading line) over. */
    superseded: () => boolean
  },
): Promise<ImportPhotoResult | null> {
  const { knownFiles, scanned, onImportProgress, onErrors, stillOpen } = read
  if (scanned !== null) {
    let said: ImportProgress | null = null
    const result = await readWalkInPortions(directory, sourceRootId, scanned, {
      onImportProgress: (progress) => {
        said = progress
        onImportProgress(progress)
      },
      onErrors,
      stillOpen,
    })
    // Stopped by another book's opening: the reading line it left up goes, as a batched read's does when it stops
    // short (the batches' end is not the portions' read's, so it is not passed on). A line put up since (the other
    // book's, a newer read's) stays.
    if (
      result === null &&
      !stillOpen() &&
      !read.superseded() &&
      getImportProgress() === said
    ) {
      onImportProgress(null)
    }
    return result
  }
  if (knownFiles !== null) {
    return importFilesInBatches(knownFiles, {
      sourceRootId,
      libraryBacked: isLibraryBacked(),
      onProgress: onImportProgress,
      onErrors,
    })
  }
  // the folder is still to be walked: its count starts at 1
  onImportProgress({
    total: 1,
    completed: 0,
    errors: [],
    running: true,
  })
  const source = createFsaAssetSource({
    rootId: sourceRootId,
    directory,
  })
  registerAssetSource(sourceRootId, source)
  const walked = await source.scanRoot(sourceRootId)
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

/** A walk of a folder going on behind the open book: its portions as they come, then its end. */
export interface FolderWalk {
  /**
   * Every portion of walked files handed over since the last call, in one list (its photos carry their `File`
   * where it could be looked up); `null` once the walk ended (`ended` says how).
   */
  next: () => Promise<readonly ScannedEntry[] | null>
  ended: Promise<AssetSourceResult<undefined>>
  /** Every file walked so far. */
  all: () => readonly ScannedEntry[]
  /** The walk, held at its first photo while the book is made, goes on. */
  resume: () => void
  /** Its book is no longer open: the portions still to come are handed over without their Files looked up. */
  leave: () => void
}

const SCAN_ROOT_ID = 'book-from-folder-scan'

/** Walked files listed in the gallery per task while a folder is read. */
const LIST_SLICE = 400

/**
 * Start the folder's walk in the scan worker: `first` is `true` once it meets
 * an importable photo (by name), `false` when it ended without one.
 */
function startFolderWalk(directory: FileSystemDirectoryHandle): {
  first: Promise<boolean>
  walk: FolderWalk
} {
  // portions whose photos' Files are looked up, in the walk's order
  const waiting: (readonly ScannedEntry[])[] = []
  const all: ScannedEntry[] = []
  let looking: Promise<void> = Promise.resolve()
  let left = false
  let done = false
  let wake: () => void = () => undefined
  let found: (met: boolean) => void = () => undefined
  const first = new Promise<boolean>((resolve) => {
    found = resolve
  })
  let resume: () => void = () => undefined
  const held = new Promise<void>((resolve) => {
    resume = resolve
  })
  const ended = createFsaAssetSource({ rootId: SCAN_ROOT_ID, directory })
    .scanRootInPortions(SCAN_ROOT_ID, {
      // the walk waits while the book is made (the library's writes and the walk's reads do not queue together)
      onFirst: () => {
        found(true)
        return held
      },
      onPortion: (entries) => {
        all.push(...entries)
        // The worker hands each photo's File over with its name, size and time; one it did not (a walk without
        // Files) is looked up here as its portion comes, so the read does not resolve its paths one by one.
        looking = looking
          .then(() =>
            withWalkedFiles(
              directory,
              entries,
              (entry) => !left && !isClearFolderSkipPath(entry.relativePath),
            ),
          )
          // a lookup that fails hands the portion over as walked: the read resolves its paths itself
          .catch(() => entries)
          .then((looked) => {
            waiting.push(looked)
            wake()
          })
      },
    })
    .then(async (result) => {
      // the walk is over once every portion it handed over is looked up
      await looking
      done = true
      found(false)
      wake()
      return result
    })
  const next = async (): Promise<readonly ScannedEntry[] | null> => {
    for (;;) {
      // every portion ready since the last call: the read takes them in one run, not one run each
      if (waiting.length > 0) {
        return waiting.splice(0).flat()
      }
      if (done) {
        return null
      }
      await new Promise<void>((resolve) => {
        wake = resolve
      })
    }
  }
  const leave = (): void => {
    left = true
  }
  return { first, walk: { next, ended, all: () => all, resume, leave } }
}

/**
 * Read a folder whose walk goes on (a book made at its first photo): the
 * portions walked while the read was busy are listed, then read in one run
 * (one set-up of the batched read, not one per portion), as the walk hands
 * them over. The
 * count told is the photos to read found so far (never all files) and only
 * rises; the read is over, and told so, once the walk ends. A walk that fails
 * keeps what was read and the read's mark (a reload reads on).
 */
async function readWalkInPortions(
  directory: FileSystemDirectoryHandle,
  sourceRootId: string,
  walk: FolderWalk,
  read: {
    onImportProgress: (progress: ImportProgress | null) => void
    onErrors: (errors: readonly ImportFileError[]) => void
    stillOpen: () => boolean
  },
): Promise<ImportPhotoResult | null> {
  const { onImportProgress, onErrors, stillOpen } = read
  let found = 0
  let skipped = 0
  const say = ({
    completed,
    errors,
  }: Pick<ImportProgress, 'completed' | 'errors'>): void => {
    onImportProgress({
      total: Math.max(found, completed, 1),
      completed,
      errors,
      running: true,
    })
  }
  say({ completed: 0, errors: [] })
  // Let the tray mount before the first photos land.
  await yieldForPaint()
  await yieldForPaint()
  /** The walk's portions handed over since the read last asked, listed; `null` once the walk ended or the book left. */
  const more = async (): Promise<readonly ScannedEntry[] | null> => {
    const portion = await walk.next()
    if (portion === null) {
      return null
    }
    if (!stillOpen()) {
      // another book is open: the rest of the walk is not looked up, nor read
      walk.leave()
      return null
    }
    // the portions walked while the read was busy come as one list (thousands of files at a big folder): listed a
    // slice per task, so the list holds the main thread no longer than one slice (big-folder-4x-longest-task).
    // Resolve image-like + extension-less (HEIC sniff); skip clear non-images: sorted slice by slice too, with
    // its listing (the whole portion's paths at once made a task of their own longer than a frame)
    const forImport: ScannedEntry[] = []
    for (let at = 0; at < portion.length; at += LIST_SLICE) {
      if (at > 0) {
        await yieldForPaint()
        if (!stillOpen()) {
          walk.leave()
          return null
        }
      }
      const slice = portion.slice(at, at + LIST_SLICE)
      // the count told is the walk's (below), not a slice's
      enqueueScannedGalleryList(sourceRootId, slice, {
        markImportRunning: false,
      })
      for (const entry of slice) {
        if (!isClearFolderSkipPath(entry.relativePath)) forImport.push(entry)
      }
    }
    skipped += portion.length - forImport.length
    found += forImport.length
    // the walk goes on: the book still reads, the count told rises
    setImportRunning(true, found)
    return forImport
  }
  // One run over the whole walk: one set-up of the batched read, its batches counted on from the first.
  const result = await importScannedEntriesInBatches(directory, [], {
    sourceRootId,
    libraryBacked: isLibraryBacked(),
    listAlreadyEnqueued: true,
    more,
    // only the walk's end clears the line (below); another book's line is not this read's to tell
    onProgress: (progress) => {
      if (progress !== null && stillOpen()) {
        say(progress)
      }
    },
    onErrors,
  })
  // another book is open: the read is over now, not when the walk ends
  if (!stillOpen()) {
    return null
  }
  const ended = await walk.ended
  if (!stillOpen()) {
    return null
  }
  if (!ended.ok) {
    setImportRunning(false)
    onImportProgress(null)
    setEditorStatus('Could not read photo folder')
    return null
  }
  await persistScannedEntryIndex(sourceRootId, walk.all())
  if (!stillOpen()) {
    return null
  }
  setImportRunning(false)
  onImportProgress(null)
  return {
    imported: result.imported,
    errors: [...result.errors],
    skipped: skipped + result.skipped,
  }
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
  scanned: FolderWalk | null = null,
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
        superseded,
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
  return paths.some(isImportablePhotoPath)
    ? null
    : noPhotosAnswer(folder, paths)
}

/** The no-photos answer of a folder holding `paths`, none of them importable. */
function noPhotosAnswer(
  folder: string,
  paths: readonly string[],
): MakeBookResult {
  const visible = paths.filter((path) => !isHiddenPhotoPath(path))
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
  scanned: FolderWalk | null,
  hooks: FolderImportHooks,
  /** The book open when the book was asked for: another one opened since, nothing is made. */
  openedFrom: string = photoFolderBookKey(),
  /** The library's books (their titles), read while the folder is walked. */
  listing: ReturnType<typeof listLibraryBooks> = listLibraryBooks(),
): Promise<MakeBookResult> {
  const listed = await listing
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
  hooks.onBookOpened?.()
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
 * A new library book from a picked folder: walk the folder until its first
 * importable photo (nothing is written when it has none), title the book
 * after the folder, open it in the editor with its empty pages, bind the
 * folder and import its photos into the tray (none placed) as the walk goes
 * on. Resolves after the import.
 */
export async function makeBookFromFolder(
  directory: FileSystemDirectoryHandle,
  hooks: FolderImportHooks = {},
): Promise<MakeBookResult> {
  const openedFrom = photoFolderBookKey()
  const { first, walk } = startFolderWalk(directory)
  // the titles taken are read while the folder is walked (a folder with no photo reads them for nothing)
  const listing = listLibraryBooks()
  const met = await first
  if (met) {
    try {
      return await createAndImport(
        directory,
        null,
        walk,
        {
          ...hooks,
          onBookOpened: () => {
            walk.resume()
            hooks.onBookOpened?.()
          },
        },
        openedFrom,
        listing,
      )
    } finally {
      // no book made (left, or the library refused it): the walk ends on its own, heard by nobody
      walk.resume()
    }
  }
  const walked = await walk.ended
  if (!walked.ok) {
    return { ok: false, code: walked.code }
  }
  // the walk met no importable photo by name: the folder has none
  return noPhotosAnswer(
    directory.name,
    walk.all().map((entry) => entry.relativePath),
  )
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
