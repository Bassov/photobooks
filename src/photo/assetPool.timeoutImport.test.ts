import { afterEach, describe, expect, it, vi } from 'vitest'

import { getGalleryIdsSnapshot, resetBookStore } from '../editor/bookStore'
import * as folderManifestWrite from '../editor/folderManifestWrite'
import { importPhotoFiles } from '../editor/importPhotos'
import { awaitPendingHashes } from '../editor/pendingHashes'
import { resetThumbCache } from '../editor/thumbCache'
import { DECODE_JOB_TIMEOUT_MS, resetAssetPool } from './assetPool'
import { getAssetSource, resetAssetSources } from './assetSources'

// The JPEG head pass is fire-and-forget (lazy exifr); keep it out of the run.
vi.mock('../editor/jpegHeadPass', () => ({
  runJpegHeadPass: () => Promise.resolve(undefined),
}))

// The real batch, run as visible: a prefetch decode of a tile nobody shows
// is deferred and would never reach the worker here.
vi.mock('./assetPool', async () => {
  const actual =
    await vi.importActual<typeof import('./assetPool')>('./assetPool')
  return {
    ...actual,
    runImportBatch: (
      items: Parameters<typeof actual.runImportBatch>[0],
      options: Parameters<typeof actual.runImportBatch>[1],
    ) => actual.runImportBatch(items, { ...options, priority: 'visible' }),
  }
})

/** A decode worker that takes every job and never answers. */
let posted = 0
class HangingWorker {
  addEventListener = vi.fn()
  removeEventListener = vi.fn()
  terminate = vi.fn()

  postMessage(): void {
    posted += 1
  }
}

describe('importPhotoFiles with a decode that times out', () => {
  afterEach(async () => {
    resetAssetPool()
    vi.useRealTimers()
    await awaitPendingHashes()
    resetBookStore()
    resetThumbCache()
    resetAssetSources()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('keeps the photo in the gallery and out of the manifest decode-failed list, as for a read failure', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    // A slow file (cloud placeholder, NAS over Wi-Fi): the worker never
    // replies within the job timeout.
    vi.stubGlobal('Worker', HangingWorker)
    const mark = vi.spyOn(folderManifestWrite, 'tryMarkManifestDecodeFailed')
    const onDecodeError = vi.fn()

    const imported = importPhotoFiles(
      [new File([new Uint8Array([1])], 'slow.jpg', { type: 'image/jpeg' })],
      { onDecodeError },
    )
    // Let the batch reach the worker, then run out the job's timeout.
    await vi.advanceTimersByTimeAsync(0)
    expect(posted).toBe(1)
    await vi.advanceTimersByTimeAsync(DECODE_JOB_TIMEOUT_MS)
    const result = await imported

    const assetId = getGalleryIdsSnapshot()[0] ?? ''
    expect(assetId).not.toBe('')
    expect(getAssetSource(assetId)).toBeDefined()
    expect(result.errors).toEqual([])
    expect(onDecodeError).not.toHaveBeenCalled()
    expect(mark).not.toHaveBeenCalled()
  })
})
