import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isImportablePhotoPath, type ScannedEntry } from '../../assets'
import type { PortionHooks } from '../../assets/scanClient'
import type { Book } from '../../core'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'
import { createFakeBrowserDirectory } from '../../project/fsa/browserDirectory.test-helpers'
import type { StorageResult } from '../../project/types'
import { createImportFileError } from '../../photo/assetPool'
import { getEditorStatus, setEditorStatus } from '../editorStatus'
import {
  awaitPendingGalleryFlush,
  dispatchBookOp,
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
  type AssetSessionMeta,
} from '../bookStore'
import type { ImportProgress } from '../importPhotos'
import * as importBodyReads from '../importBodyReads'
import * as resolveModule from '../../assets/resolveRelativeFile'
import { IMPORT_BODY_READ_CAP } from '../importBodyReads'
import {
  getImportProgress,
  resetImportProgressForTests,
  setImportProgress,
  subscribeImportProgress,
} from '../importProgressStore'
import {
  getImportErrors,
  resetImportErrorsStoreForTests,
} from '../importErrorsStore'
import { getRegisteredAssetSource } from '../assetSourceRegistry'
import {
  getFolderRescanProgress,
  setFolderRescanProgressForTests,
} from '../photoRootSession'
import {
  changePhotoFolder,
  checkForNewPhotos,
  importFolderIntoBook,
  folderSkippedStatusText,
  makeBookFromFiles,
  makeBookFromFolder,
} from './bookFromFolder'
import {
  beginMaking,
  clearMaking,
  getMakingSnapshot,
  subscribeMaking,
} from './makingStore'

const io = vi.hoisted(() => ({
  scan: vi.fn<() => Promise<unknown>>(),
  /** The making's walk (`scanRootInPortions`); by default `scan`'s list as one portion. */
  walk: vi.fn<(hooks: PortionHooks) => Promise<unknown>>(),
  titles: [] as string[],
  create: vi.fn<(title?: string, options?: unknown) => Promise<unknown>>(),
  bind: vi.fn<(options: unknown) => Promise<{ sourceRootId: string }>>(),
  persist: vi.fn<() => Promise<boolean>>(),
  clearForReplace: vi.fn<() => Promise<void>>(),
  /** A batched read begun (`importScannedEntriesInBatches`): its set-up, once per call. */
  read: vi.fn<(dir: unknown, entries: unknown, o: unknown) => void>(),
  /** Each list a batched read reads: the call's entries, then each hand-over of its `more` (see `readAsOneRun`). */
  importEntries:
    vi.fn<(dir: unknown, entries: unknown, o: unknown) => Promise<unknown>>(),
  importFiles: vi.fn<(files: unknown, o: unknown) => Promise<unknown>>(),
  rescan: vi.fn<() => Promise<boolean>>(),
  regrantSame: vi.fn<(dir: unknown) => Promise<boolean>>(),
  hasPhotoFolder: false,
  listFails: false,
  persistIndex: vi.fn<() => Promise<void>>(),
  registerBound: vi.fn<(id: string, dir: unknown) => void>(),
  endRead: vi.fn<(bookId: string, rootId?: string) => Promise<void>>(),
  remove: vi.fn<(bookId: string) => Promise<unknown>>(),
  sources: [] as { options: unknown; scanRoot: () => Promise<unknown> }[],
  /** Runs as the library's book list is read. */
  onList: vi.fn<() => void>(),
}))

vi.mock('../../assets', async (original) => ({
  ...(await original<typeof import('../../assets')>()),
  createFsaAssetSource: (options: unknown) => {
    const source = {
      options,
      scanRoot: io.scan,
      scanRootInPortions: (_id: string, hooks: PortionHooks) => io.walk(hooks),
    }
    io.sources.push(source)
    return source
  },
}))

vi.mock('../../project/session/sourceRootEntryIndex', () => ({
  persistScannedEntryIndex: io.persistIndex,
}))

vi.mock('../projectSession', async (original) => ({
  ...(await original<typeof import('../projectSession')>()),
  isLibraryBacked: () => true,
  listLibraryBooks: () => {
    io.onList()
    return Promise.resolve({
      ok: !io.listFails,
      code: 'corrupted',
      value: io.titles.map((title, index) => ({
        id: `b${String(index)}`,
        title,
      })),
    })
  },
  createBookInLibrary: io.create,
  deleteBookInLibrary: io.remove,
}))

vi.mock('../photoRootSession', async (original) => ({
  ...(await original<typeof import('../photoRootSession')>()),
  bindPhotoFolder: io.bind,
  persistBoundPhotoFolder: io.persist,
  registerBoundPhotoFolderSource: io.registerBound,
  clearBoundPhotoFolderForReplace: io.clearForReplace,
  importScannedEntriesInBatches: readAsOneRun,
  importFilesInBatches: io.importFiles,
  rescanPhotoFolderNow: io.rescan,
  regrantSamePhotoFolder: io.regrantSame,
  endUnfinishedRead: io.endRead,
  getPhotoRootSessionSnapshot: () => ({
    photoAccessPhase: 'idle',
    photoFolderLabel: io.hasPhotoFolder ? 'Old' : null,
    hasPhotoFolder: io.hasPhotoFolder,
  }),
}))

type ReadError = ImportProgress['errors'][number]

interface ReadResult {
  imported: number
  skipped: number
  errors: ReadError[]
}

interface ReadOptions {
  more?: () => Promise<readonly ScannedEntry[] | null>
  onProgress: (progress: ImportProgress | null) => void
}

/**
 * The batched read as the module under test sees it: one call is one read (`io.read`, its set-up). Its entries,
 * then each list its `more` hands over, are read in turn by `io.importEntries`, each with the batches before it
 * as its `batchOffset` and its progress told on from the lists before it, as the one run does.
 */
async function readAsOneRun(
  dir: unknown,
  list: readonly ScannedEntry[],
  options: ReadOptions,
): Promise<ReadResult> {
  io.read(dir, list, options)
  const { more, ...rest } = options
  if (more === undefined) {
    return io.importEntries(dir, list, options) as Promise<ReadResult>
  }
  const sum: ReadResult = { imported: 0, skipped: 0, errors: [] }
  let done = 0
  let batches = 0
  for (
    let handed: readonly ScannedEntry[] | null = list;
    handed !== null;
    handed = await more()
  ) {
    const portion = handed
    if (portion.length === 0) {
      continue
    }
    const before = done
    const errorsBefore = [...sum.errors]
    const at = (completed: number): ImportProgress => ({
      total: before + portion.length,
      completed,
      errors: errorsBefore,
      running: true,
    })
    options.onProgress(at(before))
    const result = (await io.importEntries(dir, portion, {
      ...rest,
      batchOffset: batches,
      onProgress: (progress: ImportProgress | null) => {
        if (progress !== null) {
          options.onProgress({
            ...at(before + progress.completed),
            errors: [...errorsBefore, ...progress.errors],
          })
        }
      },
    })) as ReadResult
    done += portion.length
    batches += Math.ceil(portion.length / IMPORT_BODY_READ_CAP)
    sum.imported += result.imported
    sum.skipped += result.skipped
    sum.errors.push(...result.errors)
    options.onProgress({ ...at(done), errors: [...sum.errors] })
  }
  options.onProgress(null)
  return sum
}

function folder(name: string): FileSystemDirectoryHandle {
  return { kind: 'directory', name } as FileSystemDirectoryHandle
}

