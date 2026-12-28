import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ScannedEntry } from '../../assets'
import type { Book } from '../../core'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'
import type { StorageResult } from '../../project/types'
import { createImportFileError } from '../../photo/assetPool'
import { getEditorStatus, setEditorStatus } from '../editorStatus'
import {
  applyBookOpWithoutHistory,
  dispatchBookOp,
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  subscribeBookStore,
  undoBook,
  type AssetSessionMeta,
} from '../bookStore'
import { resetPendingHashesForTests, trackHashJob } from '../pendingHashes'
import type { ImportProgress } from '../importPhotos'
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
  placeResumedMaking,
} from './bookFromFolder'
import {
  beginMaking,
  clearMaking,
  getMakingSnapshot,
  skipMaking,
  subscribeMaking,
} from './makingStore'

const io = vi.hoisted(() => ({
  scan: vi.fn<() => Promise<unknown>>(),
  titles: [] as string[],
  create: vi.fn<(title?: string, options?: unknown) => Promise<unknown>>(),
  bind: vi.fn<(options: unknown) => Promise<{ sourceRootId: string }>>(),
  persist: vi.fn<() => Promise<boolean>>(),
  clearForReplace: vi.fn<() => Promise<void>>(),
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
    const source = { options, scanRoot: io.scan }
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
  importScannedEntriesInBatches: io.importEntries,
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

beforeEach(() => {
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

describe('the making of a new book', () => {
  afterEach(() => {
    clearMaking()
  })

  it('a dated folder lands in date order, whatever the names say', async () => {
    scanFinds('a.jpg', 'b.jpg', 'c.jpg')
    importLands([
      { id: 'a', name: 'a.jpg', capturedAt: '2024:05:02 09:00:00' },
      { id: 'b', name: 'b.jpg', capturedAt: '2024-05-03T09:00:00' },
      { id: 'c', name: 'c.jpg', capturedAt: '2024:05:01 09:00:00' },
    ])

    await makeBookFromFolder(folder('Trip'))

    expect(placedOrder()).toEqual(['c', 'a', 'b'])
    expect(getMakingSnapshot()?.ids).toEqual(['c', 'a', 'b'])
  })

  it('a folder with no date lands in name order (numeric, any case)', async () => {
    scanFinds('img10.jpg', 'img2.jpg', 'IMG1.jpg')
    importLands([
      { id: 'ten', name: 'img10.jpg' },
      { id: 'two', name: 'img2.jpg' },
      { id: 'one', name: 'IMG1.jpg' },
    ])

    await makeBookFromFolder(folder('Trip'))

    expect(placedOrder()).toEqual(['one', 'two', 'ten'])
  })

  it('undated photos land after the dated ones, by name', async () => {
    scanFinds('z.jpg', 'b.jpg', 'c.jpg', 'a.jpg')
    importLands([
      { id: 'z', name: 'z.jpg' },
      { id: 'b', name: 'b.jpg', capturedAt: '2024:05:02 09:00:00' },
      { id: 'c', name: 'c.jpg', capturedAt: 'no record' },
      { id: 'a', name: 'a.jpg', capturedAt: '2023:01:01 09:00:00' },
    ])

    await makeBookFromFolder(folder('Trip'))

    expect(getMakingSnapshot()?.ids).toEqual(['a', 'b', 'c', 'z'])
    // `c` has no asset record: the fill leaves it out.
    expect(placedOrder()).toEqual(['a', 'b', 'z'])
  })

  it('photos taken at the same time land by name', async () => {
    scanFinds('b.jpg', 'a.jpg', 'c.jpg')
    importLands([
      { id: 'b', name: 'b.jpg', capturedAt: '2024:05:02 09:00:00' },
      { id: 'c', name: 'c.jpg', capturedAt: '2024:05:01 09:00:00' },
      { id: 'a', name: 'a.jpg', capturedAt: '2024:05:02 09:00:00' },
    ])

    await makeBookFromFolder(folder('Trip'))

    expect(placedOrder()).toEqual(['c', 'a', 'b'])
  })

  it('the files seam starts reading at the files count', async () => {
    const seen: number[] = []
    const stop = subscribeMaking(() => {
      seen.push(getMakingSnapshot()?.total ?? -1)
    })

    await makeBookFromFiles('Trip', [
      new File(['x'], 'a.jpg'),
      new File(['x'], 'b.jpg'),
    ])

    stop()
    expect(seen[0]).toBe(2)
    expect(getMakingSnapshot()?.phase).toBe('done')
  })

  it('a folder read held after a batch: the making counts the whole folder and every photo read so far', async () => {
    // polka-fling-during-import: the walk's provisional progress cut the making to one file; a show that began
    // then kept one cell, and the tray's reading strip one photo, for the whole read
    scanFinds('a.jpg', 'b.jpg', 'c.jpg', 'd.jpg')
    const totals: number[] = []
    const stop = subscribeMaking(() => {
      const making = getMakingSnapshot()
      if (making?.phase === 'reading') totals.push(making.total)
    })
    let release: () => void = () => undefined
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    let atHold: { read: number; total: number; inStore: number } | null = null
    io.importEntries.mockImplementation(async (_dir, _entries, o) => {
      const { onProgress } = o as {
        onProgress: (progress: ImportProgress | null) => void
      }
      onProgress({ total: 4, completed: 2, errors: [], running: true })
      const making = getMakingSnapshot()
      atHold = {
        read: making?.read ?? -1,
        total: making?.total ?? -1,
        inStore: getBookStoreSnapshot().book.gallery.length,
      }
      await held
      return { imported: 4, skipped: 0, errors: [] }
    })

    const made = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(atHold).not.toBeNull()
    })
    release()
    await made
    stop()

    expect(atHold).toEqual({ read: 2, total: 4, inStore: 4 })
    expect(totals.length).toBeGreaterThan(1)
    expect(new Set(totals)).toEqual(new Set([4]))
  })

  it('the fill is one change with nothing to undo', async () => {
    scanFinds('a.jpg', 'b.jpg')
    importLands([
      { id: 'a', name: 'a.jpg' },
      { id: 'b', name: 'b.jpg' },
    ])
    const books: Book[] = []
    const stop = subscribeBookStore(() => {
      const { book } = getBookStoreSnapshot()
      if (books.at(-1) !== book) {
        books.push(book)
      }
    })

    await makeBookFromFolder(folder('Trip'))

    stop()
    const filled = books.filter((book) =>
      book.spreads.some((spread) =>
        spread.frames.some((frame) => frame.assetId !== undefined),
      ),
    )
    expect(filled).toHaveLength(1)
    expect(placedOrder()).toEqual(['a', 'b'])
    expect(getHistorySnapshot()).toEqual(
      expect.objectContaining({ canUndo: false, canRedo: false }),
    )
  })

  it('goes reading → sorting → placing → done, read reaching total', async () => {
    scanFinds('a.jpg', 'b.jpg', 'notes.txt')
    importLands([
      { id: 'a', name: 'a.jpg' },
      { id: 'b', name: 'b.jpg' },
    ])
    const seen: string[] = []
    const stop = subscribeMaking(() => {
      const making = getMakingSnapshot()
      if (making !== null) {
        seen.push(
          `${making.phase} ${String(making.read)}/${String(making.total)}`,
        )
      }
    })
    const onImportProgress = vi.fn()

    await makeBookFromFolder(folder('Trip'), { onImportProgress })

    stop()
    // never a provisional 0/1 between the folder's count and its photos' (polka-fling-during-import)
    expect(seen).toEqual([
      'reading 0/3',
      'reading 0/2',
      'reading 2/2',
      'sorting 2/2',
      'placing 2/2',
      'done 2/2',
    ])
    expect(onImportProgress).toHaveBeenCalledWith(
      expect.objectContaining({ completed: 2, total: 2 }),
    )
  })

  it('Skip while reading does not stop it: the book is still filled', async () => {
    scanFinds('a.jpg', 'b.jpg')
    importLands(
      [
        { id: 'b', name: 'b.jpg' },
        { id: 'a', name: 'a.jpg' },
      ],
      skipMaking,
    )

    await makeBookFromFolder(folder('Trip'))

    expect(getMakingSnapshot()).toMatchObject({
      phase: 'done',
      read: 2,
      total: 2,
      skipped: true,
    })
    expect(placedOrder()).toEqual(['a', 'b'])
  })

  it('an import that throws forgets the making', async () => {
    scanFinds('a.jpg')
    io.importEntries.mockRejectedValue(new Error('gone'))

    await expect(makeBookFromFolder(folder('Trip'))).rejects.toThrow('gone')

    expect(getMakingSnapshot()).toBeNull()
  })

  it('binds the folder as a making before the first photo, and ends the mark once the photos are placed', async () => {
    scanFinds('a.jpg', 'b.jpg')
    let placedAtEnd: string[] = []
    io.endRead.mockImplementation(() => {
      placedAtEnd = placedOrder()
      return Promise.resolve()
    })
    importLands(
      [
        { id: 'a', name: 'a.jpg' },
        { id: 'b', name: 'b.jpg' },
      ],
      () => {
        expect(io.persist).toHaveBeenCalledExactlyOnceWith(
          'root-new',
          folder('Trip'),
          'making',
        )
      },
    )

    const result = await makeBookFromFolder(folder('Trip'))

    expect(result.ok).toBe(true)
    // the making's own read ends after the fill, for the made book
    expect(io.endRead).toHaveBeenCalledExactlyOnceWith(
      result.ok ? result.book.id : '',
    )
    expect(placedAtEnd).toEqual(['a', 'b'])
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

describe('placeResumedMaking', () => {
  it('lands the read photos in the making’s order, with nothing to undo', async () => {
    importLands([
      { id: 'b', name: 'b.jpg', capturedAt: '2024-05-02T10:00:00' },
      { id: 'a', name: 'a.jpg', capturedAt: '2024-05-01T10:00:00' },
    ])
    await io.importEntries(null, [], { onProgress: () => undefined })

    await placeResumedMaking()

    expect(placedOrder()).toEqual(['a', 'b'])
    expect(getHistorySnapshot()).toEqual(
      expect.objectContaining({ canUndo: false, canRedo: false }),
    )
  })

  it('leaves a book with any photo placed as it is', async () => {
    importLands([
      { id: 'a', name: 'a.jpg' },
      { id: 'b', name: 'b.jpg' },
    ])
    await io.importEntries(null, [], { onProgress: () => undefined })
    await placeResumedMaking()
    // the user takes one photo off the pages again: the other stays where it is, the free one is not filled in
    const { book } = getBookStoreSnapshot()
    const spread = book.spreads.find((s) =>
      s.frames.some((f) => f.assetId === 'b'),
    )
    const frame = spread?.frames.find((f) => f.assetId === 'b')
    applyBookOpWithoutHistory({
      type: 'unplace',
      spreadId: spread?.id ?? '',
      frameId: frame?.id ?? '',
    })
    expect(placedOrder()).toEqual(['a'])

    await placeResumedMaking()

    expect(placedOrder()).toEqual(['a'])
  })
})

describe('placeResumedMaking on a spread half placed', () => {
  it('one placed frame beside an empty one is enough to leave the book alone', async () => {
    const book = makeBook({
      assets: { a: {}, b: {} },
      gallery: ['a', 'b'],
      spreads: [
        makeSpread({
          frames: [
            makeFrame({ id: 'f1', assetId: 'a' }),
            makeFrame({ id: 'f2' }),
          ],
        }),
      ],
    })
    resetBookStore({
      book,
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })

    // the making is over all the same: its mark may go
    expect(await placeResumedMaking()).toBe(true)

    expect(getBookStoreSnapshot().book).toBe(book)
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

describe('a making left for another book', () => {
  afterEach(() => {
    clearMaking()
    resetPendingHashesForTests()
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

  /** A hash job the making waits on until `release`. */
  function holdHashes(): () => void {
    let release = (): void => undefined
    void trackHashJob(
      new Promise<void>((resolve) => {
        release = resolve
      }),
    )
    return () => {
      release()
    }
  }

  it('opened while the photos are read: the other book is unchanged, the show is gone at once and the mark stays', async () => {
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
    let shownOnSwitch: unknown = 'not switched'
    io.importEntries.mockImplementation(() => {
      opened.other = openOther()
      shownOnSwitch = getMakingSnapshot()
      return Promise.resolve({ imported: 0, skipped: 0, errors: [] })
    })

    const result = await makeBookFromFolder(folder('Trip'))

    expect(result).toEqual({ ok: true, book: made })
    expect(shownOnSwitch).toBeNull()
    expect(getMakingSnapshot()).toBeNull()
    // the made book stays marked as a making: opening it again reads on and places it
    expect(io.persist).toHaveBeenCalledExactlyOnceWith(
      'root-new',
      folder('Trip'),
      'making',
    )
    expect(io.endRead).not.toHaveBeenCalled()
    expect(io.remove).not.toHaveBeenCalled()
    expectOtherUntouched(opened.other)
  })

  it('opened while the photos are sorted: nothing lands in it and the mark stays', async () => {
    scanFinds('a.jpg')
    let release = (): void => undefined
    importLands([{ id: 'a', name: 'a.jpg' }], () => {
      release = holdHashes()
    })

    const making = makeBookFromFolder(folder('Trip'))
    await vi.waitFor(() => {
      expect(getMakingSnapshot()?.phase).toBe('sorting')
    })
    const other = openOther()
    expect(getMakingSnapshot()).toBeNull()
    release()

    expect((await making).ok).toBe(true)
    expect(io.endRead).not.toHaveBeenCalled()
    expectOtherUntouched(other)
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

  it('a making begun in the book opened since is that book’s own', async () => {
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

  it('a finished making lets go of the book: a later switch leaves the next making alone', async () => {
    scanFinds('a.jpg')
    importLands([{ id: 'a', name: 'a.jpg' }])
    await makeBookFromFolder(folder('Trip'))
    beginMaking(5)

    openOther()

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

  it('a resumed making left before its photos settle places nothing and says so', async () => {
    importLands([
      { id: 'a', name: 'a.jpg' },
      { id: 'b', name: 'b.jpg' },
    ])
    await io.importEntries(null, [], { onProgress: () => undefined })
    const release = holdHashes()

    const placing = placeResumedMaking()
    const other = openOther()
    release()

    expect(await placing).toBe(false)
    expectOtherUntouched(other)
  })

  it('a resumed making in its own book says it is placed', async () => {
    importLands([{ id: 'a', name: 'a.jpg' }])
    await io.importEntries(null, [], { onProgress: () => undefined })

    expect(await placeResumedMaking()).toBe(true)
    expect(placedOrder()).toEqual(['a'])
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
    const files = [new File(['x'], 'a.jpg', { type: 'image/jpeg' })]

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
