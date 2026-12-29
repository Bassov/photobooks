import assert from 'node:assert/strict'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getBookStoreSnapshot,
  getGalleryIdsSnapshot,
  getHistorySnapshot,
  getPlacementCountSnapshot,
  resetBookStore,
  dispatchBookOp,
} from './bookStore'
import {
  getFrameSource,
  resetFrameSelection,
  setFrameSource,
} from './frameSelection'
import {
  getSelectedAssetId,
  resetGallerySelection,
  setSelectedAssetId,
} from './gallerySelection'
// frameSelection subscribes to bookStore and clears move-source when the
// sourced frame loses its asset (removeFromGallery cascade).
import { getAssetSource, resetAssetSources } from '../photo/assetSources'
import { getThumbUrl, resetThumbCache } from './thumbCache'
import type { ImportFileError } from '../photo/assetPool'
import { mockWorkerFailure } from '../photo/photo.test-helpers'
import { makeBook } from '../core/testing/fixtures'

const runImportBatch = vi.hoisted(() => vi.fn())
const seedWorkingPreview = vi.hoisted(() =>
  vi.fn().mockResolvedValue(undefined),
)
// The JPEG head pass is fire-and-forget (lazy exifr) and covered by
// jpegHeadPass.test.ts; stubbing the boundary keeps it from loading after
// environment teardown under full-suite load.
const runJpegHeadPass = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))

vi.mock('../photo/assetPool', async () => {
  const actual =
    await vi.importActual<typeof import('../photo/assetPool')>(
      '../photo/assetPool',
    )
  return {
    ...actual,
    runImportBatch: (...args: unknown[]): unknown =>
      runImportBatch(...args) as unknown,
  }
})

vi.mock('../photo/tierCache', async () => {
  const actual =
    await vi.importActual<typeof import('../photo/tierCache')>(
      '../photo/tierCache',
    )
  return {
    ...actual,
    seedWorkingPreview: (...args: unknown[]): unknown =>
      seedWorkingPreview(...args) as unknown,
  }
})

vi.mock('./jpegHeadPass', () => ({
  runJpegHeadPass: (...args: unknown[]): unknown =>
    runJpegHeadPass(...args) as unknown,
}))

import * as folderManifestWrite from './folderManifestWrite'
import * as entryIndex from '../project/session/sourceRootEntryIndex'
import { importPhotoFiles } from './importPhotos'
import { awaitPendingHashes } from './pendingHashes'
import { beginMaking, clearMaking, finishMaking } from './session/makingStore'