function entries(...paths: string[]): ScannedEntry[] {
  return paths.map((relativePath) => ({
    relativePath,
    byteSize: 1,
    mtimeMs: 1,
  }))
}

function scanFinds(...paths: string[]): void {
  io.scan.mockResolvedValue({ ok: true, value: entries(...paths) })
}

function expectNothingWritten(): void {
  expect(io.create).not.toHaveBeenCalled()
  expect(io.bind).not.toHaveBeenCalled()
  expect(io.persist).not.toHaveBeenCalled()
  expect(io.persistIndex).not.toHaveBeenCalled()
}

/** `scan`'s answer handed over as a portioned walk: the first photo, then the list as one portion. */
async function walkOfScan(hooks: PortionHooks): Promise<unknown> {
  const scanned = (await io.scan()) as
    { ok: true; value: ScannedEntry[] } | { ok: false; code: string }
  if (!scanned.ok) {
    return scanned
  }
  if (scanned.value.some((e) => isImportablePhotoPath(e.relativePath))) {
    await hooks.onFirst?.()
  }
  if (scanned.value.length > 0) {
    hooks.onPortion?.(scanned.value)
  }
  return { ok: true, value: undefined }
}

beforeEach(() => {
  io.walk.mockImplementation(walkOfScan)
  io.titles = []
  io.sources = []
  io.hasPhotoFolder = false
  io.listFails = false
  io.create.mockImplementation((title?: string) => {
    io.titles.push(title ?? '')
    const created: StorageResult<Book> = {
      ok: true,
      value: makeBook({ title: title ?? '' }),
    }
    return Promise.resolve(created)
  })
  io.bind.mockResolvedValue({ sourceRootId: 'root-new' })
  io.persist.mockResolvedValue(true)
  io.endRead.mockResolvedValue(undefined)
  io.remove.mockResolvedValue({ ok: true, value: undefined })
  io.clearForReplace.mockResolvedValue(undefined)
  io.regrantSame.mockResolvedValue(false)
  io.persistIndex.mockResolvedValue(undefined)
  io.importEntries.mockResolvedValue({ imported: 1, skipped: 0, errors: [] })
  io.importFiles.mockResolvedValue({ imported: 1, skipped: 0, errors: [] })
})

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  resetBookStore()
  resetImportErrorsStoreForTests()
  setEditorStatus('')
})

describe('makeBookFromFolder', () => {
  it('an empty folder is no-photos with no files and writes nothing', async () => {
    scanFinds()

    const result = await makeBookFromFolder(folder('Empty'))

    expect(result).toEqual({
      ok: false,
      reason: 'no-photos',
      folder: 'Empty',
      files: null,
    })
    expectNothingWritten()
  })

  it('a folder of only text files is no-photos', async () => {
    scanFinds('notes.txt', 'sub/readme.txt')

    const result = await makeBookFromFolder(folder('Docs'))

    expect(result).toEqual({
      ok: false,
      reason: 'no-photos',
      folder: 'Docs',
      files: { count: 2, heic: 0 },
    })
    expectNothingWritten()
  })

  it('counts 3 HEIC of 5 files and leaves hidden entries out', async () => {
    scanFinds('a.HEIC', 'b.heic', 'c.heif', 'd.txt', 'e.mov', '._a.jpg')

    const result = await makeBookFromFolder(folder('Phone'))

    expect(result).toEqual({
      ok: false,
      reason: 'no-photos',
      folder: 'Phone',
      files: { count: 5, heic: 3 },
    })
    expectNothingWritten()
  })

  it('makes an A5 portrait book titled after the folder and imports the walk', async () => {
    scanFinds('a.jpg', 'b.heic', 'notes.txt')

    const result = await makeBookFromFolder(folder('  Trip  '))

    expect(result).toMatchObject({ ok: true, book: { title: 'Trip' } })
    expect(io.create).toHaveBeenCalledWith('Trip', {
      trim: { widthMm: 148, heightMm: 210 },
    })
    expect(io.scan).toHaveBeenCalledOnce()
    expect(io.sources[0]?.options).toEqual({
      rootId: 'book-from-folder-scan',
      directory: folder('  Trip  '),
    })
    expect(io.bind).toHaveBeenCalledWith(
      expect.objectContaining({ replace: false, persist: false }),
    )
    expect(io.clearForReplace).not.toHaveBeenCalled()
    const imported = io.importEntries.mock.calls[0]?.[1] as ScannedEntry[]
    expect(imported.map((entry) => entry.relativePath).sort()).toEqual([
      'a.jpg',
      'b.heic',
    ])
    expect(io.persistIndex).toHaveBeenCalledWith(
      'root-new',
      entries('a.jpg', 'b.heic', 'notes.txt'),
    )
    expect(io.persist).toHaveBeenCalledOnce()
  })

  it('two books from Trip are Trip and Trip (2)', async () => {
    scanFinds('a.jpg')

    await makeBookFromFolder(folder('Trip'))
    await makeBookFromFolder(folder('Trip'))

    expect(io.titles).toEqual(['Trip', 'Trip (2)'])
  })

  it('keeps the folder name when the book list cannot be read', async () => {
    scanFinds('a.jpg')
    io.titles = ['Trip']
    io.listFails = true

    await makeBookFromFolder(folder('Trip'))

    expect(io.titles[1]).toBe('Trip')
  })

  it('counts past every taken number', async () => {
    scanFinds('a.jpg')
    io.titles = ['Trip', 'Trip (2)']

    await makeBookFromFolder(folder('Trip'))

    expect(io.titles[2]).toBe('Trip (3)')
  })

  it('takes the first free number, comparing trimmed and case-exact', async () => {
    scanFinds('a.jpg')
    io.titles = [' Trip ', 'Trip (3)', 'trip (2)']

    await makeBookFromFolder(folder('Trip'))
    await makeBookFromFolder(folder('trip'))

    expect(io.titles.slice(3)).toEqual(['Trip (2)', 'trip'])
  })

  it('says why when the library cannot create the book', async () => {
    scanFinds('a.jpg')
    io.create.mockResolvedValue({ ok: false, code: 'not-found' })

    const result = await makeBookFromFolder(folder('Trip'))

    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(io.bind).not.toHaveBeenCalled()
  })

  it('says why when the folder cannot be read', async () => {
    io.scan.mockResolvedValue({ ok: false, code: 'permission-required' })

    const result = await makeBookFromFolder(folder('Trip'))

    expect(result).toEqual({ ok: false, code: 'permission-required' })
    expectNothingWritten()
  })

  it('reports import errors in the editor status by default', async () => {
    scanFinds('a.jpg')
    io.importEntries.mockImplementation((_dir, _list, options) => {
      const { onErrors } = options as {
        onErrors: (errors: unknown[]) => void
      }
      onErrors([])
      onErrors([
        createImportFileError({
          name: 'a.jpg',
          reason: 'decode-failed',
          message: 'bad',
        }),
      ])
      return Promise.resolve({ imported: 0, skipped: 0, errors: [] })
    })

    await makeBookFromFolder(folder('Trip'))

    expect(getImportErrors()).toHaveLength(1)
    expect(getEditorStatus()).not.toBe('')
  })
})

interface LandingPhoto {
  id: string
  name: string
  capturedAt?: string
}

