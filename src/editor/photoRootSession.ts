import {
  createFsaAssetSource,
  type AssetSource,
  type ScannedEntry,
} from '../assets'
import {
  placementCountByAsset,
  removedPhotoMatcher,
  type Asset,
  type Book,
  type Spread,
} from '../core'
import {
  assetScope,
  getAssetSource,
  retainAssetSource,
} from '../photo/assetSources'
import { setCoverSelected } from './coverSelection'
import { yieldForPaint } from './relink/yieldForPaint'
import {
  fileWithRelativePath,
  resolveRelativeFile,
} from '../assets/resolveRelativeFile'
import type { AssetDirectoryHandle } from '../assets/fsa/handles'
import { createImportFileError, type ImportFileError } from '../photo/assetPool'
import { appendImportErrors, getImportErrors } from './importErrorsStore'
import { readableOffMain } from './fileProbeClient'
import { IMPORT_BODY_READ_CAP, mapWithConcurrency } from './importBodyReads'
import {
  createImportReadIndex,
  type ImportPhotoResult,
  type ImportProgress,
} from './importPhotos'
import { pageGesturePace } from '../lib/gesturePace'
import { readHold } from './readHold'
import { runChromeImport } from './runChromeImport'
import { hydrateGalleryThumbs } from './thumbCache'
import { readMissingDates } from './readMissingDates'
import { restoreMissingPixelSizes } from './restorePlacedDims'
import {
  clearBookPhotoRoot,
  clearSourceRootHandle,
  getBookPhotoRoot,
  peekSourceRootHandle,
  recallSourceRootHandle,
  rememberSourceRootHandle,
  setBookPhotoRoot,
  type BookPhotoRoot,
  type UnfinishedRead,
} from '../project/session/browserSourceRootHandles'
import {
  clearSourceRootEntryIndex,
  diffEntryIndex,
  getSourceRootEntryIndex,
  persistScannedEntryIndex,
} from '../project/session/sourceRootEntryIndex'
import {
  enqueueManifestGalleryList,
  enqueueScannedGalleryList,
} from './enqueueScannedGalleryList'
import { isAcceptedPhotoPath, isHiddenPhotoPath } from '../photo/pickPhotos'
import {
  getRegisteredAssetSource,
  registerAssetSource,
} from './assetSourceRegistry'
import {
  awaitPendingGalleryFlush,
  dispatchBookOp,
  getAssetRecord,
  getBookStoreSnapshot,
  patchAssetRecord,
  removeFailedImportAssets,
  setAssetSessionMeta,
  setImportRunning,
} from './bookStore'

export type PhotoAccessPhase = 'idle' | 'permission-required'

let activeSpreadId: string | null = null

export function getActiveSpreadId(): string | null {
  return activeSpreadId
}

export function setActiveSpreadId(next: string | null): void {
  if (next === activeSpreadId) {
    return
  }
  activeSpreadId = next
  setCoverSelected(false)
}

/** Make a spread the active one (the editor shows the active spread). */
export function requestSpreadReveal(spreadId: string): void {
  setActiveSpreadId(spreadId)
}

export function resetActiveSpreadIdForTests(): void {
  activeSpreadId = null
}

export interface PhotoRootSessionSnapshot {
  photoAccessPhase: PhotoAccessPhase
  /** Chrome's last ask for the withheld folder was refused (the files are still there; it can ask again). */
  photoAccessRefused: boolean
  photoFolderLabel: string | null
  hasPhotoFolder: boolean
  /** The open book's folders are being checked (restore, re-scan, its lazy read): a photo with no file yet is not known yet, not missing. */
  photoFolderChecking: boolean
}

type Listener = () => void

let photoAccessPhase: PhotoAccessPhase = 'idle'
let photoAccessRefused = false
let photoFolderChecking = false
/** The folder check begun last: only it ends the check (a book switch begins another). */
let folderCheckOwner: object | null = null
let photoFolderLabel: string | null = null
let boundSourceRootId: string | null = null
/**
 * Relink folders of the open book Chrome asks again for. Their photos read
 * missing (the tray's access state is the photo folder's only); the photo
 * folder's Allow access asks for them in the same click, once.
 */
const withheldRelinkRoots = new Set<string>()
const listeners = new Set<Listener>()

/** The root id prefix of a folder the user relinked photos from (Look in another folder… → Relink). */
export const RELINK_ROOT_PREFIX = 'relink-'

function buildPhotoRootSessionSnapshot(): PhotoRootSessionSnapshot {
  return {
    photoAccessPhase,
    photoAccessRefused,
    photoFolderLabel,
    hasPhotoFolder: boundSourceRootId !== null || photoFolderLabel !== null,
    photoFolderChecking,
  }
}

let snapshot: PhotoRootSessionSnapshot = buildPhotoRootSessionSnapshot()

function emit(): void {
  // a refusal belongs to the ask: it ends when the folder is no longer withheld
  if (photoAccessPhase !== 'permission-required') photoAccessRefused = false
  snapshot = buildPhotoRootSessionSnapshot()
  for (const listener of listeners) {
    listener()
  }
}