describe('importPhotoFiles', () => {
  afterEach(async () => {
    // Fire-and-forget seed / head-pass jobs must settle before teardown.
    await awaitPendingHashes()
    resetBookStore()
    resetThumbCache()
    resetAssetSources()
    resetGallerySelection()
    resetFrameSelection()
    runImportBatch.mockReset()
    seedWorkingPreview.mockReset()
    seedWorkingPreview.mockResolvedValue(undefined)
    runJpegHeadPass.mockReset()
    runJpegHeadPass.mockResolvedValue(undefined)
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('returns early errors for unsupported files without calling the pool', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    const tiff = new File([new Uint8Array([1])], 'scan.tiff', {
      type: 'image/tiff',
    })
    const progress = vi.fn()
    const result = await importPhotoFiles([tiff], { onProgress: progress })
    expect(result.imported).toBe(0)
    expect(result.errors).toHaveLength(1)
    expect(result.errors[0]?.name).toBe('scan.tiff')
    expect(runImportBatch).not.toHaveBeenCalled()
    expect(progress).toHaveBeenCalledWith(
      expect.objectContaining({
        completed: 1,
        total: 1,
        running: false,
      }),
    )
    expect(getBookStoreSnapshot().importRunning).toBe(false)
  })

  it('sniffs extension-less octet-stream HEIC into the gallery, named at import as a HEIC Chrome cannot open', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    runImportBatch.mockResolvedValue({ results: [], errors: [] })
    const size = 20
    const bytes = new Uint8Array(size)
    bytes[0] = 0
    bytes[1] = 0
    bytes[2] = 0
    bytes[3] = size
    bytes.set([0x66, 0x74, 0x79, 0x70], 4)
    bytes.set([0x68, 0x65, 0x69, 0x63], 8)
    const nameless = new File([bytes], 'IMG_0042', {
      type: 'application/octet-stream',
    })
    const { isKnownHeicFile } = await import('../photo/heic')
    const result = await importPhotoFiles([nameless])
    // its head is the HEIC box it was sniffed by: named, never decoded, never a photo (thumbs-for-drawn-tiles)
    expect(result.errors).toEqual([
      expect.objectContaining({ name: 'IMG_0042', reason: 'heic' }),
    ])
    expect(runImportBatch).not.toHaveBeenCalled()
    expect(getGalleryIdsSnapshot()).toHaveLength(0)
    expect(isKnownHeicFile(nameless)).toBe(true)
  })

  it('folder source skips non-image files and excludes them from total', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    const readme = new File(['# hi'], 'README.md', { type: 'text/markdown' })
    const txt = new File(['x'], 'notes.txt', { type: 'text/plain' })
    const progress = vi.fn()
    const result = await importPhotoFiles([readme, txt], {
      source: 'folder',
      onProgress: progress,
    })
    expect(result).toEqual({ imported: 0, errors: [], skipped: 2 })
    expect(runImportBatch).not.toHaveBeenCalled()
    expect(progress).toHaveBeenCalledWith(
      expect.objectContaining({
        completed: 0,
        total: 0,
        running: false,
        errors: [],
      }),
    )
  })

  it('rejects-only import succeeds without an onProgress callback', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    const tiff = new File([new Uint8Array([1])], 'solo.tiff', {
      type: 'image/tiff',
    })
    const result = await importPhotoFiles([tiff])
    expect(result.imported).toBe(0)
    expect(result.errors).toHaveLength(1)
    expect(runImportBatch).not.toHaveBeenCalled()
  })

  it('enqueues accepted files, applies results, and sets thumbs', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:imported')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)

    const jpeg = new File([new Uint8Array([1])], 'a.jpg', {
      type: 'image/jpeg',
    })
    runImportBatch.mockImplementation(
      (
        items: { assetId: string; file: File }[],
        options: {
          onResult?: (result: {
            assetId: string
            name: string
            correctedWidth: number
            correctedHeight: number
            orientation: number
            previewBuffer: ArrayBuffer
            previewMimeType: string
          }) => void
          onProgress?: (state: {
            total: number
            completed: number
            errors: unknown[]
            running: boolean
          }) => void
        },
      ) => {
        const item = items[0]
        if (!item) {
          return Promise.resolve({ results: [], errors: [] })
        }
        options.onProgress?.({
          total: 1,
          completed: 0,
          errors: [],
          running: true,
        })
        options.onResult?.({
          assetId: item.assetId,
          name: item.file.name,
          correctedWidth: 40,
          correctedHeight: 20,
          orientation: 1,
          previewBuffer: new Uint8Array([9]).buffer,
          previewMimeType: 'image/jpeg',
        })
        options.onProgress?.({
          total: 1,
          completed: 1,
          errors: [],
          running: false,
        })
        return Promise.resolve({
          results: [
            {
              assetId: item.assetId,
              name: item.file.name,
              mimeType: 'image/jpeg',
              byteLength: 1,
              width: 40,
              height: 20,
              correctedWidth: 40,
              correctedHeight: 20,
              orientation: 1,
              previewBuffer: new Uint8Array([9]).buffer,
              previewMimeType: 'image/jpeg',
            },
          ],
          errors: [],
        })
      },
    )

    const result = await importPhotoFiles([jpeg])
    expect(result.imported).toBe(1)
    expect(result.errors).toHaveLength(0)
    expect(runImportBatch).toHaveBeenCalledOnce()

    for (const cb of callbacks) {
      cb(0)
    }

    const gallery = getGalleryIdsSnapshot()
    expect(gallery).toHaveLength(1)
    const assetId = gallery[0] ?? ''
    expect(assetId.length).toBeGreaterThan(0)
    expect(getBookStoreSnapshot().sessionMeta.get(assetId)?.aspect).toBe(2)
    expect(getThumbUrl(assetId)).toBe('blob:imported')
    expect(getAssetSource(assetId)?.name).toBe('a.jpg')
    expect(getBookStoreSnapshot().importRunning).toBe(false)
    expect(seedWorkingPreview).not.toHaveBeenCalled()
    await vi.waitFor(() => {
      // The pass writes for the book the import began in.
      expect(runJpegHeadPass).toHaveBeenCalledWith(
        [expect.objectContaining({ assetId, file: jpeg })],
        { scope: getBookStoreSnapshot().book.id },
      )
    })
  })

  it('seeds working preview only when both workingBuffer and workingMimeType are set', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:dual')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)

    const jpeg = new File([new Uint8Array([1])], 'dual.jpg', {
      type: 'image/jpeg',
    })
    const workingBuffer = new Uint8Array([2, 3]).buffer
    runImportBatch.mockImplementation(
      (
        items: { assetId: string; file: File }[],
        options: {
          onResult?: (result: {
            assetId: string
            name: string
            correctedWidth: number
            correctedHeight: number
            orientation: number
            previewBuffer: ArrayBuffer
            previewMimeType: string
            workingBuffer?: ArrayBuffer
            workingMimeType?: string
          }) => void
        },
      ) => {
        const item = items[0]
        if (!item) {
          return Promise.resolve({ results: [], errors: [] })
        }
        options.onResult?.({
          assetId: item.assetId,
          name: item.file.name,
          correctedWidth: 40,
          correctedHeight: 20,
          orientation: 1,
          previewBuffer: new Uint8Array([9]).buffer,
          previewMimeType: 'image/webp',
          workingBuffer,
          workingMimeType: 'image/webp',
        })
        return Promise.resolve({
          results: [
            {
              assetId: item.assetId,
              name: item.file.name,
              mimeType: 'image/jpeg',
              byteLength: 1,
              width: 40,
              height: 20,
              correctedWidth: 40,
              correctedHeight: 20,
              orientation: 1,
              previewBuffer: new Uint8Array([9]).buffer,
              previewMimeType: 'image/webp',
              workingBuffer,
              workingMimeType: 'image/webp',
            },
          ],
          errors: [],
        })
      },
    )

    const result = await importPhotoFiles([jpeg])
    expect(result.imported).toBe(1)
    expect(seedWorkingPreview).toHaveBeenCalledOnce()
    expect(seedWorkingPreview).toHaveBeenCalledWith(
      expect.any(String),
      workingBuffer,
      'image/webp',
      undefined,
    )
  })

  it('does not seed working preview when only one dual-tier field is present', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:partial')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)

    const emitPartial = (partial: {
      workingBuffer?: ArrayBuffer
      workingMimeType?: string
    }): void => {
      runImportBatch.mockImplementationOnce(
        (
          items: { assetId: string; file: File }[],
          options: {
            onResult?: (result: {
              assetId: string
              name: string
              correctedWidth: number
              correctedHeight: number
              orientation: number
              previewBuffer: ArrayBuffer
              previewMimeType: string
              workingBuffer?: ArrayBuffer
              workingMimeType?: string
            }) => void
          },
        ) => {
          const item = items[0]
          if (!item) {
            return Promise.resolve({ results: [], errors: [] })
          }
          options.onResult?.({
            assetId: item.assetId,
            name: item.file.name,
            correctedWidth: 10,
            correctedHeight: 10,
            orientation: 1,
            previewBuffer: new Uint8Array([1]).buffer,
            previewMimeType: 'image/webp',
            ...partial,
          })
          return Promise.resolve({ results: [], errors: [] })
        },
      )
    }

    emitPartial({ workingBuffer: new Uint8Array([2]).buffer })
    await importPhotoFiles([
      new File([new Uint8Array([1])], 'buf-only.jpg', { type: 'image/jpeg' }),
    ])
    emitPartial({ workingMimeType: 'image/webp' })
    await importPhotoFiles([
      new File([new Uint8Array([1])], 'mime-only.jpg', { type: 'image/jpeg' }),
    ])
    expect(seedWorkingPreview).not.toHaveBeenCalled()
  })

  it('merges pool errors with early reject errors', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    const jpeg = new File([new Uint8Array([1])], 'a.jpg', {
      type: 'image/jpeg',
    })
    const tiff = new File([new Uint8Array([1])], 'b.tiff', {
      type: 'image/tiff',
    })
    const progress = vi.fn()
    runImportBatch.mockImplementation(
      (
        items: { assetId: string; file: File }[],
        options?: {
          onProgress?: (state: {
            total: number
            completed: number
            errors: ImportFileError[]
            running: boolean
          }) => void
          onError?: (assetId: string, error: ImportFileError) => void
        },
      ) => {
        const item = items[0]
        const decodeError: ImportFileError = {
          id: 'err-decode',
          name: 'a.jpg',
          message: 'decode failed',
          reason: 'decode-failed',
          ...(item === undefined ? {} : { assetId: item.assetId }),
        }
        if (item) {
          options?.onError?.(item.assetId, decodeError)
        }
        options?.onProgress?.({
          total: 1,
          completed: 1,
          errors: [decodeError],
          running: false,
        })
        return Promise.resolve({
          results: [],
          errors: [decodeError],
        })
      },
    )

    const result = await importPhotoFiles([jpeg, tiff], {
      onProgress: progress,
    })
    expect(result.imported).toBe(0)
    expect(result.errors.map((e) => e.name).sort()).toEqual(['a.jpg', 'b.tiff'])
    expect(getGalleryIdsSnapshot()).toEqual([])
    expect(progress).toHaveBeenCalledWith(
      expect.objectContaining({
        total: 2,
        completed: 2,
        errors: expect.arrayContaining([
          expect.objectContaining({ name: 'a.jpg' }),
          expect.objectContaining({ name: 'b.tiff' }),
        ]),
      }),
    )
  })

  it('onError leaves an unrelated gallery selection intact', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    setSelectedAssetId('other-asset')
    runImportBatch.mockImplementation(
      (
        items: { assetId: string; file: File }[],
        options?: {
          onError?: (assetId: string, error: ImportFileError) => void
        },
      ) => {
        const item = items[0]
        if (!item) {
          return Promise.resolve({ results: [], errors: [] })
        }
        const error: ImportFileError = {
          id: 'err',
          name: item.file.name,
          message: 'decode failed',
          reason: 'decode-failed',
          assetId: item.assetId,
        }
        options?.onError?.(item.assetId, error)
        return Promise.resolve({ results: [], errors: [error] })
      },
    )
    await importPhotoFiles([
      new File([new Uint8Array([1])], 'bad.jpg', { type: 'image/jpeg' }),
    ])
    expect(getSelectedAssetId()).toBe('other-asset')
  })

  it('onError remembers the decode failure in the folder manifest', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    const mark = vi.spyOn(folderManifestWrite, 'tryMarkManifestDecodeFailed')
    runImportBatch.mockImplementation(
      (
        items: { assetId: string; file: File }[],
        options?: {
          onError?: (assetId: string, error: ImportFileError) => void
        },
      ) => {
        for (const item of items) {
          options?.onError?.(item.assetId, {
            id: `err-${item.assetId}`,
            name: item.file.name,
            message: 'decode failed',
            reason: 'decode-failed',
            assetId: item.assetId,
          })
        }
        return Promise.resolve({ results: [], errors: [] })
      },
    )
    await importPhotoFiles([
      new File([new Uint8Array([1])], 'bad.jpg', { type: 'image/jpeg' }),
    ])
    expect(mark).toHaveBeenCalledTimes(1)
  })

  it('a HEIC Chrome cannot open is remembered in the folder manifest, written at once (a reload in the middle of a read)', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    const mark = vi.spyOn(folderManifestWrite, 'tryMarkManifestDecodeFailed')
    const flush = vi.spyOn(entryIndex, 'flushFolderManifestPatches')
    runImportBatch.mockResolvedValue({ results: [], errors: [] })
    await importPhotoFiles([
      new File([new Uint8Array([1])], 'a.jpg', { type: 'image/jpeg' }),
    ])
    expect(flush).not.toHaveBeenCalled()
    await importPhotoFiles([
      new File([heicBox()], 'phone.heic', { type: 'image/heic' }),
    ])
    expect(mark).toHaveBeenCalledTimes(1)
    expect(flush).toHaveBeenCalledTimes(1)
  })

  it('a HEIC named while its record still waits for the gallery flush is remembered with its identity (a reload keeps it out)', async () => {
    // no frame runs: every record of the read is still queued when the head check names the HEIC
    vi.stubGlobal('requestAnimationFrame', (): number => 1)
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
    const patch = vi
      .spyOn(entryIndex, 'patchManifestDecodeFailed')
      .mockResolvedValue({ ok: true, value: undefined })
    vi.spyOn(entryIndex, 'flushFolderManifestPatches').mockResolvedValue({
      ok: true,
      value: undefined,
    })
    runImportBatch.mockResolvedValue({ results: [], errors: [] })
    const heic = new File([heicBox()], 'zz-phone.heic', {
      type: 'image/heic',
      lastModified: 1_700_000_000_000,
    })
    await importPhotoFiles(
      [new File([new Uint8Array([1])], 'a.jpg', { type: 'image/jpeg' }), heic],
      { libraryBacked: true, sourceRootId: 'root-trip', source: 'folder' },
    )
    expect(patch).toHaveBeenCalledTimes(1)
    expect(patch).toHaveBeenCalledWith(
      'root-trip',
      expect.objectContaining({
        relativePath: 'zz-phone.heic',
        byteSize: heic.size,
        mtimeMs: heic.lastModified,
      }),
    )
  })

  it('onError removes a pending decode failure from the gallery', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    runImportBatch.mockImplementation(
      (
        items: { assetId: string; file: File }[],
        options?: {
          onError?: (assetId: string, error: ImportFileError) => void
        },
      ) => {
        const item = items[0]
        if (!item) {
          return Promise.resolve({ results: [], errors: [] })
        }
        setSelectedAssetId(item.assetId)
        const error: ImportFileError = {
          id: 'err',
          name: item.file.name,
          message: 'decode failed',
          reason: 'decode-failed',
          assetId: item.assetId,
        }
        options?.onError?.(item.assetId, error)
        return Promise.resolve({ results: [], errors: [error] })
      },
    )

    const file = new File([new Uint8Array([1])], 'bad.jpg', {
      type: 'image/jpeg',
    })
    const onDecodeError = vi.fn()
    const result = await importPhotoFiles([file], { onDecodeError })
    for (const cb of callbacks) {
      cb(0)
    }
    expect(result.imported).toBe(0)
    expect(getGalleryIdsSnapshot()).toEqual([])
    expect(getSelectedAssetId()).toBeNull()
    expect(getAssetSource(result.errors[0]?.assetId ?? '')).toBeUndefined()
    expect(onDecodeError).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: 'decode-failed',
        name: 'bad.jpg',
      }),
    )
  })

  it('onError keeps a bad-data photo while a making that places it runs, and drops it once it is done', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    runImportBatch.mockImplementation(
      (
        items: { assetId: string; file: File }[],
        options?: {
          onError?: (assetId: string, error: ImportFileError) => void
        },
      ) => {
        const item = items[0]
        if (!item) {
          return Promise.resolve({ results: [], errors: [] })
        }
        const error: ImportFileError = {
          id: `err-${item.assetId}`,
          name: item.file.name,
          message: 'decode failed',
          reason: 'decode-failed',
          assetId: item.assetId,
        }
        options?.onError?.(item.assetId, error)
        return Promise.resolve({ results: [], errors: [error] })
      },
    )
    const bad = (name: string) =>
      new File([new Uint8Array([1])], name, { type: 'image/jpeg' })
    try {
      beginMaking(1)
      const read = await importPhotoFiles([bad('read.jpg')])
      const kept = read.errors[0]?.assetId ?? ''
      // its tile's thumb ask may fail it before the making places it: it stays, as placed ones do
      expect(getGalleryIdsSnapshot()).toEqual([kept])
      expect(getAssetSource(kept)).toBeDefined()

      finishMaking()
      const late = await importPhotoFiles([bad('late.jpg')])
      expect(late.errors).toHaveLength(1)
      expect(getGalleryIdsSnapshot()).toEqual([kept])
    } finally {
      clearMaking()
    }
  })

  it('onError keeps a placed bad-data photo in its frame, gallery and undo', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        callbacks.push(cb)
        return callbacks.length
      },
    )
    runImportBatch.mockImplementation(
      (
        items: { assetId: string; file: File }[],
        options?: {
          onError?: (assetId: string, error: ImportFileError) => void
        },
      ) => {
        const item = items[0]
        if (!item) {
          return Promise.resolve({ results: [], errors: [] })
        }
        for (const cb of callbacks.splice(0)) {
          cb(0)
        }
        setSelectedAssetId(item.assetId)
        const spreadId = getBookStoreSnapshot().book.spreads[0]?.id
        const frameId = getBookStoreSnapshot().book.spreads[0]?.frames[0]?.id
        assert.ok(spreadId)
        assert.ok(frameId)
        dispatchBookOp({
          type: 'place',
          spreadId,
          frameId,
          assetId: item.assetId,
        })
        setFrameSource({ spreadId, frameId })
        expect(getGalleryIdsSnapshot()).toContain(item.assetId)
        expect(getPlacementCountSnapshot(item.assetId)).toBe(1)

        const error: ImportFileError = {
          id: 'err',
          name: item.file.name,
          message: 'decode failed',
          reason: 'decode-failed',
          assetId: item.assetId,
        }
        options?.onError?.(item.assetId, error)
        return Promise.resolve({ results: [], errors: [error] })
      },
    )

    const mark = vi.spyOn(folderManifestWrite, 'tryMarkManifestDecodeFailed')
    const onDecodeError = vi.fn()
    const result = await importPhotoFiles(
      [new File([new Uint8Array([1])], 'late.jpg', { type: 'image/jpeg' })],
      { onDecodeError },
    )
    for (const cb of callbacks) {
      cb(0)
    }
    const assetId = result.errors[0]?.assetId ?? ''
    // Bad data is still reported and remembered, but a placed photo follows
    // the rescan's "keep placed" rule: no unplacing, no undo wipe.
    expect(onDecodeError).toHaveBeenCalledTimes(1)
    expect(mark).toHaveBeenCalledTimes(1)
    expect(getGalleryIdsSnapshot()).toEqual([assetId])
    expect(getPlacementCountSnapshot(assetId)).toBe(1)
    expect(getHistorySnapshot().canUndo).toBe(true)
    expect(getFrameSource()).not.toBeNull()
    expect(getAssetSource(assetId)).toBeDefined()
  })

  it('a placed new photo whose first decode fails to read stays placed, undoable and not blacklisted', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    // The real pool: the worker could not read the file body (drive
    // unplugged, share hiccup, file changed during the read).
    mockWorkerFailure('The requested file could not be read', {
      readFailed: true,
    })
    const actual =
      await vi.importActual<typeof import('../photo/assetPool')>(
        '../photo/assetPool',
      )
    runImportBatch.mockImplementation(
      (
        items: { assetId: string; file: File }[],
        options: Parameters<typeof actual.runImportBatch>[1],
      ) => {
        // Fill book placed the photo before its first decode ran.
        const item = items[0]
        const spreadId = getBookStoreSnapshot().book.spreads[0]?.id
        const frameId = getBookStoreSnapshot().book.spreads[0]?.frames[0]?.id
        assert.ok(item)
        assert.ok(spreadId)
        assert.ok(frameId)
        dispatchBookOp({
          type: 'place',
          spreadId,
          frameId,
          assetId: item.assetId,
        })
        return actual.runImportBatch(items, {
          ...options,
          priority: 'visible',
        })
      },
    )
    const mark = vi.spyOn(folderManifestWrite, 'tryMarkManifestDecodeFailed')
    const onDecodeError = vi.fn()
    try {
      await importPhotoFiles(
        [new File([new Uint8Array([1])], 'flaky.jpg', { type: 'image/jpeg' })],
        { onDecodeError },
      )
      const assetId = getGalleryIdsSnapshot()[0] ?? ''
      expect(assetId).not.toBe('')
      expect(getPlacementCountSnapshot(assetId)).toBe(1)
      expect(getHistorySnapshot().canUndo).toBe(true)
      expect(getAssetSource(assetId)).toBeDefined()
      expect(mark).not.toHaveBeenCalled()
      expect(onDecodeError).not.toHaveBeenCalled()
    } finally {
      actual.resetAssetPool()
    }
  })

  it('does not double-enqueue session gallery without listAlreadyEnqueued', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    runImportBatch.mockResolvedValue({ results: [], errors: [] })
    const enqueueSpy = vi.spyOn(
      await import('./bookStore'),
      'enqueueGalleryAssets',
    )
    const jpeg = new File([new Uint8Array([1])], 'solo.jpg', {
      type: 'image/jpeg',
    })
    await importPhotoFiles([jpeg], { libraryBacked: false })
    expect(getGalleryIdsSnapshot()).toHaveLength(1)
    expect(enqueueSpy).toHaveBeenCalledTimes(1)
    enqueueSpy.mockRestore()
  })

  it('listAlreadyEnqueued mints session placeholders for new files', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    runImportBatch.mockResolvedValue({ results: [], errors: [] })
    const jpeg = new File([new Uint8Array([1])], 'new.jpg', {
      type: 'image/jpeg',
    })
    await importPhotoFiles([jpeg], { listAlreadyEnqueued: true })
    expect(getGalleryIdsSnapshot()).toHaveLength(1)
    const id = getGalleryIdsSnapshot()[0] ?? ''
    expect(getBookStoreSnapshot().sessionMeta.get(id)).toEqual(
      expect.objectContaining({ name: 'new.jpg', correctedWidth: 1 }),
    )
  })

  it('onError keeps HEIC gallery placeholders after decode failure', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    runImportBatch.mockImplementation(
      (
        items: { assetId: string; file: File }[],
        options?: {
          onError?: (assetId: string, error: ImportFileError) => void
        },
      ) => {
        const item = items.find((entry) => entry.file.name === 'phone.heic')
        if (item) {
          options?.onError?.(item.assetId, {
            id: 'heic-err',
            name: 'phone.heic',
            message: 'unsupported',
            reason: 'heic',
            assetId: item.assetId,
          })
        }
        return Promise.resolve({ results: [], errors: [] })
      },
    )
    const heic = new File([new Uint8Array([1])], 'phone.heic', {
      type: 'image/heic',
    })
    const onDecodeError = vi.fn()
    const result = await importPhotoFiles([heic], { onDecodeError })
    expect(result.errors).toEqual([])
    expect(getGalleryIdsSnapshot()).toHaveLength(1)
    // the placeholder stays, and the failure is still listed (`not added`)
    expect(onDecodeError).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'heic-err', reason: 'heic' }),
    )
  })

  it('names a HEIC Chrome cannot open at import, keeps it out of the gallery and queues no decode for it (thumbs-for-drawn-tiles)', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    runImportBatch.mockResolvedValue({ results: [], errors: [] })
    const boxed = new File([heicBox()], 'zz-phone.heic', { type: 'image/heic' })
    // named `.heic`, no HEIC box: left to its decode as before
    const renamed = new File([new Uint8Array([0xff, 0xd8])], 'renamed.heic', {
      type: 'image/heic',
    })
    const jpeg = new File([new Uint8Array([1])], 'a.jpg', {
      type: 'image/jpeg',
    })
    const onDecodeError = vi.fn()
    const onProgress = vi.fn()
    const result = await importPhotoFiles([jpeg, boxed, renamed], {
      onDecodeError,
      onProgress,
    })
    // the named HEIC is no photo of the tray; the JPEG and the renamed file are
    const names = getGalleryIdsSnapshot().map(
      (id) => getBookStoreSnapshot().sessionMeta.get(id)?.name,
    )
    expect(names).toEqual(['a.jpg', 'renamed.heic'])
    const queued = (runImportBatch.mock.calls[0]?.[0] as { file: File }[]).map(
      ({ file }) => file.name,
    )
    expect(queued).toEqual(['a.jpg', 'renamed.heic'])
    expect(onDecodeError).toHaveBeenCalledTimes(1)
    expect(onDecodeError).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'zz-phone.heic', reason: 'heic' }),
    )
    expect(result.errors).toEqual([onDecodeError.mock.calls[0]?.[0]])
    // the batch's progress counts the named HEIC as done
    const report = need(
      runImportBatch.mock.calls[0]?.[1] as {
        onProgress: (state: {
          total: number
          completed: number
          errors: ImportFileError[]
          running: boolean
        }) => void
      },
    )
    report.onProgress({ total: 2, completed: 2, errors: [], running: false })
    expect(onProgress).toHaveBeenLastCalledWith(
      expect.objectContaining({
        total: 3,
        completed: 3,
        errors: result.errors,
      }),
    )
  })

  it('all files damaged: every HEIC is named, none is a photo, no decode is queued and the progress ends', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    const onDecodeError = vi.fn()
    const onProgress = vi.fn()
    const files = ['a.heic', 'b.heic'].map(
      (name) => new File([heicBox()], name, { type: 'image/heic' }),
    )
    const result = await importPhotoFiles(files, { onDecodeError, onProgress })
    expect(runImportBatch).not.toHaveBeenCalled()
    expect(result.errors.map((error) => error.name)).toEqual([
      'a.heic',
      'b.heic',
    ])
    expect(onDecodeError).toHaveBeenCalledTimes(2)
    // none of them is offered as a photo
    expect(getGalleryIdsSnapshot()).toEqual([])
    expect(getBookStoreSnapshot().sessionMeta.size).toBe(0)
    expect(onProgress).toHaveBeenLastCalledWith({
      total: 2,
      completed: 2,
      errors: result.errors,
      running: false,
    })
  })

  it('left during the HEIC head check: nothing is named or decoded for the book left', async () => {
    resetBookStore({
      book: makeBook({ id: 'book-a' }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    let readHead: (() => void) | undefined
    const heic = new File([heicBox()], 'phone.heic', { type: 'image/heic' })
    const held = new Blob([heicBox()])
    held.arrayBuffer = () =>
      new Promise<ArrayBuffer>((resolve) => {
        readHead = () => {
          resolve(heicBox().buffer)
        }
      })
    heic.slice = () => held
    const onDecodeError = vi.fn()
    const done = importPhotoFiles([heic], { onDecodeError })
    await vi.waitFor(() => {
      expect(readHead).toBeDefined()
    })
    openBookB()
    need(readHead)()
    const result = await done
    expect(result).toEqual({ imported: 0, errors: [], skipped: 0 })
    expect(onDecodeError).not.toHaveBeenCalled()
    expect(runImportBatch).not.toHaveBeenCalled()
  })

  it('marks signature-sniffed HEIC files for lazy decode', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    runImportBatch.mockResolvedValue({ results: [], errors: [] })
    const size = 20
    const bytes = new Uint8Array(size)
    bytes[0] = 0
    bytes[1] = 0
    bytes[2] = 0
    bytes[3] = size
    bytes.set([0x66, 0x74, 0x79, 0x70], 4)
    bytes.set([0x68, 0x65, 0x69, 0x63], 8)
    const nameless = new File([bytes], 'IMG_0042', {
      type: 'application/octet-stream',
    })
    const { isKnownHeicFile } = await import('../photo/heic')
    await importPhotoFiles([nameless])
    expect(isKnownHeicFile(nameless)).toBe(true)
  })

  it('enqueues session placeholder meta before decode', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    let metaAtBatch: { name?: string; correctedWidth?: number } | undefined
    runImportBatch.mockImplementation((items: { assetId: string }[]) => {
      const id = items[0]?.assetId
      if (id) {
        metaAtBatch = getBookStoreSnapshot().sessionMeta.get(id)
      }
      return Promise.resolve({ results: [], errors: [] })
    })
    await importPhotoFiles([
      new File([new Uint8Array([1])], 'sess.jpg', { type: 'image/jpeg' }),
    ])
    expect(metaAtBatch).toEqual(
      expect.objectContaining({
        name: 'sess.jpg',
        correctedWidth: 1,
        correctedHeight: 1,
        orientation: 1,
        aspect: 1,
      }),
    )
  })
})