/** The import lands `photos` in the open book (gallery order as given). */
function importLands(
  photos: readonly LandingPhoto[],
  during: () => void = () => undefined,
): void {
  io.importEntries.mockImplementation((_dir, _list, options) => {
    const { onProgress } = options as {
      onProgress: (progress: ImportProgress) => void
    }
    const total = photos.length
    onProgress({ total, completed: 0, errors: [], running: true })
    during()
    onProgress({ total, completed: total, errors: [], running: false })
    const sessionMeta = new Map<string, AssetSessionMeta>()
    const assets: Book['assets'] = {}
    for (const photo of photos) {
      if (photo.capturedAt !== 'no record') {
        assets[photo.id] =
          photo.capturedAt === undefined ? {} : { capturedAt: photo.capturedAt }
      }
      sessionMeta.set(photo.id, {
        name: photo.name,
        correctedWidth: 150,
        correctedHeight: 100,
        orientation: 1,
        aspect: 1.5,
      })
    }
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        assets,
        gallery: photos.map((photo) => photo.id),
      },
      sessionMeta,
      importRunning: false,
      importExpectedCount: 0,
    })
    return Promise.resolve({ imported: total, skipped: 0, errors: [] })
  })
}

/** The open book's placed photos, spread by spread, frame by frame. */
function placedOrder(): string[] {
  return getBookStoreSnapshot().book.spreads.flatMap((spread) =>
    spread.frames.flatMap((frame) =>
      frame.assetId === undefined ? [] : [frame.assetId],
    ),
  )
}