export function subscribePhotoRootSession(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getPhotoRootSessionSnapshot(): PhotoRootSessionSnapshot {
  return snapshot
}

export function resetPhotoRootSessionForTests(): void {
  photoAccessPhase = 'idle'
  photoFolderLabel = null
  boundSourceRootId = null
  withheldRelinkRoots.clear()
  photoFolderChecking = false
  folderCheckOwner = null
  emit()
}

/** The folder check after an open (or an Allow access) has not ended: no photo is known missing yet. */
export function photoFolderCheckRunning(): boolean {
  return photoFolderChecking
}

/**
 * Publish the check's begin or end alone: the other fields stay as last
 * published (a restore of a left book sets them without publishing).
 */
function setFolderChecking(checking: boolean): void {
  photoFolderChecking = checking
  snapshot = { ...snapshot, photoFolderChecking }
  for (const listener of listeners) {
    listener()
  }
}

/** Test-only: begin (true) or end (false) a folder check without reading a folder. */
export function setPhotoFolderCheckingForTests(checking: boolean): void {
  folderCheckOwner = {}
  setFolderChecking(checking)
}

/**
 * Run `check` as the open book's folder check: it begins at once (before any
 * await, so the open's first detect already sees it) and ends after the
 * re-scan's lazy read too, which goes on after `startFolderRescan` resolves
 * (the caller still waits on `check` only, never on that read). A later
 * check takes over; the earlier one then ends nothing.
 */
async function runFolderCheck(check: () => Promise<unknown>): Promise<void> {
  const mine = {}
  folderCheckOwner = mine
  setFolderChecking(true)
  /** No later check has begun since this one. */
  const latest = (): boolean => folderCheckOwner === mine
  const end = (): void => {
    if (latest()) {
      setFolderChecking(false)
    }
  }
  try {
    await check()
  } catch (error) {
    end()
    throw error
  }
  const lazyRead: Promise<void> | null = activeRun
  if (lazyRead === null) {
    end()
    return
  }
  void (async () => {
    let run: Promise<void> | null = lazyRead
    while (run !== null && latest()) {
      await run.catch(() => undefined)
      // a run begun meanwhile (Check for new photos) is the check's too
      run = activeRun
    }
  })().finally(end)
}

/** The photo folder Chrome asks again for (`Allow access to …` stands), else null: its photos are not missing,
 *  only not yet allowed, and their frames show the saved previews. */
export function withheldPhotoRootId(): string | null {
  return photoAccessPhase === 'permission-required' ? boundSourceRootId : null
}

/** Test-only: the relink folders the photo folder's Allow access asks for next. */
export function withheldRelinkRootsForTests(): string[] {
  return [...withheldRelinkRoots]
}

/**
 * The folder photos were relinked from is remembered under the relink's root
 * (its photos carry that `sourceRootId` in the book), so a reload finds them
 * there again. `false` when the handle could not be stored; never throws.
 */
export async function rememberRelinkFolder(
  sourceRootId: string,
  directory: FileSystemDirectoryHandle,
): Promise<boolean> {
  return (await rememberSourceRootHandle(sourceRootId, directory)).ok
}

/** The relink roots the open book's gallery names whose photos have no File yet. */
function relinkRootsOfBook(): string[] {
  const { book } = getBookStoreSnapshot()
  const roots = new Set<string>()
  for (const assetId of book.gallery) {
    const rootId = book.assets[assetId]?.sourceRootId
    if (
      rootId?.startsWith(RELINK_ROOT_PREFIX) === true &&
      getAssetSource(assetId) === undefined
    ) {
      roots.add(rootId)
    }
  }
  return [...roots]
}

/**
 * A readable relink folder: its source registers and each photo of the book
 * from it gets the File at its path, only when size and date still match (a
 * different file never stands in). One gone or unreadable stays missing.
 */
async function attachRelinkFolder(
  rootId: string,
  directory: FileSystemDirectoryHandle,
  runBookId: string,
): Promise<void> {
  withheldRelinkRoots.delete(rootId)
  const source = createFsaAssetSource({ rootId, directory })
  registerAssetSource(rootId, source)
  const { book } = getBookStoreSnapshot()
  const ids = book.gallery.filter(
    (assetId) => book.assets[assetId]?.sourceRootId === rootId,
  )
  await mapWithConcurrency(ids, IMPORT_BODY_READ_CAP, async (assetId) => {
    const asset = getAssetRecord(assetId)
    const path = asset?.relativePath
    if (asset === undefined || path === undefined || path === '') return
    const resolved = await source.resolveFile(rootId, path)
    if (!resolved.ok || bookKey() !== runBookId) return
    const file = resolved.value
    if (file.size !== asset.byteSize || file.lastModified !== asset.mtimeMs) {
      return
    }
    retainAssetSource(assetId, file)
  })
}

/** On opening: each relink folder of the book is read when granted; one Chrome asks again for waits for the photo folder's Allow access. */
async function restoreRelinkFolders(): Promise<void> {
  const runBookId = bookKey()
  for (const rootId of relinkRootsOfBook()) {
    const recalled = await recallSourceRootHandle(rootId)
    if (bookKey() !== runBookId) return
    if (recalled.ok) {
      await attachRelinkFolder(
        rootId,
        recalled.value as FileSystemDirectoryHandle,
        runBookId,
      )
    } else if (recalled.code === 'permission-required') {
      withheldRelinkRoots.add(rootId)
    }
  }
}

/**
 * In the photo folder's Allow access click: each withheld relink folder is
 * asked for, once, in order; a refusal or an unavailable ask stops the asks
 * after it. None is asked again this session (their photos read missing; the
 * handles stay remembered for the next opening). The granted ones are read by
 * the returned function, after every ask, so no read sits between two of
 * Chrome's prompts.
 */
async function askRelinkFolders(
  requestReadPermission: (
    handle: FileSystemDirectoryHandle,
  ) => Promise<'granted' | 'denied' | 'unavailable'>,
): Promise<() => Promise<void>> {
  const runBookId = bookKey()
  const granted: [string, FileSystemDirectoryHandle][] = []
  const asking = [...withheldRelinkRoots]
  withheldRelinkRoots.clear()
  for (const rootId of asking) {
    const peeked = await peekSourceRootHandle(rootId)
    // the handle is gone: its photos are missing
    if (!peeked.ok) continue
    const handle = peeked.value as FileSystemDirectoryHandle
    if ((await requestReadPermission(handle)) !== 'granted') break
    granted.push([rootId, handle])
  }
  return async (): Promise<void> => {
    for (const [rootId, handle] of granted) {
      if (bookKey() !== runBookId) return
      await attachRelinkFolder(rootId, handle, runBookId)
    }
  }
}

/** Test-only: drive the Allow access photo-folder control. */
export function setPhotoAccessPhaseForTests(
  phase: PhotoAccessPhase,
  label: string | null = 'Photos',
  refused = false,
): void {
  photoAccessPhase = phase
  photoAccessRefused = refused
  photoFolderLabel = label
  if (phase === 'permission-required') {
    boundSourceRootId = boundSourceRootId ?? 'root-test'
  }
  emit()
}

function bookKey(): string {
  return getBookStoreSnapshot().book.id
}

export function photoFolderActionLabel(hasFolder: boolean): string {
  return hasFolder ? 'Change photo folder…' : 'Choose photo folder…'
}

export function allowAccessPhotoFolderLabel(
  folderLabel: string | null,
): string {
  const name =
    folderLabel !== null && folderLabel !== '' ? folderLabel : 'folder'
  return `Allow access to ${name}`
}

function registerGrantedRoot(
  sourceRootId: string,
  handle: FileSystemDirectoryHandle,
  label?: string,
): void {
  const source = createFsaAssetSource({
    rootId: sourceRootId,
    directory: handle,
  })
  registerAssetSource(sourceRootId, source)
  boundSourceRootId = sourceRootId
  photoFolderLabel = label ?? handle.name
  photoAccessPhase = 'idle'
  emit()
}

/**
 * Bind a photo folder to the active book.
 * Pass `persist: false` to assign a sourceRootId in memory only (import first);
 * then call {@link persistBoundPhotoFolder} so IDB + FSA registration do not
 * contend with the import scroll window.
 * Pass `registerSource: false` (with persist) while import seeds a memory
 * AssetSource; call {@link registerBoundPhotoFolderSource} after import settles.
 */
export async function bindPhotoFolder(options: {
  directory: FileSystemDirectoryHandle
  replace?: boolean
  registerSource?: boolean
  persist?: boolean
}): Promise<{ sourceRootId: string }> {
  if (options.replace === true) {
    await clearBoundPhotoFolder({ clearGalleryAssets: true })
  }
  const sourceRootId = `root-${crypto.randomUUID()}`
  const label = options.directory.name

  if (options.persist === false) {
    // Assign id for import identity without emitting UI (Change label / FSA)
    // until persist — keeps the import scroll window comparable to pre-folder
    // setInputFiles library imports.
    boundSourceRootId = sourceRootId
    return { sourceRootId }
  }

  boundSourceRootId = sourceRootId
  photoFolderLabel = label
  photoAccessPhase = 'idle'
  await persistBoundPhotoFolder(sourceRootId, options.directory)
  if (options.registerSource === false) {
    emit()
    return { sourceRootId }
  }
  registerGrantedRoot(sourceRootId, options.directory, label)
  return { sourceRootId }
}

/**
 * Write handle + book→root map to IDB after import (or when persist was skipped).
 * Never throws: a failed write (full/blocked storage, uncloneable handle) must
 * not abort an in-flight import. The folder stays bound for this session;
 * resolves `false` so the caller can say it will not survive a reload.
 */
export async function persistBoundPhotoFolder(
  sourceRootId: string,
  directory: FileSystemDirectoryHandle,
  /** The folder's read about to start: a reload before it ends reads on. */
  reading?: UnfinishedRead,
): Promise<boolean> {
  // the folder is bound to the book open at the start, never to one opened meanwhile
  const bookId = bookKey()
  const remembered = await rememberSourceRootHandle(sourceRootId, directory)
  const binding: BookPhotoRoot = {
    sourceRootId,
    label: directory.name,
    ...(reading === undefined ? {} : { reading }),
  }
  const set = remembered.ok
    ? await setBookPhotoRoot(bookId, binding)
    : remembered
  if (bookKey() !== bookId) {
    return set.ok
  }
  boundSourceRootId = sourceRootId
  photoFolderLabel = directory.name
  photoAccessPhase = 'idle'
  emit()
  return set.ok
}

/** The open book's id: a read notes it at start and ends only in that book. */
export function photoFolderBookKey(): string {
  return bookKey()
}

/**
 * The folder's read is over: `bookId`'s binding (to `sourceRootId`, when
 * named) drops its `reading` mark, so a reload no longer reads on. Nothing
 * when the book is bound elsewhere by now or the mark is gone; never throws.
 */
export async function endUnfinishedRead(
  bookId: string,
  sourceRootId?: string,
): Promise<void> {
  const binding = await getBookPhotoRoot(bookId)
  if (
    !binding.ok ||
    (sourceRootId !== undefined &&
      binding.value.sourceRootId !== sourceRootId) ||
    binding.value.reading === undefined
  ) {
    return
  }
  const { label } = binding.value
  await setBookPhotoRoot(bookId, {
    sourceRootId: binding.value.sourceRootId,
    ...(label === undefined ? {} : { label }),
  })
}

/** Register the durable FSA AssetSource after import seeding finishes. */
export function registerBoundPhotoFolderSource(
  sourceRootId: string,
  directory: FileSystemDirectoryHandle,
): void {
  registerGrantedRoot(sourceRootId, directory)
}

/**
 * Photos the book shows somewhere: spread frames and local copies, the cover,
 * the endpapers, and master (parent) frames, which a remover must keep.
 */
function placedAnywhere(book: Book): Set<string> {
  const placed = new Set(placementCountByAsset(book).keys())
  for (const parent of book.parents ?? []) {
    for (const frame of parent.frames) {
      if (frame.assetId !== undefined) {
        placed.add(frame.assetId)
      }
    }
  }
  return placed
}

/**
 * The tray lets go of `rootId`'s unplaced photos. A photo on a page, the
 * cover or an endpaper (master copies included) stays where it is: its file
 * is missing once the folder is gone. The files the user removed from it are
 * forgotten with it.
 */
function clearGalleryAssetsForRoot(rootId: string): void {
  const { book } = getBookStoreSnapshot()
  const placed = placedAnywhere(book)
  const toRemove = book.gallery.filter(
    (assetId) =>
      book.assets[assetId]?.sourceRootId === rootId && !placed.has(assetId),
  )
  removeFailedImportAssets(toRemove)
  forgetRemovedPhotos(rootId)
}

/** Change photo folder…: the removed files of `rootId` may come back. */
function forgetRemovedPhotos(rootId: string): void {
  dispatchBookOp({ type: 'forgetRemovedPhotos', sourceRootId: rootId })
}

/**
 * Clear the prior photo folder binding (gallery + IDB). Call after Importing is
 * already painted so virtualizer teardown does not block progressive start.
 */
export function clearBoundPhotoFolderForReplace(): Promise<void> {
  return clearBoundPhotoFolder({ clearGalleryAssets: true })
}

async function clearBoundPhotoFolder(options?: {
  clearGalleryAssets?: boolean
}): Promise<void> {
  cancelFolderRescan()
  const bookId = bookKey()
  const memoryRootId = boundSourceRootId

  // Sync batch-clear from the in-memory root before any IDB await so
  // Change-folder progressive import is not blocked by handle recall.
  if (options?.clearGalleryAssets === true && memoryRootId !== null) {
    clearGalleryAssetsForRoot(memoryRootId)
  }

  // Drop memory binding before yielding so callers can assign a new root while
  // IDB deletes run. Do not null again after await — that would clobber rebind.
  if (memoryRootId !== null) {
    boundSourceRootId = null
    photoFolderLabel = null
    photoAccessPhase = 'idle'
    emit()
  }

  const existing = await getBookPhotoRoot(bookId)
  // another book open meanwhile: the left book's binding goes, the open book's photos and state stay
  const left = bookKey() !== bookId
  if (
    !left &&
    options?.clearGalleryAssets === true &&
    memoryRootId === null &&
    existing.ok
  ) {
    clearGalleryAssetsForRoot(existing.value.sourceRootId)
  }

  if (existing.ok) {
    await Promise.all([
      clearSourceRootHandle(existing.value.sourceRootId),
      clearSourceRootEntryIndex(existing.value.sourceRootId),
      clearBookPhotoRoot(bookId),
    ])
  } else if (memoryRootId !== null) {
    await Promise.all([
      clearSourceRootHandle(memoryRootId),
      clearSourceRootEntryIndex(memoryRootId),
    ])
  }

  if (bookKey() === bookId && boundSourceRootId === null) {
    photoFolderLabel = null
    photoAccessPhase = 'idle'
    emit()
  }
}

/**
 * After book activate / reload: restore handle, register when granted,
 * or mark permission-required for one-click re-grant. The check begins at
 * once; the folders are looked at after `after` settles (the open's journal
 * check), so the open editor never paints a photo as missing meanwhile.
 */
export async function restorePhotoFolderForActiveBook(
  after?: Promise<unknown>,
): Promise<void> {
  // until the folders are looked at, a photo with no file yet is not known yet (no-missing-before-the-check)
  await runFolderCheck(async () => {
    await after
    // the photo folder and the folders photos were relinked from open side by side
    withheldRelinkRoots.clear()
    return Promise.all([restoreBookPhotoFolder(), restoreRelinkFolders()])
  })
}

async function restoreBookPhotoFolder(): Promise<void> {
  const bookId = bookKey()
  const binding = await getBookPhotoRoot(bookId)
  // another book open meanwhile: its own opening restores its folder
  if (bookKey() !== bookId) {
    return
  }
  if (!binding.ok) {
    const inferred = inferSourceRootFromAssets()
    if (inferred === null) {
      boundSourceRootId = null
      photoFolderLabel = null
      photoAccessPhase = 'idle'
      emit()
      return
    }
    await restoreBySourceRootId(inferred.sourceRootId, inferred.label)
    return
  }
  await restoreBySourceRootId(
    binding.value.sourceRootId,
    binding.value.label ?? null,
    binding.value.reading,
  )
}

function inferSourceRootFromAssets(): {
  sourceRootId: string
  label: string | null
} | null {
  const { book } = getBookStoreSnapshot()
  for (const assetId of book.gallery) {
    const rootId = book.assets[assetId]?.sourceRootId
    // a relink folder never becomes the photo folder (its other files are not the book's)
    if (
      typeof rootId === 'string' &&
      rootId !== '' &&
      !rootId.startsWith(RELINK_ROOT_PREFIX)
    ) {
      return { sourceRootId: rootId, label: null }
    }
  }
  return null
}

/**
 * Refs of the other library books' photos in `sourceRootId`. Reads every
 * book, so the re-scan calls it only after its priority phase (outside the
 * busy gate that awaits that phase) and stops once the run is cancelled.
 */
async function collectOtherBookAssets(
  sourceRootId: string,
  isCancelled: () => boolean,
): Promise<RescanAssetRef[]> {
  // Dynamic import avoids a static cycle with projectSession → photoRootSession.
  const { listLibraryBooks, loadLibraryBook } = await import('./projectSession')
  const openBookId = bookKey()
  const listed = await listLibraryBooks()
  if (!listed.ok) {
    return []
  }
  const refs: RescanAssetRef[] = []
  for (const summary of listed.value) {
    if (isCancelled()) {
      return []
    }
    if (summary.id === openBookId) {
      continue
    }
    const loaded = await loadLibraryBook(summary.id)
    if (!loaded.ok) {
      continue
    }
    for (const [assetId, asset] of Object.entries(loaded.value.assets)) {
      const relativePath = asset.relativePath
      if (
        asset.sourceRootId !== sourceRootId ||
        typeof relativePath !== 'string' ||
        relativePath === ''
      ) {
        continue
      }
      const ref: RescanAssetRef = { assetId, relativePath }
      if (asset.byteSize !== undefined) {
        ref.byteSize = asset.byteSize
      }
      if (asset.mtimeMs !== undefined) {
        ref.mtimeMs = asset.mtimeMs
      }
      if (asset.contentHash !== undefined) {
        ref.contentHash = asset.contentHash
      }
      refs.push(ref)
    }
  }
  return refs
}

async function restoreBySourceRootId(
  sourceRootId: string,
  label: string | null,
  reading?: UnfinishedRead,
): Promise<void> {
  const bookId = bookKey()
  boundSourceRootId = sourceRootId
  photoFolderLabel = label
  const recalled = await recallSourceRootHandle(sourceRootId)
  // another book open meanwhile: the left book's folder is not read into it
  if (bookKey() !== bookId) {
    return
  }
  if (recalled.ok) {
    const directory = recalled.value as FileSystemDirectoryHandle
    registerGrantedRoot(sourceRootId, directory, label ?? undefined)
    await startFolderRescan({
      sourceRootId,
      directory,
      visibleSpreadId: getActiveSpreadId(),
      loadOtherBookAssets: (isCancelled) =>
        collectOtherBookAssets(sourceRootId, isCancelled),
      runLazy: true,
      ...(reading === undefined ? {} : { reading }),
    })
    return
  }
  if (recalled.code === 'permission-required') {
    const peeked = await peekSourceRootHandle(sourceRootId)
    if (bookKey() !== bookId) {
      return
    }
    if (peeked.ok) {
      photoFolderLabel =
        label ?? (peeked.value as FileSystemDirectoryHandle).name
    }
    photoAccessPhase = 'permission-required'
    photoAccessRefused = false
    emit()
    return
  }
  photoAccessPhase = 'idle'
  emit()
}

/**
 * `sourceRootId` readable again through `handle`: its source registers and
 * the re-scan runs (a read the reload cut short goes on).
 */
async function grantAndRescan(
  sourceRootId: string,
  handle: FileSystemDirectoryHandle,
  binding: BookPhotoRoot | null,
): Promise<void> {
  registerGrantedRoot(sourceRootId, handle, photoFolderLabel ?? undefined)
  const reading =
    binding?.sourceRootId === sourceRootId ? binding.reading : undefined
  await startFolderRescan({
    sourceRootId,
    directory: handle,
    visibleSpreadId: getActiveSpreadId(),
    loadOtherBookAssets: (isCancelled) =>
      collectOtherBookAssets(sourceRootId, isCancelled),
    runLazy: true,
    ...(reading === undefined ? {} : { reading }),
  })
}

/** `isSameEntry` says yes; false when it cannot tell (or throws). */
async function isSameDirectory(
  stored: FileSystemDirectoryHandle,
  picked: FileSystemDirectoryHandle,
): Promise<boolean> {
  if (stored === picked) {
    return true
  }
  const entry = stored as { isSameEntry?: unknown }
  if (typeof entry.isSameEntry !== 'function') {
    return false
  }
  try {
    return await stored.isSameEntry(picked)
  } catch {
    return false
  }
}

/**
 * The folder picked again is the open book's own photo folder: the picked
 * handle takes the stored one's place and the folder reads again under the
 * same root (photos keep their ids and places; new files join the tray), as
 * Allow access does. `false` (nothing done) for any other folder.
 */
export async function regrantSamePhotoFolder(
  directory: FileSystemDirectoryHandle,
): Promise<boolean> {
  const bookId = bookKey()
  // another book open meanwhile: the pick was the left book's, so `true` — nothing (no import either) goes into the open one
  const left = (): boolean => bookKey() !== bookId
  const binding = await getBookPhotoRoot(bookId)
  if (left()) {
    return true
  }
  const resolvedId =
    boundSourceRootId ?? (binding.ok ? binding.value.sourceRootId : null)
  if (resolvedId === null) {
    return false
  }
  const peeked = await peekSourceRootHandle(resolvedId)
  const same =
    peeked.ok &&
    (await isSameDirectory(
      peeked.value as FileSystemDirectoryHandle,
      directory,
    ))
  if (left()) {
    return true
  }
  if (!same) {
    return false
  }
  await rememberSourceRootHandle(resolvedId, directory)
  if (left()) {
    return true
  }
  // the folder chosen again: the photos removed from the tray come back
  forgetRemovedPhotos(resolvedId)
  await grantAndRescan(resolvedId, directory, binding.ok ? binding.value : null)
  return true
}

/** One-click re-grant: requestPermission(read) on the stored handle. */
export async function regrantPhotoFolder(
  requestReadPermission: (
    handle: FileSystemDirectoryHandle,
  ) => Promise<'granted' | 'denied' | 'unavailable'>,
): Promise<'granted' | 'denied' | 'unavailable' | 'missing'> {
  const bookId = bookKey()
  // another book open meanwhile: no ask, read or state of the left book reaches the open one
  const left = (): boolean => bookKey() !== bookId
  const binding = await getBookPhotoRoot(bookId)
  if (left()) {
    return 'unavailable'
  }
  const resolvedId =
    boundSourceRootId ?? (binding.ok ? binding.value.sourceRootId : null)
  if (resolvedId === null) {
    return 'missing'
  }
  const peeked = await peekSourceRootHandle(resolvedId)
  if (left()) {
    return 'unavailable'
  }
  if (!peeked.ok) {
    photoAccessPhase = 'idle'
    emit()
    return 'missing'
  }
  const handle = peeked.value as FileSystemDirectoryHandle
  const state = await requestReadPermission(handle)
  if (left()) {
    return 'unavailable'
  }
  if (state === 'granted') {
    // the same click asks for each withheld relink folder next, before any folder is read
    const readRelinkFolders = await askRelinkFolders(requestReadPermission)
    if (left()) {
      return 'unavailable'
    }
    // allowed again: its photos are not known until the folder is read (no-missing-before-the-check)
    await runFolderCheck(() =>
      Promise.all([
        grantAndRescan(resolvedId, handle, binding.ok ? binding.value : null),
        readRelinkFolders(),
      ]),
    )
    return 'granted'
  }
  if (state === 'denied') {
    // refused, not gone: the folder stays withheld (its photos are not missing) and Allow access can ask again
    photoAccessRefused = true
    emit()
    return 'denied'
  }
  return state
}

export interface RescanAssetRef {
  assetId: string
  relativePath: string
  byteSize?: number
  mtimeMs?: number
  contentHash?: string
}

export interface PlanRescanPriorityInput {
  openBook: Book
  sourceRootId: string
  /** Active/visible spread; defaults to the first spread when null/missing. */
  visibleSpreadId: string | null
  /** Assets from other library books (already filtered or not). */
  otherBookAssets: readonly RescanAssetRef[]
}

function placedIdsOnSpread(spread: Spread | undefined): string[] {
  if (spread === undefined) {
    return []
  }
  const ids: string[] = []
  for (const frame of spread.frames) {
    if (frame.assetId !== undefined) {
      ids.push(frame.assetId)
    }
  }
  return ids
}

function refFromAsset(
  assetId: string,
  asset: Asset | undefined,
  sourceRootId: string,
): RescanAssetRef | null {
  const relativePath = asset?.relativePath
  if (
    asset?.sourceRootId !== sourceRootId ||
    typeof relativePath !== 'string' ||
    relativePath === ''
  ) {
    return null
  }
  const ref: RescanAssetRef = {
    assetId,
    relativePath,
  }
  if (asset.byteSize !== undefined) {
    ref.byteSize = asset.byteSize
  }
  if (asset.mtimeMs !== undefined) {
    ref.mtimeMs = asset.mtimeMs
  }
  if (asset.contentHash !== undefined) {
    ref.contentHash = asset.contentHash
  }
  return ref
}

/**
 * Pure priority order for post-reload verify / thumb320:
 * visible-spread placed → other open-book assets for root → other books.
 * Dedupes by relativePath (first wins).
 */
export function planRescanPriority(
  input: PlanRescanPriorityInput,
): RescanAssetRef[] {
  const { openBook, sourceRootId, otherBookAssets } = input
  const visibleId =
    input.visibleSpreadId !== null &&
    openBook.spreads.some((spread) => spread.id === input.visibleSpreadId)
      ? input.visibleSpreadId
      : (openBook.spreads[0]?.id ?? null)

  const seenPaths = new Set<string>()
  const ordered: RescanAssetRef[] = []

  const push = (ref: RescanAssetRef | null): void => {
    if (ref === null || seenPaths.has(ref.relativePath)) {
      return
    }
    seenPaths.add(ref.relativePath)
    ordered.push(ref)
  }

  const visibleSpread = openBook.spreads.find(
    (spread) => spread.id === visibleId,
  )
  for (const assetId of placedIdsOnSpread(visibleSpread)) {
    push(refFromAsset(assetId, openBook.assets[assetId], sourceRootId))
  }

  for (const assetId of openBook.gallery) {
    push(refFromAsset(assetId, openBook.assets[assetId], sourceRootId))
  }

  for (const spread of openBook.spreads) {
    for (const assetId of placedIdsOnSpread(spread)) {
      push(refFromAsset(assetId, openBook.assets[assetId], sourceRootId))
    }
  }

  for (const ref of otherBookAssets) {
    if (ref.relativePath === '') {
      continue
    }
    push(ref)
  }

  return ordered
}

/**
 * Paths in `scanned` that are not in the prioritized used-in-book set.
 * Reversed so lazy work does not follow directory enumeration order.
 */
export function remainingScannedPaths(
  scannedRelativePaths: readonly string[],
  prioritized: readonly RescanAssetRef[],
): string[] {
  const used = new Set(prioritized.map((ref) => ref.relativePath))
  const rest: string[] = []
  for (const path of scannedRelativePaths) {
    if (!used.has(path)) {
      rest.push(path)
    }
  }
  return rest.reverse()
}

export interface FolderRescanProgress {
  total: number
  completed: number
  running: boolean
  phase: 'priority' | 'lazy'
  /** The run reads on a read a reload cut short: the tray shows it as the read it continues. */
  read?: true
}

type ProgressListener = (state: FolderRescanProgress | null) => void

let progress: FolderRescanProgress | null = null
const progressListeners = new Set<ProgressListener>()
let cancelEpoch = 0
let activeRun: Promise<void> | null = null

/** The running re-scan reads on an unfinished read (its progress says so). */
let readingOn = false

function emitProgress(next: FolderRescanProgress | null): void {
  progress = next !== null && readingOn ? { ...next, read: true } : next
  for (const listener of progressListeners) {
    listener(progress)
  }
}

export function subscribeFolderRescanProgress(
  listener: ProgressListener,
): () => void {
  progressListeners.add(listener)
  return () => {
    progressListeners.delete(listener)
  }
}

export function getFolderRescanProgress(): FolderRescanProgress | null {
  return progress
}

/** Stop the running re-scan (priority, lazy batches) and clear its progress. */
export function cancelFolderRescan(): void {
  cancelEpoch += 1
  readingOn = false
  if (progress !== null) {
    emitProgress(null)
  }
}

export function resetFolderRescanForTests(): void {
  cancelFolderRescan()
  activeRun = null
  emitProgress(null)
}

export function setFolderRescanProgressForTests(
  state: FolderRescanProgress | null,
): void {
  emitProgress(state)
}

/** Re-surface manifest-remembered decode failures once per file name. */
function reportKnownDecodeFailures(
  sourceRootId: string,
  paths: ReadonlySet<string>,
): void {
  const listed = new Set(
    getImportErrors()
      .filter((error) => error.reason === 'decode-failed')
      .map((error) => error.name),
  )
  // the photo a failed file still is in the book (placed: bad data never unplaces), so the tray's count leaves
  // its tile out
  const assetIdByPath = new Map<string, string>()
  for (const [assetId, asset] of Object.entries(
    getBookStoreSnapshot().book.assets,
  )) {
    if (
      asset.sourceRootId === sourceRootId &&
      asset.relativePath !== undefined &&
      paths.has(asset.relativePath)
    ) {
      assetIdByPath.set(asset.relativePath, assetId)
    }
  }
  const errors: ImportFileError[] = []
  for (const path of paths) {
    const name = path.slice(path.lastIndexOf('/') + 1)
    if (listed.has(name)) {
      continue
    }
    listed.add(name)
    const assetId = assetIdByPath.get(path)
    errors.push(
      createImportFileError({
        name,
        message: 'Could not decode this photo on an earlier import',
        reason: 'decode-failed',
        ...(assetId === undefined ? {} : { assetId }),
      }),
    )
  }
  appendImportErrors(errors)
}

function assetRecordFor(ref: RescanAssetRef): Asset {
  const existing = getAssetRecord(ref.assetId)
  if (existing !== undefined) {
    return existing
  }
  return {
    relativePath: ref.relativePath,
    ...(ref.byteSize !== undefined ? { byteSize: ref.byteSize } : {}),
    ...(ref.mtimeMs !== undefined ? { mtimeMs: ref.mtimeMs } : {}),
    ...(ref.contentHash !== undefined ? { contentHash: ref.contentHash } : {}),
  }
}

async function verifyRef(
  sourceRootId: string,
  source: AssetSource,
  ref: RescanAssetRef,
  scannedByPath: ReadonlyMap<string, ScannedEntry>,
): Promise<void> {
  const scanned = scannedByPath.get(ref.relativePath)
  const prev = assetRecordFor(ref)
  const identityMatches =
    scanned !== undefined &&
    prev.byteSize === scanned.byteSize &&
    prev.mtimeMs === scanned.mtimeMs
  // Size+mtime match (and changed/missing scan meta): reattach a live File.
  // The walk already ran getFile per path, so retain its File; resolveFile
  // only when the scan carries none. Never call readForHash /
  // file.arrayBuffer() / new File([buffer]) on this priority path — body reads
  // belong to decode / import.
  let file = scanned?.file
  if (file === undefined) {
    const scope = assetScope()
    const resolved = await source.resolveFile(sourceRootId, ref.relativePath)
    // Left meanwhile: the file is the left book's; the open one never keeps it under an equal id.
    if (!resolved.ok || assetScope() !== scope) {
      return
    }
    file = resolved.value
  }
  retainAssetSource(ref.assetId, file)
  // Patch identity from the cheap scan when present (no content-hash).
  // Size/mtime change ⇒ new identity cache key; clear legacy contentHash field.
  if (scanned !== undefined) {
    const metaChanged = !identityMatches
    patchAssetRecord(ref.assetId, {
      sourceRootId,
      relativePath: scanned.relativePath,
      byteSize: scanned.byteSize,
      mtimeMs: scanned.mtimeMs,
      ...(metaChanged ? { contentHash: undefined } : {}),
    })
  }
}

/**
 * After granted restore: always cheap-walk, list-first placeholders, verify
 * used-in-book by path/size/mtime, then continue importing missing gallery
 * paths. Resolves after the priority phase; remainder import continues in
 * background. No content-hash on this hot path.
 */
export async function startFolderRescan(options: {
  sourceRootId: string
  /** Required to continue importing missing gallery entries after reload. */
  directory?: AssetDirectoryHandle | FileSystemDirectoryHandle
  visibleSpreadId?: string | null
  otherBookAssets?: readonly RescanAssetRef[]
  /**
   * Other books' refs, loaded only after the priority phase resolves this
   * call (so a caller's busy gate never waits on reading the library), then
   * verified before the lazy import.
   */
  loadOtherBookAssets?: (
    isCancelled: () => boolean,
  ) => Promise<readonly RescanAssetRef[]>
  runLazy?: boolean
  /**
   * The binding's mark of a read a reload cut short: the run reads on as that
   * read, then drops the mark (a making's photos land in the book first).
   */
  reading?: UnfinishedRead
}): Promise<void> {
  cancelFolderRescan()
  readingOn = options.reading !== undefined
  const runEpoch = cancelEpoch
  // The run belongs to the book open at start: once another book (or the
  // library's empty book) is open, no further write may land in it.
  const runBookId = bookKey()
  const isCancelled = (): boolean =>
    cancelEpoch !== runEpoch || bookKey() !== runBookId
  /** True when the run must stop; clears progress unless a newer run owns it. */
  const stopped = (): boolean => {
    if (!isCancelled()) {
      return false
    }
    if (cancelEpoch === runEpoch) {
      emitProgress(null)
    }
    return true
  }
  /**
   * Every photo of the folder read: an unfinished read is over now. A
   * `making` mark (an earlier version's book cut short in its making) ends as
   * a plain read does: nothing is placed, the book stays as it was left.
   */
  const readOver = async (): Promise<void> => {
    if (options.reading === undefined) {
      return
    }
    await endUnfinishedRead(runBookId, options.sourceRootId)
  }

  const run = (async () => {
    const source = getRegisteredAssetSource(options.sourceRootId)
    if (source === undefined) {
      emitProgress(null)
      return
    }
    // Manifest-first: paint slots + identity thumbs before the walk finishes.
    const prior = await getSourceRootEntryIndex(options.sourceRootId)
    if (stopped()) {
      return
    }
    const priorManifest = prior.ok ? prior.value : null
    // Paths whose import decode failed stay out of the gallery (no gray tile).
    const failedPaths = new Set(
      Object.entries(priorManifest?.entries ?? {})
        .filter(([, entry]) => entry.decodeFailed === true)
        .map(([path]) => path),
    )
    // Files the user removed from this book stay out of every list below
    // (the folder's entry index still lists them; another book may hold them).
    const removedFromBook = removedPhotoMatcher(
      getBookStoreSnapshot().book,
      options.sourceRootId,
    )
    if (priorManifest !== null) {
      enqueueManifestGalleryList(
        options.sourceRootId,
        Object.fromEntries(
          Object.entries(priorManifest.entries).filter(
            ([relativePath, entry]) =>
              !failedPaths.has(relativePath) &&
              !removedFromBook({ relativePath, ...entry }),
          ),
        ),
        { markImportRunning: false },
      )
      await yieldForPaint()
    }
    // Every cached gallery thumb goes hot before the user scrolls.
    void hydrateGalleryThumbs()
    // Always cheap full walk — never skip via count/max-mtime/manifest.
    const scannedResult = await source.scanRoot(options.sourceRootId)
    if (stopped()) {
      return
    }
    if (!scannedResult.ok) {
      emitProgress(null)
      return
    }
    const folderEntries = scannedResult.value
    const indexDiff = diffEntryIndex(priorManifest, folderEntries)
    // Re-read IDB inside persist so mid-session dim patches are not dropped.
    await persistScannedEntryIndex(options.sourceRootId, folderEntries, {
      yieldFn: yieldForPaint,
    })
    if (stopped()) {
      return
    }
    const scanned = folderEntries.filter((entry) => !removedFromBook(entry))

    const scannedByPath = new Map(
      scanned.map((entry) => [entry.relativePath, entry] as const),
    )
    // List-first: placeholders for accepted images not yet in gallery.
    // Omit size/mtime-changed paths so stale manifest dims do not stick.
    const changedPathSet = new Set(indexDiff.changedPaths)
    // A changed or vanished file is no longer a known failure (retry it).
    for (const path of failedPaths) {
      if (changedPathSet.has(path) || !scannedByPath.has(path)) {
        failedPaths.delete(path)
      }
    }
    const dimsByPath =
      priorManifest === null
        ? null
        : new Map(
            Object.entries(priorManifest.entries).filter(
              ([path]) => !changedPathSet.has(path),
            ),
          )
    enqueueScannedGalleryList(
      options.sourceRootId,
      scanned.filter((entry) => !failedPaths.has(entry.relativePath)),
      { markImportRunning: false, dimsByPath },
    )
    reportKnownDecodeFailures(options.sourceRootId, failedPaths)
    // Finish list-first gallery writes before priority planning so newly
    // enqueued placeholders are not misclassified into lazy "Scanning folder".
    await awaitPendingGalleryFlush(yieldForPaint)
    if (stopped()) {
      return
    }
    if (changedPathSet.size > 0) {
      const { book, sessionMeta } = getBookStoreSnapshot()
      for (const assetId of book.gallery) {
        const path = book.assets[assetId]?.relativePath
        if (typeof path !== 'string' || !changedPathSet.has(path)) {
          continue
        }
        const meta = sessionMeta.get(assetId)
        if (meta === undefined) {
          continue
        }
        setAssetSessionMeta(assetId, {
          ...meta,
          correctedWidth: 1,
          correctedHeight: 1,
          orientation: 1,
          aspect: 1,
        })
      }
    }
    // Drop gallery tiles whose paths disappeared from disk, are hidden
    // metadata (`._*`) or failed decode before (keep placed).
    {
      const { book } = getBookStoreSnapshot()
      const placed = placedAnywhere(book)
      const removedSet = new Set(indexDiff.removedPaths)
      const toRemove = book.gallery.filter((assetId) => {
        if (placed.has(assetId)) {
          return false
        }
        const path = book.assets[assetId]?.relativePath
        return (
          typeof path === 'string' &&
          (removedSet.has(path) ||
            failedPaths.has(path) ||
            isHiddenPhotoPath(path))
        )
      })
      if (toRemove.length > 0) {
        removeFailedImportAssets(toRemove)
      }
    }

    const book = getBookStoreSnapshot().book
    const prioritized = planRescanPriority({
      openBook: book,
      sourceRootId: options.sourceRootId,
      visibleSpreadId: options.visibleSpreadId ?? book.spreads[0]?.id ?? null,
      otherBookAssets: options.otherBookAssets ?? [],
    })
    // Prefer re-verify for metadata-changed paths even when already in gallery.
    const priorityWithChanges = [...prioritized]
    const priorityPaths = new Set(prioritized.map((ref) => ref.relativePath))
    // Reversed so the first gallery id per path wins (as `find` did).
    const galleryIdByPath = new Map(
      book.gallery
        .filter(
          (id) =>
            (book.assets[id]?.sourceRootId ?? options.sourceRootId) ===
            options.sourceRootId,
        ) // folder-change-keeps-the-photo: a changed file of this folder is never another folder's photo
        .map((id) => [book.assets[id]?.relativePath, id] as const)
        .reverse(),
    )
    for (const path of indexDiff.changedPaths) {
      const assetId = galleryIdByPath.get(path)
      if (priorityPaths.has(path) || assetId === undefined) {
        continue
      }
      priorityWithChanges.push({ assetId, relativePath: path })
    }
    const lazyPaths = remainingScannedPaths(
      scanned
        .filter(
          (entry) =>
            isAcceptedPhotoPath(entry.relativePath) &&
            !failedPaths.has(entry.relativePath),
        )
        .map((entry) => entry.relativePath),
      priorityWithChanges,
    )
    // New paths (not in gallery before list-enqueue) + non-priority remainder.
    const newPathSet = new Set(indexDiff.newPaths)
    const missingEntries = [
      ...indexDiff.newPaths.flatMap((path) => {
        if (!isAcceptedPhotoPath(path) || changedPathSet.has(path)) {
          return []
        }
        if (priorityPaths.has(path)) {
          return []
        }
        const entry = scannedByPath.get(path)
        return entry === undefined ? [] : [entry]
      }),
      ...lazyPaths.flatMap((path) => {
        // lazy paths come from the scan: only a new path is left out here
        const entry = scannedByPath.get(path)
        return newPathSet.has(path) || entry === undefined ? [] : [entry]
      }),
    ]
    const prioritizedRefs = priorityWithChanges
    const runLazy = options.runLazy !== false
    const total = prioritizedRefs.length + (runLazy ? missingEntries.length : 0)
    let completed = 0
    emitProgress({
      total: Math.max(total, 1),
      completed: 0,
      running: true,
      phase: 'priority',
    })

    const progressRaf = { id: null as number | null }
    const flushPriorityProgress = (): void => {
      if (progressRaf.id !== null) {
        cancelAnimationFrame(progressRaf.id)
        progressRaf.id = null
      }
      emitProgress({
        total: Math.max(total, 1),
        completed,
        running: true,
        phase: 'priority',
      })
    }
    const schedulePriorityProgress = (): void => {
      if (progressRaf.id !== null) {
        return
      }
      progressRaf.id = requestAnimationFrame(() => {
        progressRaf.id = null
        if (!isCancelled()) {
          emitProgress({
            total: Math.max(total, 1),
            completed,
            running: true,
            phase: 'priority',
          })
        }
      })
    }

    await mapWithConcurrency(
      prioritizedRefs,
      IMPORT_BODY_READ_CAP,
      async (ref) => {
        if (isCancelled()) {
          return
        }
        await verifyRef(options.sourceRootId, source, ref, scannedByPath)
        completed += 1
        schedulePriorityProgress()
        if (completed % IMPORT_BODY_READ_CAP === 0) {
          await yieldForPaint()
        }
      },
    )
    if (isCancelled()) {
      if (progressRaf.id !== null) {
        cancelAnimationFrame(progressRaf.id)
        progressRaf.id = null
      }
      emitProgress(null)
      return
    }
    flushPriorityProgress()
    // The verify above only re-attaches files: the book's photos the manifest
    // had no size for (its size patches of a read's last seconds, lost to a
    // reload) read it from the file, placed first (after the used-in-book
    // verify, so it never slows that phase; the lazy read below measures its
    // own paths: reload-finishes-each-photo). Then the photos whose head was
    // never read (a read a reload cut short, a list read back without dates)
    // get their date taken and camera, in the background, slice by slice
    // (interrupted-import-dates).
    void restoreMissingPixelSizes(isCancelled, missingEntries)
      .then(() => readMissingDates(options.sourceRootId, isCancelled))
      .catch(() => undefined)

    const loadOthers = options.loadOtherBookAssets
    if (isCancelled()) {
      emitProgress(null)
      return
    }
    if (loadOthers === undefined && (!runLazy || missingEntries.length === 0)) {
      emitProgress(null)
      await readOver()
      return
    }

    const directory = options.directory
    const lazy = (async () => {
      let lazyEntries = missingEntries
      if (loadOthers !== undefined) {
        const verifiedPaths = new Set(
          prioritizedRefs.map((ref) => ref.relativePath),
        )
        // A task boundary: the caller awaiting this call (and its busy gate)
        // settles before the first other-book read.
        await yieldForPaint()
        const others = await loadOthers(isCancelled)
        if (stopped()) {
          return
        }
        // Same order as when other books ran in the priority phase: after
        // every open-book ref, first path wins.
        const otherRefs = planRescanPriority({
          openBook: book,
          sourceRootId: options.sourceRootId,
          visibleSpreadId: null,
          otherBookAssets: others,
        }).filter((ref) => !verifiedPaths.has(ref.relativePath))
        await mapWithConcurrency(
          otherRefs,
          IMPORT_BODY_READ_CAP,
          async (ref) => {
            if (isCancelled()) {
              return
            }
            await verifyRef(options.sourceRootId, source, ref, scannedByPath)
            completed += 1
          },
        )
        if (stopped()) {
          return
        }
        const otherPaths = new Set(otherRefs.map((ref) => ref.relativePath))
        lazyEntries = missingEntries.filter(
          (entry) => !otherPaths.has(entry.relativePath),
        )
      }
      if (!runLazy || lazyEntries.length === 0) {
        emitProgress(null)
        await readOver()
        return
      }
      const lazyStart = completed
      emitProgress({
        total: Math.max(total, 1),
        completed: Math.min(total, lazyStart),
        running: true,
        phase: 'lazy',
      })
      if (directory !== undefined) {
        await importScannedEntriesInBatches(directory, lazyEntries, {
          sourceRootId: options.sourceRootId,
          libraryBacked: true,
          listAlreadyEnqueued: true,
          isCancelled,
          onProgress: (progress) => {
            if (isCancelled()) {
              return
            }
            if (progress === null) {
              emitProgress(null)
              return
            }
            emitProgress({
              total: Math.max(total, 1),
              completed: Math.min(total, lazyStart + progress.completed),
              running: progress.running,
              phase: 'lazy',
            })
          },
          onErrors: () => undefined,
        })
        if (!stopped()) {
          emitProgress(null)
          await readOver()
        }
        return
      }
      // No directory: leave idle placeholders (no body/hash warm).
      emitProgress(null)
    })()
    const lazyRun: Promise<void> = lazy.finally(() => {
      if (activeRun === lazyRun) {
        activeRun = null
      }
    })
    activeRun = lazyRun
  })()

  activeRun = run
  try {
    await run
  } finally {
    if (activeRun === run) {
      activeRun = null
    }
  }
}

/**
 * On-demand rescan of the open book's photo folder: the full run, the lazy
 * import of what is new included. `false` when no granted folder is bound.
 */
export async function rescanPhotoFolderNow(): Promise<boolean> {
  const sourceRootId = boundSourceRootId
  if (sourceRootId === null || photoAccessPhase !== 'idle') {
    return false
  }
  const bookId = bookKey()
  const recalled = await recallSourceRootHandle(sourceRootId)
  if (!recalled.ok) {
    return false
  }
  const directory = recalled.value as FileSystemDirectoryHandle
  // a check while a cut-short read goes on is that read (it ends it, once)
  const binding = await getBookPhotoRoot(bookId)
  // another book open meanwhile: the left book's folder is not read into it
  if (bookKey() !== bookId) {
    return false
  }
  const reading =
    binding.ok &&
    binding.value.sourceRootId === sourceRootId &&
    !getBookStoreSnapshot().importRunning
      ? binding.value.reading
      : undefined
  await startFolderRescan({
    sourceRootId,
    directory,
    visibleSpreadId: getActiveSpreadId(),
    loadOtherBookAssets: (isCancelled) =>
      collectOtherBookAssets(sourceRootId, isCancelled),
    runLazy: true,
    ...(reading === undefined ? {} : { reading }),
  })
  await activeRun
  return true
}

export async function awaitFolderRescanForTests(): Promise<void> {
  if (activeRun !== null) {
    await activeRun
  }
}

const FOLDER_IMPORT_BATCH_SIZE = IMPORT_BODY_READ_CAP

/** Counts the folder reads that took the book's photos over (see {@link supersedeFolderReads}). */
let folderReadEpoch = 0

/**
 * A new folder read takes the book's photos over (Change photo folder…, a
 * made book's folder): every batched read begun before stops at its next
 * batch and leaves the import flag to the new one. The result is true once a
 * later read has taken over from this one.
 */
export function supersedeFolderReads(): () => boolean {
  folderReadEpoch += 1
  const epoch = folderReadEpoch
  return () => folderReadEpoch !== epoch
}

/**
 * Who a batched read writes for, taken at its start. `lost()` is true once
 * another book is open (importPhotoFiles writes into whichever book is open
 * when a batch runs) or a newer folder read owns the book's photos and the
 * import flag.
 */
function batchedReadOwner(): {
  lost: () => boolean
  superseded: () => boolean
  /** The read's book is still the open one. */
  bookOpen: () => boolean
} {
  const startBookId = bookKey()
  const startReadEpoch = folderReadEpoch
  const superseded = (): boolean => folderReadEpoch !== startReadEpoch
  const bookOpen = (): boolean => bookKey() === startBookId
  return {
    lost: () => !bookOpen() || superseded(),
    superseded,
    bookOpen,
  }
}

/**
 * A read a newer folder read took over, once it stopped: the rows of its
 * folder that Change photo folder… could not clear (still queued for the
 * next frame, or added by a batch in flight) leave the tray too, placed ones
 * stay. Its folder is no longer the book's: they would show as missing. Only
 * while the read's book is open: another book (a copy has the same folder id)
 * keeps its photos.
 */
async function dropTakenOverRead(
  owner: ReturnType<typeof batchedReadOwner>,
  sourceRootId: string,
): Promise<void> {
  await awaitPendingGalleryFlush(yieldForPaint)
  if (owner.bookOpen() && boundSourceRootId !== sourceRootId) {
    clearGalleryAssetsForRoot(sourceRootId)
  }
}

/**
 * A batched read that stopped short (or was taken over in its last batch).
 * Its progress clears unless a newer read took over: that one's progress is
 * on show now.
 */
async function endStoppedRead(
  owner: ReturnType<typeof batchedReadOwner>,
  options: FolderImportBatchOptions,
): Promise<void> {
  if (owner.superseded()) {
    await dropTakenOverRead(owner, options.sourceRootId)
    return
  }
  options.onProgress(null)
}

export interface FolderImportBatchOptions {
  sourceRootId: string
  libraryBacked?: boolean
  /** Placeholders already enqueued from the cheap scan. */
  listAlreadyEnqueued?: boolean
  onProgress: (progress: ImportProgress | null) => void
  onErrors: (errors: readonly ImportFileError[]) => void
  /** After the first batch yields — e.g. persist photo-root IDB early. */
  onFirstBatchYielded?: () => void | Promise<void>
  /** Checked before every batch; true stops the import (no further batch). */
  isCancelled?: () => boolean
  /** Batches of the same folder read already read before this call (a read in portions); the read-hold seam counts on from it. */
  batchOffset?: number
  /**
   * More entries of the same read as a walk hands them over: called each time the entries so far are read, `null`
   * once there are no more. The read stays one run (one set-up of its indexes, one import flag) over the whole walk.
   */
  more?: () => Promise<readonly ScannedEntry[] | null>
}

function toImportResult(result: {
  imported: number
  skipped: number
  errors: readonly ImportFileError[]
}): ImportPhotoResult {
  return {
    imported: result.imported,
    skipped: result.skipped,
    errors: [...result.errors],
  }
}

/**
 * Import already-resolved Files in one progressive `importPhotoFiles` call
 * (used when the caller already has a File list, e.g. e2e input seam).
 */
export async function importFilesInBatches(
  files: readonly File[],
  options: FolderImportBatchOptions,
): Promise<ImportPhotoResult> {
  if (files.length === 0) {
    return { imported: 0, errors: [], skipped: 0 }
  }
  const result = await runChromeImport(files, {
    source: 'folder',
    sourceRootId: options.sourceRootId,
    ...(options.libraryBacked !== undefined
      ? { libraryBacked: options.libraryBacked }
      : {}),
    ...(options.listAlreadyEnqueued === true
      ? { listAlreadyEnqueued: true }
      : {}),
    onProgress: options.onProgress,
    onErrors: options.onErrors,
  })
  await yieldForPaint()
  await options.onFirstBatchYielded?.()
  return toImportResult(result)
}

function batchOffsetOf(options: FolderImportBatchOptions): number {
  return options.batchOffset ?? 0
}

/**
 * The Files of one batch, in its order: the File the walk found while it
 * still reads, else the path resolved again (changed since the walk: the
 * file as it is now; gone: left out), as when the read resolved every path.
 */
async function batchFiles(
  directory: AssetDirectoryHandle | FileSystemDirectoryHandle,
  slice: readonly ScannedEntry[],
): Promise<File[]> {
  // the walked Files are probed off the page, the batch's at once (`readableOffMain`)
  const walked = slice.flatMap((entry) =>
    entry.file === undefined ? [] : [{ entry, file: entry.file }],
  )
  const readable = await readableOffMain(walked.map(({ file }) => file))
  // each entry's walked File, if it still reads
  const stillReads = new Map(
    walked
      .filter((_, i) => readable[i] === true)
      .map(({ entry, file }) => [entry, file]),
  )
  // the slice is one capped batch: its lookups run side by side, the Files keep its order
  const found = await Promise.all(
    slice.map(async (entry) => {
      const file = stillReads.get(entry)
      if (file !== undefined) {
        return fileWithRelativePath(file, entry.relativePath)
      }
      return resolveRelativeFile(directory, entry.relativePath)
    }),
  )
  return found.filter((file): file is File => file !== null)
}

/**
 * Resolve + import per capped batch so progressive decode starts before the
 * whole tree is materialized as File handles.
 */
export async function importScannedEntriesInBatches(
  directory: AssetDirectoryHandle | FileSystemDirectoryHandle,
  entries: readonly ScannedEntry[],
  options: FolderImportBatchOptions,
): Promise<ImportPhotoResult> {
  const more = options.more
  if (entries.length === 0 && more === undefined) {
    return { imported: 0, errors: [], skipped: 0 }
  }
  const owner = batchedReadOwner()
  const shouldStop = (): boolean =>
    owner.lost() || options.isCancelled?.() === true
  // every entry of the read so far: grows as `more` hands the walk's next entries over
  const queue: ScannedEntry[] = [...entries]
  let moreToCome = more !== undefined
  /** Take the walk's next entries once those so far are read; false once the walk has none left. */
  const takeMore = async (): Promise<boolean> => {
    const next = moreToCome ? await (more?.() ?? null) : null
    if (next === null) {
      moreToCome = false
      return false
    }
    // an empty hand-over is taken too: the loop finds nothing new to read and asks again
    queue.push(...next)
    // The rows the walk listed for them are still queued for a frame: they land in the gallery first, so the
    // read's index (built once) takes them in as appended rows and each file finds its own row, not a new one.
    await awaitPendingGalleryFlush(yieldForPaint)
    return true
  }
  options.onProgress({
    total: queue.length,
    completed: 0,
    errors: [],
    running: true,
  })
  // Hold importRunning for the whole multi-wave import so list-first
  // placeholders are not treated as missing between importPhotoFiles calls.
  setImportRunning(true, queue.length)
  let imported = 0
  let skipped = 0
  const errors: ImportFileError[] = []
  let awaitPriorHashes = true
  let resolvedAny = false
  let firstBatchYielded = false
  let hookFailed: { error: unknown } | null = null
  let interrupted = false
  // One set of path and duplicate indexes for the whole read, not per batch.
  const readIndex = createImportReadIndex()
  // a wheel or a scroll of the page holds the next batch until it is quiet: the person's scroll goes first
  const pace = pageGesturePace()
  try {
    let offset = 0
    let batch = 0
    for (;;) {
      if (offset >= queue.length) {
        // what was handed over is read: take what the walk found meanwhile, in the same run
        // (a read stopped meanwhile stops at the next batch's check)
        if (!(await takeMore())) {
          break
        }
        continue
      }
      await readHold(batchOffsetOf(options) + batch)
      if (pace.held()) {
        await pace.calm()
      }
      batch += 1
      const start = offset
      const slice = queue.slice(start, start + FOLDER_IMPORT_BATCH_SIZE)
      // a batch cut short by the end of what was handed over: the next starts where it ends
      offset = start + slice.length
      const total = queue.length
      const files = await batchFiles(directory, slice)
      if (shouldStop()) {
        interrupted = true
        break
      }
      options.onProgress({
        total,
        completed: offset,
        errors: [...errors],
        running: true,
      })
      if (files.length > 0) {
        resolvedAny = true
        const result = await runChromeImport(files, {
          ...folderReadOf(options),
          manageImportRunning: false,
          readIndex,
          awaitPriorHashes,
          onProgress: batchProgress(options.onProgress, errors, {
            start,
            total,
            last: () => offset >= queue.length && !moreToCome,
          }),
          onErrors: (batchErrors) => {
            errors.push(...batchErrors)
            options.onErrors(batchErrors)
          },
        })
        imported += result.imported
        skipped += result.skipped
        awaitPriorHashes = false
      }
      await yieldForPaint()
      if (!firstBatchYielded) {
        firstBatchYielded = true
        // A failing side hook must not strand the remaining list-first
        // placeholders (they would read as missing once importRunning drops).
        try {
          await options.onFirstBatchYielded?.()
        } catch (error) {
          hookFailed = { error }
        }
      }
    }
  } finally {
    readIndex.dispose()
    // Another book's store owns its own importRunning flag; a newer read owns this one's.
    if (!owner.lost()) {
      setImportRunning(false)
    }
  }
  if (interrupted || owner.superseded()) {
    await endStoppedRead(owner, options)
    return { imported, skipped, errors: [...errors] }
  }
  if (hookFailed !== null) {
    options.onProgress(null)
    throw hookFailed.error
  }
  if (!resolvedAny) {
    options.onProgress(null)
    return { imported: 0, errors: [], skipped: 0 }
  }
  reportReadEnd(options.onProgress, queue.length, errors)
  return { imported, skipped, errors: [...errors] }
}

/** What every batch of a folder read tells its chrome import: the folder, and how the list was made. */
function folderReadOf(options: FolderImportBatchOptions): {
  source: 'folder'
  sourceRootId: string
  libraryBacked?: boolean
  listAlreadyEnqueued?: true
} {
  return {
    source: 'folder',
    sourceRootId: options.sourceRootId,
    ...(options.libraryBacked !== undefined
      ? { libraryBacked: options.libraryBacked }
      : {}),
    ...(options.listAlreadyEnqueued === true
      ? { listAlreadyEnqueued: true }
      : {}),
  }
}

/**
 * One batch's progress as the whole read's: its count goes on from the batch's `start`; its end clears the line
 * only when it is the read's `last` batch.
 */
function batchProgress(
  onProgress: FolderImportBatchOptions['onProgress'],
  errors: readonly ImportFileError[],
  batch: { start: number; total: number; last: () => boolean },
): (progress: ImportProgress | null) => void {
  return (progress) => {
    if (progress === null) {
      if (batch.last()) {
        onProgress(null)
      }
      return
    }
    onProgress({
      total: batch.total,
      completed: Math.min(
        batch.total,
        batch.start + Math.max(progress.completed, 1),
      ),
      errors: [...errors, ...progress.errors],
      running: true,
    })
  }
}

/** A read that went to its end: progress clears, or stays up with the files that failed. */
function reportReadEnd(
  onProgress: FolderImportBatchOptions['onProgress'],
  total: number,
  errors: readonly ImportFileError[],
): void {
  if (errors.length === 0) {
    onProgress(null)
    return
  }
  onProgress({
    total,
    completed: total,
    errors: [...errors],
    running: false,
  })
}
