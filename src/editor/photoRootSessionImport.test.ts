import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryAssetDirectory, resetScanWorker } from '../assets'
import type { ScannedEntry } from '../assets/types'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import { makeBook } from '../core/testing/fixtures'
import { createImportFileError, type ImportFileError } from '../photo/assetPool'
import { getBookStoreSnapshot, resetBookStore } from './bookStore'
import { IMPORT_BODY_READ_CAP } from './importBodyReads'
import * as importPhotos from './importPhotos'
import type { ImportProgress } from './importPhotos'
import { resetPendingHashesForTests } from './pendingHashes'
import {
  importFilesInBatches,
  importScannedEntriesInBatches,
  resetPhotoRootSessionForTests,
  setPhotoAccessPhaseForTests,
  supersedeFolderReads,
} from './photoRootSession'
import * as fileProbeClient from './fileProbeClient'
import { resetRelinkStore } from './relink/statusStore'
import * as chrome from './runChromeImport'

type ChromeOptions = Parameters<typeof chrome.runChromeImport>[1]

interface ChromeCall {
  names: string[]
  options: ChromeOptions
  importRunning: boolean
}

/** Replaces the chrome import: `step` drives each batch's callbacks and result. */
function stubChrome(
  step: (
    call: ChromeCall,
    index: number,
  ) => { imported?: number; skipped?: number; errors?: ImportFileError[] } = (
    call,
  ) => ({ imported: call.names.length }),
): ChromeCall[] {
  const calls: ChromeCall[] = []
  vi.spyOn(chrome, 'runChromeImport').mockImplementation((files, options) => {
    const call: ChromeCall = {
      names: files.map((file) => file.name),
      options,
      importRunning: getBookStoreSnapshot().importRunning,
    }
    calls.push(call)
    const result = step(call, calls.length - 1)
    return Promise.resolve({
      imported: result.imported ?? 0,
      skipped: result.skipped ?? 0,
      errors: result.errors ?? [],
    })
  })
  return calls
}

function photo(name: string): File {
  return new File([new Uint8Array([1])], name, { type: 'image/jpeg' })
}

function walked(count: number, prefix = 'f'): ScannedEntry[] {
  return Array.from({ length: count }, (_, i) => {
    const relativePath = `${prefix}${String(i)}.jpg`
    return { relativePath, byteSize: 1, mtimeMs: 1, file: photo(relativePath) }
  })
}

function decodeError(name: string): ImportFileError {
  return createImportFileError({
    name,
    message: 'broken',
    reason: 'decode-failed',
  })
}

function progress(
  total: number,
  completed: number,
  errors: ImportFileError[] = [],
  running = true,
): ImportProgress {
  return { total, completed, errors, running }
}

function emptyDirectory() {
  return createMemoryAssetDirectory().root
}

function noop(): void {
  // callbacks a test does not read
}