describe('a new book starts empty', () => {
  it('the read photos land in the tray: no frame holds one, nothing to undo, no making', async () => {
    scanFinds('a.jpg', 'b.jpg', 'notes.txt')
    importLands([
      { id: 'a', name: 'a.jpg', capturedAt: '2024:05:02 09:00:00' },
      { id: 'b', name: 'b.jpg' },
    ])
    const making = vi.fn()
    const stop = subscribeMaking(making)
    const onImportProgress = vi.fn()

    const result = await makeBookFromFolder(folder('Trip'), {
      onImportProgress,
    })

    stop()
    expect(result.ok).toBe(true)
    expect(getBookStoreSnapshot().book.gallery).toEqual(['a', 'b'])
    expect(placedOrder()).toEqual([])
    expect(getHistorySnapshot()).toEqual(
      expect.objectContaining({ canUndo: false, canRedo: false }),
    )
    expect(making).not.toHaveBeenCalled()
    expect(getMakingSnapshot()).toBeNull()
    expect(onImportProgress).toHaveBeenCalledWith(
      expect.objectContaining({ completed: 2, total: 2 }),
    )
  })

  it('the tray’s reading line counts the read: the import progress lands in its store unless the caller hears it', async () => {
    scanFinds('a.jpg', 'b.jpg')
    const seen: (ImportProgress | null)[] = []
    const stop = subscribeImportProgress(() => {
      seen.push(getImportProgress())
    })
    importLands([
      { id: 'a', name: 'a.jpg' },
      { id: 'b', name: 'b.jpg' },
    ])

    await makeBookFromFolder(folder('Trip'))
    const heard = vi.fn()
    await makeBookFromFolder(folder('Trip'), { onImportProgress: heard })

    stop()
    expect(seen).toContainEqual(
      expect.objectContaining({ completed: 0, total: 2, running: true }),
    )
    expect(heard).toHaveBeenCalledWith(
      expect.objectContaining({ completed: 2, total: 2 }),
    )
    resetImportProgressForTests()
  })

  it('the files seam makes the book the same way: nothing placed, no making', async () => {
    const making = vi.fn()
    const stop = subscribeMaking(making)

    const result = await makeBookFromFiles('Trip', [
      new File(['x'], 'a.jpg'),
      new File(['x'], 'b.jpg'),
    ])

    stop()
    expect(result.ok).toBe(true)
    expect(io.importFiles).toHaveBeenCalledOnce()
    expect(placedOrder()).toEqual([])
    expect(making).not.toHaveBeenCalled()
  })

  it('binds the folder as a plain read before the first photo, and ends the mark when the read ends', async () => {
    scanFinds('a.jpg', 'b.jpg')
    let markedAtRead: unknown[] = []
    importLands(
      [
        { id: 'a', name: 'a.jpg' },
        { id: 'b', name: 'b.jpg' },
      ],
      () => {
        markedAtRead = io.persist.mock.calls.map((call) => [...call])
        expect(io.endRead).not.toHaveBeenCalled()
      },
    )

    const result = await makeBookFromFolder(folder('Trip'))

    expect(result.ok).toBe(true)
    expect(markedAtRead).toEqual([['root-new', folder('Trip'), 'folder']])
    expect(io.endRead).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      'root-new',
    )
    expect(placedOrder()).toEqual([])
  })

  it('a making that throws leaves nothing: the folder binding and the new book go', async () => {
    scanFinds('a.jpg')
    io.importEntries.mockRejectedValue(new Error('gone'))
    io.create.mockImplementation(() => {
      const made = makeBook({ title: 'Trip' })
      // the session opens the new book, as `createBookInLibrary` does
      resetBookStore({
        book: made,
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      return Promise.resolve({ ok: true, value: made })
    })

    await expect(makeBookFromFolder(folder('Trip'))).rejects.toThrow('gone')

    const made = getBookStoreSnapshot().book.id
    expect(io.clearForReplace).toHaveBeenCalledOnce()
    expect(io.remove).toHaveBeenCalledExactlyOnceWith(made)
    expect(io.endRead).not.toHaveBeenCalled()
  })

  it('a failed clean-up still says the making’s own error', async () => {
    scanFinds('a.jpg')
    io.importEntries.mockRejectedValue(new Error('gone'))
    io.remove.mockRejectedValue(new Error('locked'))

    await expect(makeBookFromFolder(folder('Trip'))).rejects.toThrow('gone')
  })
})

describe('a book switched while its folder is read', () => {
  /** Another book is open by the time the import returns. */
  function switchedDuringRead(): void {
    io.importEntries.mockImplementation(() => {
      resetBookStore({
        book: makeBook({ title: 'Other' }),
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      return Promise.resolve({ imported: 0, skipped: 0, errors: [] })
    })
  }

  it('keeps the folder read marked unfinished (the read stopped short)', async () => {
    scanFinds('a.jpg')
    switchedDuringRead()

    await changePhotoFolder(folder('Trip'))

    expect(io.endRead).not.toHaveBeenCalled()
  })

  it('a failed making leaves the other book’s folder alone and removes only the new book', async () => {
    scanFinds('a.jpg')
    let made = ''
    io.create.mockImplementation(() => {
      const book = makeBook({ title: 'Trip' })
      made = book.id
      return Promise.resolve({ ok: true, value: book })
    })
    io.importEntries.mockImplementation(() => {
      resetBookStore({
        book: { ...makeBook({ title: 'Other' }), id: 'other-book' },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      return Promise.reject(new Error('gone'))
    })

    await expect(makeBookFromFolder(folder('Trip'))).rejects.toThrow('gone')

    expect(io.clearForReplace).not.toHaveBeenCalled()
    expect(io.remove).toHaveBeenCalledExactlyOnceWith(made)
  })
})

describe('a new book left for another book', () => {
  afterEach(() => {
    clearMaking()
  })

  /** The other book, opened by the user: three unplaced photos and one placed by hand (a step to undo). */
  function openOther(): Book {
    resetBookStore({
      book: {
        ...makeBook({
          assets: { x: {}, y: {}, z: {} },
          gallery: ['x', 'y', 'z'],
          spreads: [
            makeSpread({
              id: 'other-spread',
              frames: [
                makeFrame({ id: 'f1' }),
                makeFrame({ id: 'f2' }),
                makeFrame({ id: 'f3' }),
              ],
            }),
          ],
        }),
        id: 'other-book',
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    dispatchBookOp({
      type: 'place',
      spreadId: 'other-spread',
      frameId: 'f1',
      assetId: 'x',
    })
    return getBookStoreSnapshot().book
  }

  /** The other book is as the user left it, and its own Undo takes their step back. */
  function expectOtherUntouched(other: Book | undefined): void {
    expect(other).toBeDefined()
    expect(getBookStoreSnapshot().book).toBe(other)
    expect(getHistorySnapshot()).toEqual(
      expect.objectContaining({ canUndo: true }),
    )
    undoBook()
    expect(placedOrder()).toEqual([])
  }

  it('opened while the photos are read: the other book is unchanged and the read stays marked', async () => {
    scanFinds('a.jpg', 'b.jpg')
    const made = makeBook({ title: 'Trip' })
    io.create.mockImplementation(() => {
      // the session opens the new book, as `createBookInLibrary` does
      resetBookStore({
        book: made,
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      return Promise.resolve({ ok: true, value: made })
    })
    const opened: { other?: Book } = {}
    io.importEntries.mockImplementation(() => {
      opened.other = openOther()
      return Promise.resolve({ imported: 0, skipped: 0, errors: [] })
    })

    const result = await makeBookFromFolder(folder('Trip'))

    expect(result).toEqual({ ok: true, book: made })
    expect(getMakingSnapshot()).toBeNull()
    // the made book stays marked as an unfinished read: opening it again reads on (and places nothing)
    expect(io.persist).toHaveBeenCalledExactlyOnceWith(
      'root-new',
      folder('Trip'),
      'folder',
    )
    expect(io.endRead).not.toHaveBeenCalled()
    expect(io.remove).not.toHaveBeenCalled()
    expectOtherUntouched(opened.other)
  })

  it('opened while the folder is walked: nothing is made', async () => {
    const opened: { other?: Book } = {}
    io.scan.mockImplementation(() => {
      opened.other = openOther()
      return Promise.resolve({ ok: true, value: entries('a.jpg') })
    })

    const result = await makeBookFromFolder(folder('Trip'))

    expect(result).toEqual({ ok: false, reason: 'left' })
    expectNothingWritten()
    expect(getMakingSnapshot()).toBeNull()
    expectOtherUntouched(opened.other)
  })

  it('opened while the library’s books are listed: nothing is made', async () => {
    scanFinds('a.jpg')
    io.onList.mockImplementationOnce(() => {
      openOther()
    })

    expect(await makeBookFromFolder(folder('Trip'))).toEqual({
      ok: false,
      reason: 'left',
    })
    expect(io.create).not.toHaveBeenCalled()
  })

  it('a making begun in the book opened since (the sample’s) is left alone', async () => {
    scanFinds('a.jpg')
    io.importEntries.mockImplementation(() => {
      openOther()
      beginMaking(5)
      return Promise.resolve({ imported: 0, skipped: 0, errors: [] })
    })

    await makeBookFromFolder(folder('Trip'))

    expect(getMakingSnapshot()).toEqual(
      expect.objectContaining({ phase: 'reading', read: 0, total: 5 }),
    )
  })

  it('a left making that throws leaves the making of the book opened since', async () => {
    scanFinds('a.jpg')
    io.importEntries.mockImplementation(() => {
      openOther()
      beginMaking(5)
      return Promise.reject(new Error('gone'))
    })

    await expect(makeBookFromFolder(folder('Trip'))).rejects.toThrow('gone')

    expect(getMakingSnapshot()).toEqual(
      expect.objectContaining({ phase: 'reading', total: 5 }),
    )
  })

  it('a chosen folder left while it is walked says nothing in the other book', async () => {
    io.scan.mockImplementation(() => {
      openOther()
      return Promise.resolve({ ok: false, code: 'not-found' })
    })

    await changePhotoFolder(folder('Trip'))

    expect(getEditorStatus()).toBe('')
    expect(io.persistIndex).not.toHaveBeenCalled()
  })

  it('a chosen folder left while it is bound binds nothing to the other book', async () => {
    io.bind.mockImplementation(() => {
      openOther()
      return Promise.resolve({ sourceRootId: 'root-new' })
    })

    await changePhotoFolder(folder('Trip'))

    expect(io.persist).not.toHaveBeenCalled()
  })

  it('a chosen folder left while its list paints reads no photo into the other book', async () => {
    scanFinds('a.jpg')
    io.persistIndex.mockImplementation(() => {
      // the user's click lands in the paint the read yields to
      setTimeout(() => {
        openOther()
      }, 0)
      return Promise.resolve()
    })

    await changePhotoFolder(folder('Trip'))

    expect(io.importEntries).not.toHaveBeenCalled()
  })

  it('a chosen folder left before its list lands imports nothing into the other book', async () => {
    scanFinds('a.jpg')
    const opened: { other?: Book } = {}
    io.persistIndex.mockImplementation(() => {
      opened.other = openOther()
      return Promise.resolve()
    })

    await changePhotoFolder(folder('Trip'))

    expect(io.importEntries).not.toHaveBeenCalled()
    expect(io.endRead).not.toHaveBeenCalled()
    expectOtherUntouched(opened.other)
  })
})

/** A walk the test drives: its first photo, its portions and its end, each when the test says. */
function drivenWalk() {
  let hooks: PortionHooks = {}
  let end: (result: unknown) => void = () => undefined
  io.walk.mockImplementation((given) => {
    hooks = given
    return new Promise((resolve) => {
      end = resolve
    })
  })
  let held = false
  return {
    first: () => {
      void Promise.resolve(hooks.onFirst?.()).then(() => {
        held = false
      })
      held = true
    },
    /** The walk still waits at its first photo (the caller has not let it go on). */
    held: () => held,
    portion: (...paths: string[]) => hooks.onPortion?.(entries(...paths)),
    end: (result: unknown = { ok: true, value: undefined }) => {
      end(result)
    },
  }
}

describe('a book made at the folder’s first photo', () => {
  afterEach(() => {
    resetImportProgressForTests()
  })

  it('a walk that never ends after its first photo has the book made and open', async () => {
    const walk = drivenWalk()
    const made = vi.fn()
    const onBookOpened = vi.fn()

    void makeBookFromFolder(folder('Trip'), { onBookOpened }).then(made)
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    expect(onBookOpened).not.toHaveBeenCalled()
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')

    await vi.waitFor(() => {
      expect(io.create).toHaveBeenCalledWith('Trip', expect.anything())
      expect(io.importEntries).toHaveBeenCalledWith(
        expect.anything(),
        entries('a.jpg'),
        expect.anything(),
      )
    })
    expect(made).not.toHaveBeenCalled()
    expect(onBookOpened).toHaveBeenCalledOnce()
    expect(io.endRead).not.toHaveBeenCalled()
    expect(getImportProgress()).toEqual(
      expect.objectContaining({ running: true, completed: 1, total: 1 }),
    )
    expect(getBookStoreSnapshot().importRunning).toBe(true)
  })

  it('reads the portions as they come: the photo count only rises, the read ends with the walk', async () => {
    const walk = drivenWalk()
    const seen: (ImportProgress | null)[] = []
    const stop = subscribeImportProgress(() => {
      seen.push(getImportProgress())
    })
    io.importEntries.mockImplementation((_dir, list, options) => {
      const read = (list as ScannedEntry[]).length
      const { onProgress } = options as {
        onProgress: (p: ImportProgress | null) => void
      }
      onProgress({ total: read, completed: 0, errors: [], running: true })
      onProgress({ total: read, completed: read, errors: [], running: true })
      onProgress(null)
      return Promise.resolve({ imported: read, skipped: 0, errors: [] })
    })

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg', 'b.jpg', 'notes.txt')
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledTimes(1)
    })
    walk.portion('c.jpg')
    walk.end()
    const made = await result

    stop()
    expect(made.ok).toBe(true)
    expect(io.importEntries.mock.calls.map((call) => call[1])).toEqual([
      entries('a.jpg', 'b.jpg'),
      entries('c.jpg'),
    ])
    const counts = seen.filter((p) => p !== null)
    const totals = counts.map((p) => p.total)
    expect(totals).toEqual([...totals].sort((a, b) => a - b))
    expect(Math.max(...totals)).toBe(3)
    expect(counts.at(-1)).toEqual(
      expect.objectContaining({ completed: 3, total: 3 }),
    )
    // a portion's end is not the read's: the line goes once, at the end
    expect(seen.filter((p) => p === null)).toHaveLength(1)
    expect(seen.at(-1)).toBeNull()
    expect(io.persistIndex).toHaveBeenCalledWith(
      'root-new',
      entries('a.jpg', 'b.jpg', 'notes.txt', 'c.jpg'),
    )
    expect(io.endRead).toHaveBeenCalledTimes(1)
    expect(getBookStoreSnapshot().importRunning).toBe(false)
    expect(getEditorStatus()).toBe('1 non-image file skipped')
  })

  it('portions that come one by one, each after the last is read: the read is still set up once and counts its batches on', async () => {
    const walk = drivenWalk()
    const photos = (from: number, count: number) =>
      Array.from({ length: count }, (_, i) => `p${String(from + i)}.jpg`)

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    const portions = [
      photos(0, 17),
      ['notes.txt'],
      photos(17, 16),
      photos(33, 1),
    ]
    let read = 0
    for (const portion of portions) {
      walk.portion(...portion)
      if (portion.some(isImportablePhotoPath)) {
        read += 1
        await vi.waitFor(() => {
          expect(io.importEntries).toHaveBeenCalledTimes(read)
        })
      }
    }
    walk.end()
    await result

    // one set-up for the whole walk, not one per portion
    expect(io.read).toHaveBeenCalledOnce()
    const runs = io.importEntries.mock.calls
    expect(runs.map((call) => (call[1] as ScannedEntry[]).length)).toEqual([
      17, 16, 1,
    ])
    // 17 photos are two batches of 16, 16 one: each hand-over's batches count on (the read-hold seam)
    expect(
      runs.map((call) => (call[2] as { batchOffset?: number }).batchOffset),
    ).toEqual([0, 2, 3])
  })

  it('a big portion is listed a slice at a time: every photo of it is read, in walk order', async () => {
    const walk = drivenWalk()
    const photos = Array.from({ length: 900 }, (_, i) => `p${String(i)}.jpg`)

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion(...photos)
    walk.end()
    await result

    expect(io.importEntries).toHaveBeenCalledOnce()
    expect(io.importEntries.mock.calls[0]?.[1]).toEqual(entries(...photos))
  })

  it('the first slice of a big portion is listed before the read yields, the rest after', async () => {
    const walk = drivenWalk()
    const macrotask = () =>
      new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    const listed = () =>
      awaitPendingGalleryFlush(() => Promise.resolve()).then(
        () => getBookStoreSnapshot().book.gallery.length,
      )

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledOnce()
    })
    // the read waits for the walk's next portion
    await macrotask()
    await macrotask()
    const before = await listed()
    walk.portion(...Array.from({ length: 900 }, (_, i) => `p${String(i)}.jpg`))
    // what the gallery holds in the paint the read yields to after its first slice
    const atFirstYield: { count?: number; told?: number } = {}
    const toldBefore = getBookStoreSnapshot().importExpectedCount
    setTimeout(() => {
      // a slice tells no count of its own: the read's count is the walk's
      atFirstYield.told = getBookStoreSnapshot().importExpectedCount
      void listed().then((count) => {
        atFirstYield.count = count
      })
    }, 0)
    walk.end()
    await result

    expect(atFirstYield.count).toBe(before + 400)
    expect(atFirstYield.told).toBe(toldBefore)
    expect(await listed()).toBe(before + 900)
  })

  it('a book opened between two slices of a big portion reads none of it', async () => {
    const walk = drivenWalk()
    const macrotask = () =>
      new Promise((resolve) => {
        setTimeout(resolve, 0)
      })

    void makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledOnce()
    })
    // the read waits for the walk's next portion
    await macrotask()
    await macrotask()
    walk.portion(...Array.from({ length: 900 }, (_, i) => `p${String(i)}.jpg`))
    // the first slice is listed at once; the user's click lands in the paint the read yields to after it
    setTimeout(() => {
      resetBookStore({
        book: { ...makeBook(), id: 'other-book' },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    }, 0)
    await macrotask()
    await macrotask()
    await macrotask()

    expect(io.importEntries).toHaveBeenCalledOnce()
    expect(getBookStoreSnapshot().book.gallery).toEqual([])
  })

  it('a book opened between two slices of a big portion leaves the walk: the portions after are not looked up', async () => {
    const walk = drivenWalk()
    const lookups = vi.spyOn(importBodyReads, 'withWalkedFiles')
    const macrotask = () =>
      new Promise((resolve) => {
        setTimeout(resolve, 0)
      })

    void makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledOnce()
    })
    await macrotask()
    await macrotask()
    walk.portion(...Array.from({ length: 900 }, (_, i) => `p${String(i)}.jpg`))
    setTimeout(() => {
      resetBookStore({
        book: { ...makeBook(), id: 'other-book' },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    }, 0)
    await macrotask()
    await macrotask()
    await macrotask()
    walk.portion('z.jpg')
    const last = lookups.mock.calls.at(-1)
    expect(last?.[2](entries('z.jpg')[0] as never)).toBe(false)
    walk.end()
    lookups.mockRestore()
  })

  it('a portion of whole slices tells its count after its last slice, with no paint after it', async () => {
    const walk = drivenWalk()
    const macrotask = () =>
      new Promise((resolve) => {
        setTimeout(resolve, 0)
      })

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledOnce()
    })
    await macrotask()
    await macrotask()
    const toldBefore = getBookStoreSnapshot().importExpectedCount
    walk.portion(...Array.from({ length: 800 }, (_, i) => `p${String(i)}.jpg`))
    // the paint after the first slice, then the task after the second slice
    const told: number[] = []
    setTimeout(() => {
      told.push(getBookStoreSnapshot().importExpectedCount)
      setTimeout(() => {
        told.push(getBookStoreSnapshot().importExpectedCount)
      }, 0)
    }, 0)
    await macrotask()
    await macrotask()
    walk.end()
    await result

    expect(told).toEqual([toldBefore, toldBefore + 800])
  })

  it('the portions walked while the read is busy are read in one run: the read is set up once per run, not per portion, and counts its batches on', async () => {
    const walk = drivenWalk()
    const photos = (from: number, count: number) =>
      Array.from({ length: count }, (_, i) => `p${String(from + i)}.jpg`)
    let release: () => void = () => undefined
    io.importEntries.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => {
            resolve({ imported: 17, skipped: 0, errors: [] })
          }
        }),
    )

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion(...photos(0, 17))
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledTimes(1)
    })
    // four portions come while the first run reads
    walk.portion('notes.txt')
    walk.portion(...photos(17, 16))
    walk.portion(...photos(33, 1))
    walk.portion(...photos(34, 2))
    walk.end()
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
    release()
    await result

    expect(io.read).toHaveBeenCalledOnce()
    const runs = io.importEntries.mock.calls
    expect(runs.map((call) => (call[1] as ScannedEntry[]).length)).toEqual([
      17, 19,
    ])
    // 17 photos are two batches of 16: the second run's batches count on from them (the read-hold seam)
    expect(
      runs.map((call) => (call[2] as { batchOffset?: number }).batchOffset),
    ).toEqual([0, 2])
  })

  it('the read takes each photo’s File, looked up in the folder as its portion comes (the walk hands names only)', async () => {
    const walk = drivenWalk()
    const trip = createFakeBrowserDirectory({ name: 'Trip' })
    trip.writeFile('a.jpg', new Uint8Array([1, 2, 3]))
    trip.writeFile('notes.txt', new Uint8Array([4]))

    const result = makeBookFromFolder(trip)
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    // names, sizes and times only; gone.jpg is no longer in the folder
    walk.portion('a.jpg', 'gone.jpg', 'notes.txt')
    walk.end()
    await result

    const read = io.importEntries.mock.calls[0]?.[1] as ScannedEntry[]
    expect(read.map((entry) => entry.relativePath)).toEqual([
      'a.jpg',
      'gone.jpg',
    ])
    expect(read[0]?.file?.size).toBe(3)
    // a file that cannot be looked up now is left to the read (it resolves the path itself)
    expect(read[1]?.file).toBeUndefined()
    // the index keeps names, sizes and times: no File in it
    const kept = io.persistIndex.mock.calls[0] as unknown[] | undefined
    expect(kept?.[1]).toEqual(entries('a.jpg', 'gone.jpg', 'notes.txt'))
  })

  it('a portion whose Files cannot be looked up is read as walked, and the portions after it still come', async () => {
    const walk = drivenWalk()
    const lookups = vi
      .spyOn(importBodyReads, 'withWalkedFiles')
      .mockRejectedValueOnce(new Error('folder gone'))

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')
    walk.portion('b.jpg')
    walk.end()
    const made = await result

    expect(made.ok).toBe(true)
    expect(
      io.importEntries.mock.calls.flatMap((call) => call[1] as ScannedEntry[]),
    ).toEqual(entries('a.jpg', 'b.jpg'))
    expect(io.persistIndex).toHaveBeenCalledOnce()
    lookups.mockRestore()
  })

  it('another book opened while the folder is walked: the Files of the portions after are not looked up', async () => {
    const walk = drivenWalk()
    const lookups = vi.spyOn(importBodyReads, 'withWalkedFiles')
    const resolve = vi.spyOn(resolveModule, 'resolveRelativeFile')
    io.create.mockImplementation(() => {
      const made = { ...makeBook({ title: 'Trip' }), id: 'made-book' }
      resetBookStore({
        book: made,
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      return Promise.resolve({ ok: true, value: made })
    })
    let read!: (value: unknown) => void
    io.importEntries.mockReturnValueOnce(
      new Promise((resolve) => {
        read = resolve
      }),
    )

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledTimes(1)
    })
    resetBookStore({
      book: { ...makeBook(), id: 'other-book' },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    walk.portion('b.jpg')
    read({ imported: 1, skipped: 0, errors: [] })
    // the read asks for b.jpg, finds the book gone and leaves the walk
    await vi.waitFor(() => {
      expect(lookups.mock.calls[1]?.[2](entries('b.jpg')[0] as never)).toBe(
        false,
      )
    })
    walk.portion('c.jpg')
    walk.end()
    await result

    // the portion after the book left is handed over with nothing looked up
    const looked = resolve.mock.calls.map((call) => call[1])
    expect(looked).toEqual(['a.jpg', 'b.jpg'])
    expect(io.importEntries).toHaveBeenCalledTimes(1)
    lookups.mockRestore()
    resolve.mockRestore()
  })

  it('another book opened while a portion is read: the making is over then, not once the walk ends', async () => {
    const walk = drivenWalk()
    let read!: (value: unknown) => void
    io.importEntries.mockReturnValueOnce(
      new Promise((resolve) => {
        read = resolve
      }),
    )
    const made = vi.fn()

    void makeBookFromFolder(folder('Trip')).then(made)
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledTimes(1)
    })
    resetBookStore({
      book: { ...makeBook(), id: 'other-book' },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    walk.portion('b.jpg')
    read({ imported: 1, skipped: 0, errors: [] })

    // the walk has not ended
    await vi.waitFor(() => {
      expect(made).toHaveBeenCalled()
    })
    expect(io.persistIndex).not.toHaveBeenCalled()
  })

  it('a read with failed files says so, not that files were skipped', async () => {
    const walk = drivenWalk()
    io.importEntries.mockResolvedValue({
      imported: 0,
      skipped: 0,
      errors: [
        createImportFileError({
          name: 'a.jpg',
          reason: 'decode-failed',
          message: 'bad',
        }),
      ],
    })

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg', 'notes.txt')
    walk.end()
    await result

    expect(getEditorStatus()).not.toBe('1 non-image file skipped')
  })

  it('a walk that fails after the book opened keeps what was read and the read’s mark', async () => {
    const walk = drivenWalk()

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledTimes(1)
    })
    walk.end({ ok: false, code: 'corrupted' })
    const made = await result

    expect(made.ok).toBe(true)
    expect(getEditorStatus()).toBe('Could not read photo folder')
    expect(getImportProgress()).toBeNull()
    expect(io.endRead).not.toHaveBeenCalled()
    expect(io.persistIndex).not.toHaveBeenCalled()
    expect(io.remove).not.toHaveBeenCalled()
    expect(getBookStoreSnapshot().importRunning).toBe(false)
  })

  it('another book opened while the folder is walked: the later portions land nowhere', async () => {
    const walk = drivenWalk()
    const opened = (book: Book) => {
      resetBookStore({
        book,
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    }
    io.create.mockImplementation(() => {
      const made = { ...makeBook({ title: 'Trip' }), id: 'made-book' }
      opened(made)
      return Promise.resolve({ ok: true, value: made })
    })

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledTimes(1)
    })
    opened({ ...makeBook(), id: 'other-book' })
    walk.portion('b.jpg')
    walk.end()
    await result

    expect(io.importEntries).toHaveBeenCalledTimes(1)
    expect(getBookStoreSnapshot().book.gallery).toEqual([])
    expect(io.persistIndex).not.toHaveBeenCalled()
    expect(io.endRead).not.toHaveBeenCalled()
  })

  it('a walk that ends without a photo writes nothing, whatever came before', async () => {
    const walk = drivenWalk()

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.portion('notes.txt', '.hidden.jpg', 'IMG.HEIC')
    walk.end()

    expect(await result).toEqual({
      ok: false,
      reason: 'no-photos',
      folder: 'Trip',
      files: { count: 2, heic: 1 },
    })
    expectNothingWritten()
  })

  it('a walk that fails before its first photo says why and writes nothing', async () => {
    const walk = drivenWalk()

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.end({ ok: false, code: 'permission-required' })

    expect(await result).toEqual({ ok: false, code: 'permission-required' })
    expectNothingWritten()
  })

  it('the walk waits at its first photo while the book is made, and a portion handed later is read before the walk ends', async () => {
    const walk = drivenWalk()
    let create!: (value: unknown) => void
    io.create.mockReturnValue(
      new Promise((resolve) => {
        create = resolve
      }),
    )

    void makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    await vi.waitFor(() => {
      expect(io.create).toHaveBeenCalled()
    })
    await Promise.resolve()
    expect(walk.held()).toBe(true)
    create({ ok: true, value: makeBook({ title: 'Trip' }) })
    await vi.waitFor(() => {
      expect(walk.held()).toBe(false)
    })
    await vi.waitFor(() => {
      expect(io.bind).toHaveBeenCalled()
    })
    await new Promise((resolve) => {
      setTimeout(resolve, 20)
    })
    walk.portion('a.jpg')

    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledWith(
        expect.anything(),
        entries('a.jpg'),
        expect.objectContaining({
          sourceRootId: 'root-new',
          listAlreadyEnqueued: true,
        }),
      )
    })
    // the portion's photos stand in the tray as it is read
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(1)
  })

  it('a book the library refuses lets the walk go on (it ends heard by nobody)', async () => {
    const walk = drivenWalk()
    io.create.mockResolvedValue({ ok: false, code: 'quota-exceeded' })

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()

    expect(await result).toEqual({ ok: false, code: 'quota-exceeded' })
    await vi.waitFor(() => {
      expect(walk.held()).toBe(false)
    })
  })

  it('the count carries the errors so far and each portion’s own read on from where the last ended', async () => {
    const walk = drivenWalk()
    const seen: ImportProgress[] = []
    const stop = subscribeImportProgress(() => {
      const p = getImportProgress()
      if (p !== null) seen.push(p)
    })
    const badA = createImportFileError({
      name: 'a.jpg',
      reason: 'decode-failed',
      message: 'bad',
    })
    const badC = createImportFileError({
      name: 'c.jpg',
      reason: 'decode-failed',
      message: 'bad',
    })
    const reads: ((value: unknown) => void)[] = []
    io.importEntries.mockImplementation((_dir, _list, options) => {
      const { onProgress } = options as {
        onProgress: (p: ImportProgress | null) => void
      }
      if (reads.length === 1) {
        onProgress({
          total: 1,
          completed: 1,
          errors: [badC],
          running: true,
        })
      }
      return new Promise((resolve) => {
        reads.push(resolve)
      })
    })

    void makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    expect(seen).toEqual([])
    walk.first()
    walk.portion('a.jpg', 'b.jpg')
    await vi.waitFor(() => {
      expect(reads).toHaveLength(1)
    })
    // the read begins at nothing read, its total the photos found so far
    expect(seen[0]).toEqual({
      total: 1,
      completed: 0,
      errors: [],
      running: true,
    })
    reads[0]?.({ imported: 1, skipped: 0, errors: [badA] })
    await vi.waitFor(() => {
      expect(seen.at(-1)).toEqual(
        expect.objectContaining({ completed: 2, total: 2 }),
      )
    })
    walk.portion('c.jpg', 'd.jpg')
    await vi.waitFor(() => {
      expect(reads).toHaveLength(2)
    })
    stop()

    const during = seen.slice(-2)
    expect(during[0]).toEqual({
      total: 4,
      completed: 2,
      errors: [badA],
      running: true,
    })
    expect(during[1]).toEqual({
      total: 4,
      completed: 3,
      errors: [badA, badC],
      running: true,
    })
  })

  it('the files skipped in each portion and by each read add up in the status', async () => {
    const walk = drivenWalk()
    io.importEntries.mockResolvedValue({ imported: 1, skipped: 1, errors: [] })

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg', 'b.jpg', 'notes.txt')
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledTimes(1)
    })
    walk.portion('c.jpg', 'x.txt')
    walk.end()
    await result

    expect(getEditorStatus()).toBe('4 non-image files skipped')
  })

  const otherLine = { total: 3, completed: 1, errors: [], running: true }
  for (const { put, want, left } of [
    { put: () => undefined, want: null, left: 'its own line goes' },
    {
      put: () => {
        setImportProgress(otherLine)
      },
      want: otherLine,
      left: 'the other book’s line stays',
    },
  ]) {
    it(`another book opened while a portion is read: the read stops there and ${left}`, async () => {
      const walk = drivenWalk()
      let read!: (value: unknown) => void
      io.importEntries.mockReturnValue(
        new Promise((resolve) => {
          read = resolve
        }),
      )

      const result = makeBookFromFolder(folder('Trip'))
      await vi.waitFor(() => {
        expect(io.walk).toHaveBeenCalled()
      })
      walk.first()
      walk.portion('a.jpg')
      await vi.waitFor(() => {
        expect(io.importEntries).toHaveBeenCalledTimes(1)
      })
      expect(getImportProgress()).not.toBeNull()
      resetBookStore({
        book: { ...makeBook(), id: 'other-book' },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      put()
      read({ imported: 1, skipped: 0, errors: [] })
      walk.end()
      await result

      expect(getBookStoreSnapshot().importRunning).toBe(false)
      expect(getImportProgress()).toBe(want)
    })
  }

  it('another book opened after the last portion and before the walk ends: no index is kept for it', async () => {
    const walk = drivenWalk()

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().importRunning).toBe(true)
    })
    resetBookStore({
      book: { ...makeBook(), id: 'other-book' },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    walk.end()
    await result

    expect(io.persistIndex).not.toHaveBeenCalled()
  })

  it('another book opened while the index is kept: its reading line is left as it is', async () => {
    const walk = drivenWalk()
    // the other book's own read and its line
    const theirs = { total: 3, completed: 0, errors: [], running: true }
    io.persistIndex.mockImplementation(() => {
      resetBookStore({
        book: { ...makeBook(), id: 'other-book' },
        sessionMeta: new Map(),
        importRunning: true,
        importExpectedCount: 3,
      })
      setImportProgress(theirs)
      return Promise.resolve()
    })

    const result = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(io.walk).toHaveBeenCalled()
    })
    walk.first()
    walk.portion('a.jpg')
    await vi.waitFor(() => {
      expect(io.importEntries).toHaveBeenCalledTimes(1)
    })
    walk.end()
    await result

    expect(getBookStoreSnapshot().importRunning).toBe(true)
    expect(getImportProgress()).toBe(theirs)
    expect(io.endRead).not.toHaveBeenCalled()
  })
})

