import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ScannedEntry } from '../../assets'
import type { Book } from '../../core'
import { makeBook } from '../../core/testing/fixtures'
import type { StorageResult } from '../../project/types'
import { createImportFileError } from '../../photo/assetPool'
import { getEditorStatus, setEditorStatus } from '../editorStatus'
import { getBookStoreSnapshot, resetBookStore } from '../bookStore'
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
  makeBookFromFiles,
  makeBookFromFolder,
} from './bookFromFolder'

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
  hasPhotoFolder: false,
  listFails: false,
  persistIndex: vi.fn<() => Promise<void>>(),
  registerBound: vi.fn<(id: string, dir: unknown) => void>(),
  sources: [] as { options: unknown; scanRoot: () => Promise<unknown> }[],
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
  listLibraryBooks: () =>
    Promise.resolve({
      ok: !io.listFails,
      code: 'corrupted',
      value: io.titles.map((title, index) => ({
        id: `b${String(index)}`,
        title,
      })),
    }),
  createBookInLibrary: io.create,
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
  io.clearForReplace.mockResolvedValue(undefined)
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
    io.importEntries.mockImplementation(async (_dir, _list, options) => {
      await (
        options as { onFirstBatchYielded: () => Promise<void> }
      ).onFirstBatchYielded()
      expect(io.persist).toHaveBeenCalledOnce()
      expect(io.registerBound).toHaveBeenCalledWith(
        'root-new',
        expect.anything(),
      )
      return { imported: 2, skipped: 0, errors: [] }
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
    expect(io.clearForReplace).toHaveBeenCalledOnce()
    expect(io.importEntries).toHaveBeenCalledOnce()
  })

  it('binds a first folder without a replace', async () => {
    scanFinds('a.jpg')

    await changePhotoFolder(folder('First'))

    expect(io.clearForReplace).not.toHaveBeenCalled()
    expect(io.importEntries).toHaveBeenCalledOnce()
  })
})
