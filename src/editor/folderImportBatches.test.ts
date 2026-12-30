import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFsaAssetSource,
  createMemoryAssetDirectory,
  resetScanWorker,
} from '../assets'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import { makeBook } from '../core/testing/fixtures'
import { pageGesturePace } from '../lib/gesturePace'
import { IMPORT_BODY_READ_CAP } from './importBodyReads'
import { getBookStoreSnapshot, resetBookStore } from './bookStore'
import {
  importFilesInBatches,
  importScannedEntriesInBatches,
} from './photoRootSession'
import * as importPhotos from './importPhotos'
import { resetPendingHashesForTests } from './pendingHashes'
import { detectMissingAssets } from './relink/detect'
import { isRelinkDialogOpen, resetRelinkStore } from './relink/statusStore'

describe('folderImportBatches', () => {
  beforeEach(() => {
    stubScanWorker()
    resetPendingHashesForTests()
    resetBookStore()
    resetRelinkStore()
  })

  afterEach(() => {
    resetScanWorker()
    resetPendingHashesForTests()
    resetBookStore()
    resetRelinkStore()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('importFilesInBatches is a no-op for an empty list', async () => {
    const onProgress = vi.fn()
    const onErrors = vi.fn()
    await expect(
      importFilesInBatches([], {
        sourceRootId: 'root',
        onProgress,
        onErrors,
      }),
    ).resolves.toEqual({ imported: 0, errors: [], skipped: 0 })
    expect(onProgress).not.toHaveBeenCalled()
  })

  it('importFilesInBatches delegates to one chrome import', async () => {
    const spy = vi.spyOn(importPhotos, 'importPhotoFiles').mockResolvedValue({
      imported: 2,
      errors: [],
      skipped: 0,
    })
    const files = [
      new File([new Uint8Array([1])], 'a.jpg', { type: 'image/jpeg' }),
      new File([new Uint8Array([2])], 'b.jpg', { type: 'image/jpeg' }),
    ]
    const onProgress = vi.fn()
    const result = await importFilesInBatches(files, {
      sourceRootId: 'root',
      libraryBacked: true,
      onProgress,
      onErrors: vi.fn(),
    })
    expect(spy).toHaveBeenCalledOnce()
    expect(result.imported).toBe(2)
  })

  it('importScannedEntriesInBatches calls onFirstBatchYielded after the first yield', async () => {
    const tree = createMemoryAssetDirectory()
    tree.putFile('a.jpg', new Uint8Array([1]), 1)
    const source = createFsaAssetSource({
      rootId: 'root',
      directory: tree.root,
    })
    const scanned = await source.scanRoot('root')
    const entries = scanned.ok ? scanned.value : []
    vi.spyOn(importPhotos, 'importPhotoFiles').mockResolvedValue({
      imported: 1,
      errors: [],
      skipped: 0,
    })
    const onFirstBatchYielded = vi.fn()
    await importScannedEntriesInBatches(tree.root, entries, {
      sourceRootId: 'root',
      onProgress: vi.fn(),
      onErrors: vi.fn(),
      onFirstBatchYielded,
    })
    expect(onFirstBatchYielded).toHaveBeenCalledOnce()
  })

  async function twoBatchFolder() {
    const tree = createMemoryAssetDirectory()
    for (let i = 0; i < IMPORT_BODY_READ_CAP + 5; i += 1) {
      tree.putFile(`f${String(i)}.jpg`, new Uint8Array([i + 1]), i + 1)
    }
    const source = createFsaAssetSource({
      rootId: 'root',
      directory: tree.root,
    })
    const scanned = await source.scanRoot('root')
    return { tree, entries: scanned.ok ? scanned.value : [] }
  }

  it('importScannedEntriesInBatches stops before the next batch once another book is open', async () => {
    const { tree, entries } = await twoBatchFolder()
    resetBookStore({
      book: makeBook({ id: 'book-a' }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const batchSizes: number[] = []
    vi.spyOn(importPhotos, 'importPhotoFiles').mockImplementation((files) => {
      batchSizes.push(files.length)
      // The user opens book B while the first batch is in flight.
      resetBookStore({
        book: makeBook({ id: 'book-b' }),
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      return Promise.resolve({ imported: files.length, errors: [], skipped: 0 })
    })
    const onProgress = vi.fn()

    const result = await importScannedEntriesInBatches(tree.root, entries, {
      sourceRootId: 'root',
      onProgress,
      onErrors: vi.fn(),
    })

    expect(batchSizes).toEqual([IMPORT_BODY_READ_CAP])
    expect(result.imported).toBe(IMPORT_BODY_READ_CAP)
    expect(onProgress).toHaveBeenLastCalledWith(null)
    expect(getBookStoreSnapshot().book.id).toBe('book-b')
    expect(getBookStoreSnapshot().book.gallery).toEqual([])
  })

  it('importScannedEntriesInBatches holds the read by the folder’s batches: from 0, or on from a batch offset', async () => {
    const { tree, entries } = await twoBatchFolder()
    vi.spyOn(importPhotos, 'importPhotoFiles').mockImplementation((files) =>
      Promise.resolve({ imported: files.length, errors: [], skipped: 0 }),
    )
    const held: number[] = []
    window.__pbHoldRead = (batch) => {
      held.push(batch)
      return undefined
    }
    const read = (batchOffset?: number) =>
      importScannedEntriesInBatches(tree.root, entries, {
        sourceRootId: 'root',
        onProgress: vi.fn(),
        onErrors: vi.fn(),
        ...(batchOffset === undefined ? {} : { batchOffset }),
      })

    try {
      await read()
      await read(5)
    } finally {
      delete window.__pbHoldRead
    }

    expect(held).toEqual([0, 1, 5, 6])
  })

  it('importScannedEntriesInBatches starts no batch while the page scrolls: a held pace is waited out, a calm one is not', async () => {
    const { tree, entries } = await twoBatchFolder()
    const events: string[] = []
    vi.spyOn(importPhotos, 'importPhotoFiles').mockImplementation((files) => {
      events.push(`import ${String(files.length)}`)
      return Promise.resolve({ imported: files.length, errors: [], skipped: 0 })
    })
    const pace = pageGesturePace()
    // a scroll before the first batch, none before the second
    vi.spyOn(pace, 'held').mockReturnValueOnce(true).mockReturnValue(false)
    vi.spyOn(pace, 'calm').mockImplementation(() => {
      events.push('calm')
      return Promise.resolve()
    })

    await importScannedEntriesInBatches(tree.root, entries, {
      sourceRootId: 'root',
      onProgress: vi.fn(),
      onErrors: vi.fn(),
    })

    expect(events).toEqual([
      'calm',
      `import ${String(IMPORT_BODY_READ_CAP)}`,
      `import ${String(entries.length - IMPORT_BODY_READ_CAP)}`,
    ])
    expect(pace.held).toHaveBeenCalledTimes(2)
  })

  it('importScannedEntriesInBatches stops before the next batch once cancelled', async () => {
    const { tree, entries } = await twoBatchFolder()
    let cancelled = false
    const batchSizes: number[] = []
    vi.spyOn(importPhotos, 'importPhotoFiles').mockImplementation((files) => {
      batchSizes.push(files.length)
      cancelled = true
      return Promise.resolve({ imported: files.length, errors: [], skipped: 0 })
    })
    const onProgress = vi.fn()

    await importScannedEntriesInBatches(tree.root, entries, {
      sourceRootId: 'root',
      onProgress,
      onErrors: vi.fn(),
      isCancelled: () => cancelled,
    })

    expect(batchSizes).toEqual([IMPORT_BODY_READ_CAP])
    expect(onProgress).toHaveBeenLastCalledWith(null)
    expect(getBookStoreSnapshot().importRunning).toBe(false)
  })

  it('importScannedEntriesInBatches imports every batch when the first-batch hook fails, then rethrows', async () => {
    const tree = createMemoryAssetDirectory()
    const fileCount = IMPORT_BODY_READ_CAP + 5
    for (let i = 0; i < fileCount; i += 1) {
      tree.putFile(`f${String(i)}.jpg`, new Uint8Array([i + 1]), i + 1)
    }
    const source = createFsaAssetSource({
      rootId: 'root',
      directory: tree.root,
    })
    const scanned = await source.scanRoot('root')
    const entries = scanned.ok ? scanned.value : []
    const batchSizes: number[] = []
    vi.spyOn(importPhotos, 'importPhotoFiles').mockImplementation((files) => {
      batchSizes.push(files.length)
      return Promise.resolve({ imported: files.length, errors: [], skipped: 0 })
    })
    const onProgress = vi.fn()
    const hookError = new Error('Could not remember photo folder handle')

    await expect(
      importScannedEntriesInBatches(tree.root, entries, {
        sourceRootId: 'root',
        onProgress,
        onErrors: vi.fn(),
        onFirstBatchYielded: () => Promise.reject(hookError),
      }),
    ).rejects.toBe(hookError)

    expect(batchSizes).toEqual([IMPORT_BODY_READ_CAP, 5])
    expect(onProgress).toHaveBeenLastCalledWith(null)
    expect(getBookStoreSnapshot().importRunning).toBe(false)
  })

  it('importScannedEntriesInBatches resolves then imports per batch', async () => {
    const tree = createMemoryAssetDirectory()
    tree.putFile('a.jpg', new Uint8Array([1]), 1)
    tree.putFile('b.jpg', new Uint8Array([2]), 2)
    const source = createFsaAssetSource({
      rootId: 'root',
      directory: tree.root,
    })
    const scanned = await source.scanRoot('root')
    expect(scanned).toEqual({
      ok: true,
      value: expect.arrayContaining([
        expect.objectContaining({ relativePath: 'a.jpg' }),
        expect.objectContaining({ relativePath: 'b.jpg' }),
      ]),
    })
    const entries = scanned.ok ? scanned.value : []
    const spy = vi.spyOn(importPhotos, 'importPhotoFiles').mockResolvedValue({
      imported: 1,
      errors: [],
      skipped: 0,
    })
    const onProgress = vi.fn()
    const result = await importScannedEntriesInBatches(tree.root, entries, {
      sourceRootId: 'root',
      onProgress,
      onErrors: vi.fn(),
    })
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(1)
    expect(result.imported).toBeGreaterThanOrEqual(1)
    expect(onProgress).toHaveBeenCalled()
    // Progressive import starts on the first resolve batch (not after full File[]).
    expect(spy.mock.calls[0]?.[1]).toMatchObject({
      source: 'folder',
      sourceRootId: 'root',
      manageImportRunning: false,
    })
  })

  it('holds importRunning across multi-batch waves so missing detect stays quiet', async () => {
    const tree = createMemoryAssetDirectory()
    const fileCount = IMPORT_BODY_READ_CAP + 1
    for (let i = 0; i < fileCount; i += 1) {
      tree.putFile(`f${String(i)}.jpg`, new Uint8Array([i + 1]), i + 1)
    }
    const source = createFsaAssetSource({
      rootId: 'root',
      directory: tree.root,
    })
    const scanned = await source.scanRoot('root')
    const entries = scanned.ok ? scanned.value : []
    expect(entries.length).toBe(fileCount)

    // List-first style: identity placeholders without session Files.
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ['pending'],
        assets: {
          pending: {
            relativePath: 'pending.jpg',
            sourceRootId: 'root',
          },
        },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })

    const runningAtWave: boolean[] = []
    const dialogAtWave: boolean[] = []
    const spy = vi
      .spyOn(importPhotos, 'importPhotoFiles')
      .mockImplementation(() => {
        runningAtWave.push(getBookStoreSnapshot().importRunning)
        detectMissingAssets({ openDialog: true })
        dialogAtWave.push(isRelinkDialogOpen())
        return Promise.resolve({ imported: 1, errors: [], skipped: 0 })
      })

    await importScannedEntriesInBatches(tree.root, entries, {
      sourceRootId: 'root',
      onProgress: vi.fn(),
      onErrors: vi.fn(),
    })

    expect(spy.mock.calls.length).toBe(2)
    expect(runningAtWave).toEqual([true, true])
    expect(dialogAtWave).toEqual([false, false])
    expect(getBookStoreSnapshot().importRunning).toBe(false)
    for (const call of spy.mock.calls) {
      expect(call[1]).toMatchObject({ manageImportRunning: false })
    }

    // Idle + still unsourced identity → Missing UI may open again.
    detectMissingAssets({ openDialog: true })
    expect(isRelinkDialogOpen()).toBe(true)
  })
})