describe('makeBookFromFiles', () => {
  it('is no-photos for text files only', async () => {
    const result = await makeBookFromFiles('Docs', [
      new File(['x'], 'notes.txt'),
    ])

    expect(result).toEqual({
      ok: false,
      reason: 'no-photos',
      folder: 'Docs',
      files: { count: 1, heic: 0 },
    })
    expectNothingWritten()
  })

  it('makes the book and imports the files as given', async () => {
    // one photo among other files is enough
    const files = [
      new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
      new File(['x'], 'notes.txt', { type: 'text/plain' }),
    ]

    const result = await makeBookFromFiles('Trip', files)

    expect(result).toMatchObject({ ok: true, book: { title: 'Trip' } })
    expect(io.scan).not.toHaveBeenCalled()
    expect(io.importFiles).toHaveBeenCalledWith(
      files,
      expect.objectContaining({ sourceRootId: 'root-new' }),
    )
    const bound = io.bind.mock.calls[0]?.[0] as {
      directory: FileSystemDirectoryHandle
    }
    expect(bound.directory.name).toBe('Trip')
  })
})

describe('checkForNewPhotos', () => {
  it('resolves with the number of photos the rescan added', async () => {
    const book = makeBook()
    resetBookStore({
      book: { ...book, gallery: ['old'] },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    io.rescan.mockImplementation(() => {
      const current = getBookStoreSnapshot().book
      resetBookStore({
        book: { ...current, gallery: ['old', 'new-1', 'new-2'] },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      return Promise.resolve(true)
    })

    await expect(checkForNewPhotos()).resolves.toBe(2)
  })

  it('is 0 when the book has no readable folder', async () => {
    io.rescan.mockImplementation(() => {
      const current = getBookStoreSnapshot().book
      resetBookStore({
        book: { ...current, gallery: [...current.gallery, 'stray'] },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      return Promise.resolve(false)
    })

    await expect(checkForNewPhotos()).resolves.toBe(0)
  })
})

describe('importFolderIntoBook', () => {
  const started = { total: 1, completed: 0, errors: [], running: true }

  it('paints Importing first on a replace, then reports the scan size', async () => {
    io.hasPhotoFolder = true
    scanFinds('a.jpg', 'b.png', 'notes.txt')
    const onImportProgress = vi.fn()
    const busy: boolean[] = []
    let duringFlush: { running: boolean; expected: number } | null = null

    await changePhotoFolder(folder('New'), {
      onImportProgress,
      setBusy: (next) => busy.push(next),
      flush: (paint) => {
        paint()
        const { importRunning, importExpectedCount } = getBookStoreSnapshot()
        duringFlush = { running: importRunning, expected: importExpectedCount }
      },
    })

    expect(duringFlush).toEqual({ running: true, expected: 1 })
    expect(onImportProgress.mock.calls).toEqual([
      [started],
      [started],
      [{ total: 2, completed: 0, errors: [], running: true }],
    ])
    expect(busy).toEqual([true, false])
  })

  it('paints Importing without a flush hook too', async () => {
    io.hasPhotoFolder = true
    scanFinds('a.jpg')
    const onImportProgress = vi.fn()

    await changePhotoFolder(folder('New'), { onImportProgress })

    expect(onImportProgress).toHaveBeenCalledTimes(3)
  })

  it('a first folder starts without the early Importing paint', async () => {
    scanFinds('a.jpg')
    const flush = vi.fn()

    await changePhotoFolder(folder('First'), { flush })

    expect(flush).not.toHaveBeenCalled()
  })

  it('an empty file list replaces without the early paint', async () => {
    const flush = vi.fn()

    await importFolderIntoBook(folder('Files'), [], true, { flush })

    expect(flush).not.toHaveBeenCalled()
    expect(io.clearForReplace).toHaveBeenCalledOnce()
  })

  it('a replace by files paints their count', async () => {
    const onImportProgress = vi.fn()
    const files = ['a', 'b', 'c'].map((name) => new File(['x'], `${name}.jpg`))

    await importFolderIntoBook(folder('Files'), files, true, {
      onImportProgress,
    })

    expect(onImportProgress).toHaveBeenNthCalledWith(1, {
      ...started,
      total: 3,
    })
    expect(getBookStoreSnapshot().importExpectedCount).toBe(3)
  })

  it('stops the running rescan, registers the folder and lists it first', async () => {
    setFolderRescanProgressForTests({
      total: 4,
      completed: 1,
      running: true,
      phase: 'lazy',
    })
    scanFinds('a.jpg', 'b.jpg')
    io.importEntries.mockImplementation(() => {
      // the binding, marked as an unfinished read, is written before a photo is read
      expect(io.persist).toHaveBeenCalledExactlyOnceWith(
        'root-new',
        folder('Trip'),
        'folder',
      )
      expect(io.registerBound).toHaveBeenCalledWith(
        'root-new',
        expect.anything(),
      )
      expect(io.endRead).not.toHaveBeenCalled()
      return Promise.resolve({ imported: 2, skipped: 0, errors: [] })
    })

    await changePhotoFolder(folder('Trip'))

    expect(getFolderRescanProgress()).toBeNull()
    expect(io.bind).toHaveBeenCalledWith(
      expect.objectContaining({ registerSource: false }),
    )
    expect(io.sources.map((source) => source.options)).toEqual([
      { rootId: 'root-new', directory: folder('Trip') },
      { rootId: 'root-new', directory: folder('Trip') },
    ])
    expect(getRegisteredAssetSource('root-new')).toBe(io.sources[1])
    expect(getBookStoreSnapshot().importRunning).toBe(true)
    expect(io.persist).toHaveBeenCalledOnce()
    // the read is over: the mark goes
    expect(io.endRead).toHaveBeenCalledExactlyOnceWith(
      getBookStoreSnapshot().book.id,
      'root-new',
    )
  })

  it('says the folder could not be read and clears progress', async () => {
    io.scan.mockResolvedValue({ ok: false, code: 'corrupted' })
    const onImportProgress = vi.fn()

    await changePhotoFolder(folder('Gone'), { onImportProgress })

    expect(onImportProgress).toHaveBeenLastCalledWith(null)
    expect(getEditorStatus()).toBe('Could not read photo folder')
    expect(io.importEntries).not.toHaveBeenCalled()
  })

  it('an empty error report leaves the status alone', async () => {
    scanFinds('a.jpg')
    setEditorStatus('before')
    io.importEntries.mockImplementation((_dir, _list, options) => {
      ;(options as { onErrors: (errors: unknown[]) => void }).onErrors([])
      return Promise.resolve({ imported: 1, skipped: 0, errors: [] })
    })

    await changePhotoFolder(folder('Trip'))

    expect(getEditorStatus()).toBe('before')
    expect(getImportErrors()).toHaveLength(0)
  })
})

describe('changePhotoFolder', () => {
  it('replaces the bound folder without asking', async () => {
    const confirm = vi.fn(() => true)
    vi.stubGlobal('confirm', confirm)
    io.hasPhotoFolder = true
    scanFinds('a.jpg')

    await changePhotoFolder(folder('New'))

    expect(confirm).not.toHaveBeenCalled()
    expect(io.regrantSame).toHaveBeenCalledWith(folder('New'))
    expect(io.clearForReplace).toHaveBeenCalledOnce()
    expect(io.importEntries).toHaveBeenCalledOnce()
  })

  it('the book’s own folder picked again reads again: no clear, no import', async () => {
    io.hasPhotoFolder = true
    io.regrantSame.mockResolvedValue(true)
    scanFinds('a.jpg')

    await changePhotoFolder(folder('Trip'))

    expect(io.clearForReplace).not.toHaveBeenCalled()
    expect(io.bind).not.toHaveBeenCalled()
    expect(io.importEntries).not.toHaveBeenCalled()
  })

  it('binds a first folder without a replace', async () => {
    scanFinds('a.jpg')

    await changePhotoFolder(folder('First'))

    expect(io.clearForReplace).not.toHaveBeenCalled()
    expect(io.importEntries).toHaveBeenCalledOnce()
  })
})

describe('folderSkippedStatusText', () => {
  it('formats folder skip summaries for the status line (not toast copy)', () => {
    expect(folderSkippedStatusText(1)).toBe('1 non-image file skipped')
    expect(folderSkippedStatusText(3)).toBe('3 non-image files skipped')
    expect(folderSkippedStatusText(2)).not.toMatch(/toast/i)
  })
})