interface HeldBatch {
  assetId: string
  onResult: (result: {
    assetId: string
    name: string
    correctedWidth: number
    correctedHeight: number
    orientation: number
    previewBuffer: ArrayBuffer
    previewMimeType: string
    workingBuffer?: ArrayBuffer
    workingMimeType?: string
  }) => void
  onError: (assetId: string, error: ImportFileError) => void
  finish: () => void
}

/** The import's decode batch, held until the test lets it end. */
function holdImportBatch(): Promise<HeldBatch> {
  return new Promise((resolveHeld) => {
    runImportBatch.mockImplementation(
      (
        items: { assetId: string }[],
        options: Pick<HeldBatch, 'onResult' | 'onError'>,
      ) =>
        new Promise((finished) => {
          resolveHeld({
            assetId: items[0]?.assetId ?? '',
            onResult: options.onResult,
            onError: options.onError,
            finish: () => {
              finished({ results: [], errors: [] })
            },
          })
        }),
    )
  })
}

/** A 20-byte `ftyp heic` box: a HEIC by its head, which no decoder in Chrome opens. */
function heicBox(): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(20)
  bytes.set([0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63])
  return bytes
}

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}

/** Book B opens; it holds the photo id `sharedId` for a file of its own when given. */
function openBookB(sharedId?: string): void {
  resetBookStore({
    book: makeBook({
      id: 'book-b',
      ...(sharedId === undefined
        ? {}
        : { gallery: [sharedId], assets: { [sharedId]: {} } }),
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

describe('importPhotoFiles: work that ends after its book was left', () => {
  afterEach(async () => {
    await awaitPendingHashes()
    resetBookStore()
    resetThumbCache()
    resetAssetSources()
    runImportBatch.mockReset()
    seedWorkingPreview.mockReset()
    seedWorkingPreview.mockResolvedValue(undefined)
    runJpegHeadPass.mockReset()
    runJpegHeadPass.mockResolvedValue(undefined)
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('a decode that ends in book B leaves B no thumb, tier seed, file or dims', async () => {
    resetBookStore({
      book: makeBook({ id: 'book-a' }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:late')
    const held = holdImportBatch()
    const done = importPhotoFiles([
      new File([new Uint8Array([1])], 'IMG_0001.png', { type: 'image/png' }),
    ])
    const batch = await held
    openBookB()

    batch.onResult({
      assetId: batch.assetId,
      name: 'IMG_0001.png',
      correctedWidth: 40,
      correctedHeight: 20,
      orientation: 1,
      previewBuffer: new Uint8Array([9]).buffer,
      previewMimeType: 'image/png',
      workingBuffer: new Uint8Array([8]).buffer,
      workingMimeType: 'image/png',
    })
    batch.finish()
    await done

    expect(getThumbUrl(batch.assetId)).toBeUndefined()
    expect(getAssetSource(batch.assetId)).toBeUndefined()
    expect(seedWorkingPreview).not.toHaveBeenCalled()
    expect(getBookStoreSnapshot().sessionMeta.has(batch.assetId)).toBe(false)
  })

  it("a decode failure that ends in book B never removes B's photo of the same id", async () => {
    resetBookStore({
      book: makeBook({ id: 'book-a' }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const held = holdImportBatch()
    const done = importPhotoFiles([
      new File([new Uint8Array([1])], 'IMG_0001.png', { type: 'image/png' }),
    ])
    const batch = await held
    openBookB(batch.assetId)

    batch.onError(batch.assetId, {
      id: 'err-late',
      name: 'IMG_0001.png',
      message: 'decode failed',
      reason: 'decode-failed',
      assetId: batch.assetId,
    })
    batch.finish()
    await done

    expect(getGalleryIdsSnapshot()).toEqual([batch.assetId])
  })

  it('left during the HEIC sniff: B gets no row, file or decode of the import', async () => {
    resetBookStore({
      book: makeBook({ id: 'book-a' }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    let readHead: (() => void) | undefined
    const nameless = new File([new Uint8Array([1])], 'IMG_0042', {
      type: 'application/octet-stream',
    })
    const head = new Uint8Array(20)
    head.set([0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63])
    const heldHead = new Blob([head])
    heldHead.arrayBuffer = () =>
      new Promise<ArrayBuffer>((resolve) => {
        readHead = () => {
          resolve(head.buffer)
        }
      })
    nameless.slice = () => heldHead
    const done = importPhotoFiles([nameless])
    await vi.waitFor(() => {
      expect(readHead).toBeDefined()
    })
    openBookB()
    assert(readHead !== undefined)
    readHead()
    const result = await done

    expect(result.imported).toBe(0)
    expect(runImportBatch).not.toHaveBeenCalled()
    expect(getGalleryIdsSnapshot()).toEqual([])
  })
})