describe('photoRootSession folder import batches', () => {
  beforeEach(() => {
    stubScanWorker()
    resetPendingHashesForTests()
    resetBookStore()
    resetRelinkStore()
    resetPhotoRootSessionForTests()
  })

  afterEach(() => {
    resetScanWorker()
    resetPendingHashesForTests()
    resetBookStore()
    resetRelinkStore()
    resetPhotoRootSessionForTests()
    vi.restoreAllMocks()
  })

  describe('importFilesInBatches', () => {
    it('does not import, yield or call the first-batch hook for no files', async () => {
      const calls = stubChrome()
      const onFirstBatchYielded = vi.fn()
      await expect(
        importFilesInBatches([], {
          sourceRootId: 'root',
          onProgress: noop,
          onErrors: noop,
          onFirstBatchYielded,
        }),
      ).resolves.toEqual({ imported: 0, errors: [], skipped: 0 })
      expect(calls).toEqual([])
      expect(onFirstBatchYielded).not.toHaveBeenCalled()
    })

    it('passes the folder, library and list flags and returns the import result', async () => {
      const failed = decodeError('b.jpg')
      const calls = stubChrome(() => ({
        imported: 1,
        skipped: 2,
        errors: [failed],
      }))
      const onFirstBatchYielded = vi.fn()
      const onProgress = vi.fn()
      const onErrors = vi.fn()
      const result = await importFilesInBatches([photo('a.jpg')], {
        sourceRootId: 'root',
        libraryBacked: false,
        listAlreadyEnqueued: true,
        onProgress,
        onErrors,
        onFirstBatchYielded,
      })
      expect(result).toEqual({ imported: 1, skipped: 2, errors: [failed] })
      expect(onFirstBatchYielded).toHaveBeenCalledOnce()
      expect(calls).toHaveLength(1)
      const options = calls[0]?.options
      expect(options).toMatchObject({
        source: 'folder',
        sourceRootId: 'root',
        libraryBacked: false,
        listAlreadyEnqueued: true,
      })
      expect(options?.onProgress).toBe(onProgress)
      expect(options?.onErrors).toBe(onErrors)
    })

    it('leaves the library and list flags out when the caller sets none', async () => {
      const calls = stubChrome()
      await importFilesInBatches([photo('a.jpg')], {
        sourceRootId: 'root',
        listAlreadyEnqueued: false,
        onProgress: noop,
        onErrors: noop,
      })
      const options = calls[0]?.options ?? {}
      expect('libraryBacked' in options).toBe(false)
      expect('listAlreadyEnqueued' in options).toBe(false)
    })
  })

  describe('importScannedEntriesInBatches', () => {
    it('reports nothing for an empty list', async () => {
      const calls = stubChrome()
      const onProgress = vi.fn()
      await expect(
        importScannedEntriesInBatches(emptyDirectory(), [], {
          sourceRootId: 'root',
          onProgress,
          onErrors: noop,
        }),
      ).resolves.toEqual({ imported: 0, errors: [], skipped: 0 })
      expect(onProgress).not.toHaveBeenCalled()
      expect(calls).toEqual([])
    })

    it('shows the progress of every batch, the inner progress and one final clear', async () => {
      const total = IMPORT_BODY_READ_CAP + 5
      const inner = decodeError('inner.jpg')
      const calls = stubChrome((call) => {
        call.options.onProgress(progress(call.names.length, 3, [inner]))
        call.options.onProgress(progress(call.names.length, 0))
        call.options.onProgress(null)
        return { imported: call.names.length }
      })
      const onProgress = vi.fn()
      const result = await importScannedEntriesInBatches(
        emptyDirectory(),
        walked(total),
        { sourceRootId: 'root', onProgress, onErrors: noop },
      )
      expect(result).toEqual({ imported: total, skipped: 0, errors: [] })
      expect(calls.map((call) => call.names.length)).toEqual([
        IMPORT_BODY_READ_CAP,
        5,
      ])
      expect(onProgress.mock.calls.map(([state]: unknown[]) => state)).toEqual([
        progress(total, 0),
        progress(total, IMPORT_BODY_READ_CAP),
        progress(total, 3, [inner]),
        progress(total, 1),
        progress(total, total),
        progress(total, IMPORT_BODY_READ_CAP + 3, [inner]),
        progress(total, IMPORT_BODY_READ_CAP + 1),
        null,
        null,
      ])
      expect(getBookStoreSnapshot().importRunning).toBe(false)
    })

    it('reads a full last batch once, with no extra empty batch', async () => {
      const calls = stubChrome((call) => {
        // The only batch is the last: its clear goes through.
        call.options.onProgress(null)
        return { imported: call.names.length }
      })
      const onProgress = vi.fn()
      await importScannedEntriesInBatches(
        emptyDirectory(),
        walked(IMPORT_BODY_READ_CAP),
        { sourceRootId: 'root', onProgress, onErrors: noop },
      )
      expect(calls).toHaveLength(1)
      expect(onProgress.mock.calls.map(([state]: unknown[]) => state)).toEqual([
        progress(IMPORT_BODY_READ_CAP, 0),
        progress(IMPORT_BODY_READ_CAP, IMPORT_BODY_READ_CAP),
        null,
        null,
      ])
    })

    it('waits for earlier hashes on the first batch only and passes the read flags', async () => {
      const calls = stubChrome()
      await importScannedEntriesInBatches(
        emptyDirectory(),
        walked(IMPORT_BODY_READ_CAP + 1),
        {
          sourceRootId: 'root',
          libraryBacked: false,
          listAlreadyEnqueued: true,
          onProgress: noop,
          onErrors: noop,
        },
      )
      expect(calls.map((call) => call.options.awaitPriorHashes)).toEqual([
        true,
        false,
      ])
      for (const call of calls) {
        expect(call.options).toMatchObject({
          source: 'folder',
          sourceRootId: 'root',
          libraryBacked: false,
          listAlreadyEnqueued: true,
          manageImportRunning: false,
        })
        expect(call.importRunning).toBe(true)
      }
      expect(calls[0]?.options.readIndex).toBeDefined()
      expect(calls[1]?.options.readIndex).toBe(calls[0]?.options.readIndex)
    })

    it('leaves the library and list flags out of each batch when unset', async () => {
      const calls = stubChrome()
      await importScannedEntriesInBatches(emptyDirectory(), walked(1), {
        sourceRootId: 'root',
        listAlreadyEnqueued: false,
        onProgress: noop,
        onErrors: noop,
      })
      const options = calls[0]?.options ?? {}
      expect('libraryBacked' in options).toBe(false)
      expect('listAlreadyEnqueued' in options).toBe(false)
    })

    it('disposes the read index once the read ends', async () => {
      const real = importPhotos.createImportReadIndex
      const dispose = vi.fn()
      vi.spyOn(importPhotos, 'createImportReadIndex').mockImplementation(() => {
        const index = real()
        const inner = index.dispose.bind(index)
        index.dispose = () => {
          dispose()
          inner()
        }
        return index
      })
      stubChrome()
      await importScannedEntriesInBatches(emptyDirectory(), walked(1), {
        sourceRootId: 'root',
        onProgress: noop,
        onErrors: noop,
      })
      expect(dispose).toHaveBeenCalledOnce()
    })

    it('sums the results, gathers the errors and keeps the failed files on show', async () => {
      const total = IMPORT_BODY_READ_CAP + 2
      const first = decodeError('first.jpg')
      const second = decodeError('second.jpg')
      const calls = stubChrome((call, index) => {
        if (index === 0) {
          call.options.onErrors([first])
          return { imported: 10, skipped: 4, errors: [first] }
        }
        call.options.onProgress(progress(2, 1, [second]))
        return { imported: 1, skipped: 1 }
      })
      const onProgress = vi.fn()
      const onErrors = vi.fn()
      const result = await importScannedEntriesInBatches(
        emptyDirectory(),
        walked(total),
        { sourceRootId: 'root', onProgress, onErrors },
      )
      expect(calls).toHaveLength(2)
      expect(result).toEqual({ imported: 11, skipped: 5, errors: [first] })
      expect(onErrors.mock.calls).toEqual([[[first]]])
      const states = onProgress.mock.calls.map(([state]: unknown[]) => state)
      expect(states).toEqual([
        progress(total, 0),
        progress(total, IMPORT_BODY_READ_CAP),
        progress(total, total, [first]),
        progress(total, IMPORT_BODY_READ_CAP + 1, [first, second]),
        progress(total, total, [first], false),
      ])
    })

    it('calls the first-batch hook once across batches', async () => {
      stubChrome()
      const onFirstBatchYielded = vi.fn()
      await importScannedEntriesInBatches(
        emptyDirectory(),
        walked(IMPORT_BODY_READ_CAP * 2 + 1),
        {
          sourceRootId: 'root',
          onProgress: noop,
          onErrors: noop,
          onFirstBatchYielded,
        },
      )
      expect(onFirstBatchYielded).toHaveBeenCalledOnce()
    })

    it('clears its progress before rethrowing a failed first-batch hook', async () => {
      stubChrome()
      const onProgress = vi.fn()
      const failure = new Error('hook')
      await expect(
        importScannedEntriesInBatches(emptyDirectory(), walked(2), {
          sourceRootId: 'root',
          onProgress,
          onErrors: noop,
          onFirstBatchYielded: () => Promise.reject(failure),
        }),
      ).rejects.toBe(failure)
      expect(onProgress).toHaveBeenLastCalledWith(null)
      expect(getBookStoreSnapshot().importRunning).toBe(false)
    })

    it('uses a walked file that still reads, else the path read again, else leaves it out', async () => {
      const tree = createMemoryAssetDirectory()
      tree.putFile('again.jpg', new Uint8Array([7, 7]), 5)
      const stale = photo('again.jpg')
      Object.defineProperty(stale, 'slice', {
        value: () => ({
          arrayBuffer: () => Promise.reject(new Error('changed')),
        }),
      })
      const entries: ScannedEntry[] = [
        // Only the walk has this one: it must not be read again.
        {
          relativePath: 'live.jpg',
          byteSize: 1,
          mtimeMs: 1,
          file: photo('live.jpg'),
        },
        { relativePath: 'again.jpg', byteSize: 1, mtimeMs: 1, file: stale },
        { relativePath: 'gone.jpg', byteSize: 1, mtimeMs: 1 },
      ]
      const files: File[] = []
      vi.spyOn(chrome, 'runChromeImport').mockImplementation((batch) => {
        files.push(...batch)
        return Promise.resolve({
          imported: batch.length,
          skipped: 0,
          errors: [],
        })
      })
      await importScannedEntriesInBatches(tree.root, entries, {
        sourceRootId: 'root',
        onProgress: noop,
        onErrors: noop,
      })
      expect(files.map((file) => file.name)).toEqual(['live.jpg', 'again.jpg'])
      expect(files[0]).not.toBe(stale)
      expect(files[1]).not.toBe(stale)
      expect(files[1]?.size).toBe(2)
    })

    it('probes only the Files the walk handed over, once each, in their order', async () => {
      const tree = createMemoryAssetDirectory()
      tree.putFile('named.jpg', new Uint8Array([1]), 5)
      const first = photo('first.jpg')
      const second = photo('second.jpg')
      const entries: ScannedEntry[] = [
        { relativePath: 'first.jpg', byteSize: 1, mtimeMs: 1, file: first },
        { relativePath: 'named.jpg', byteSize: 1, mtimeMs: 1 },
        { relativePath: 'second.jpg', byteSize: 1, mtimeMs: 1, file: second },
      ]
      const probe = vi.spyOn(fileProbeClient, 'readableOffMain')
      vi.spyOn(chrome, 'runChromeImport').mockImplementation((batch) =>
        Promise.resolve({ imported: batch.length, skipped: 0, errors: [] }),
      )
      await importScannedEntriesInBatches(tree.root, entries, {
        sourceRootId: 'root',
        onProgress: noop,
        onErrors: noop,
      })
      expect(probe.mock.calls).toEqual([[[first, second]]])
      probe.mockRestore()
    })

    it('clears its progress and imports nothing when no file resolves', async () => {
      const calls = stubChrome()
      const onProgress = vi.fn()
      const result = await importScannedEntriesInBatches(
        emptyDirectory(),
        [{ relativePath: 'gone.jpg', byteSize: 1, mtimeMs: 1 }],
        { sourceRootId: 'root', onProgress, onErrors: noop },
      )
      expect(result).toEqual({ imported: 0, errors: [], skipped: 0 })
      expect(calls).toEqual([])
      expect(onProgress).toHaveBeenLastCalledWith(null)
    })

    it('a cancelled read clears its progress even with failed files and returns what it read', async () => {
      const failed = decodeError('bad.jpg')
      let cancelled = false
      const calls = stubChrome((call) => {
        call.options.onErrors([failed])
        cancelled = true
        return { imported: call.names.length, skipped: 1 }
      })
      const onProgress = vi.fn()
      const result = await importScannedEntriesInBatches(
        emptyDirectory(),
        walked(IMPORT_BODY_READ_CAP + 3),
        {
          sourceRootId: 'root',
          onProgress,
          onErrors: noop,
          isCancelled: () => cancelled,
        },
      )
      expect(calls).toHaveLength(1)
      expect(result).toEqual({
        imported: IMPORT_BODY_READ_CAP,
        skipped: 1,
        errors: [failed],
      })
      expect(onProgress).toHaveBeenLastCalledWith(null)
      expect(getBookStoreSnapshot().importRunning).toBe(false)
    })

    function bookWithTrayPhoto(rootId: string) {
      resetBookStore({
        book: {
          ...makeBook({ id: 'book-a' }),
          gallery: ['tray'],
          assets: { tray: { relativePath: 'tray.jpg', sourceRootId: rootId } },
        },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    }

    it('a read taken over drops its folder from the tray and keeps the new read’s progress and flag', async () => {
      bookWithTrayPhoto('old-root')
      stubChrome((call) => {
        supersedeFolderReads()
        return { imported: call.names.length }
      })
      const onProgress = vi.fn()
      await importScannedEntriesInBatches(emptyDirectory(), walked(2), {
        sourceRootId: 'old-root',
        onProgress,
        onErrors: noop,
      })
      expect(getBookStoreSnapshot().book.gallery).toEqual([])
      expect(onProgress).not.toHaveBeenCalledWith(null)
      expect(getBookStoreSnapshot().importRunning).toBe(true)
    })

    it('a read taken over keeps the tray when its folder is still the bound one', async () => {
      setPhotoAccessPhaseForTests('permission-required')
      bookWithTrayPhoto('root-test')
      stubChrome((call) => {
        supersedeFolderReads()
        return { imported: call.names.length }
      })
      await importScannedEntriesInBatches(emptyDirectory(), walked(2), {
        sourceRootId: 'root-test',
        onProgress: noop,
        onErrors: noop,
      })
      expect(getBookStoreSnapshot().book.gallery).toEqual(['tray'])
    })
  })
})
