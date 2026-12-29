import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { processAsset } from '../photo/assetPool'
import {
  getAssetAspectSnapshot,
  getAssetPixelSizeSnapshot,
  getBookStoreSnapshot,
  getSpreadPaintSnapshot,
  resetBookStore,
  setAssetSessionMeta,
} from './bookStore'
import { enqueueManifestGalleryList } from './enqueueScannedGalleryList'
import {
  restoreAspectFromDecode,
  restoreAspectFromImage,
  restoreAspectFromPreview,
} from './previewAspect'

vi.mock('../photo/assetPool', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../photo/assetPool')>()),
  processAsset: vi.fn(),
}))

const processAssetMock = vi.mocked(processAsset)

/** Stands in for the global `Worker` so the preview path may use the photo worker. */
class FakeWorker {
  readonly fake = true
}

/** Minimal JPEG with an SOF0 of the given size. */
function jpegSof(width: number, height: number): ArrayBuffer {
  return new Uint8Array([
    0xff,
    0xd8,
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08,
    height >> 8,
    height & 0xff,
    width >> 8,
    width & 0xff,
    0x03,
    0x01,
    0x11,
    0x00,
    0x02,
    0x11,
    0x00,
    0x03,
    0x11,
    0x00,
    0xff,
    0xd9,
  ]).buffer
}

const syncFrames = () => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0)
    return 1
  })
}

describe('restoreAspectFromPreview', () => {
  const meta = () => getBookStoreSnapshot().sessionMeta.get('a1')

  beforeEach(() => {
    resetBookStore()
    syncFrames()
    processAssetMock.mockReset()
  })

  afterEach(() => {
    resetBookStore()
    vi.unstubAllGlobals()
  })

  // Was: the thumb's SOF size (200×100) became the photo's corrected dims
  // (review-f15). The thumbnail now restores only the aspect.
  it('restores only the aspect from a JPEG thumb; the dims stay unknown', () => {
    restoreAspectFromPreview('a1', jpegSof(200, 100), 'image/jpeg')
    expect(getAssetAspectSnapshot('a1')).toBe(2)
    expect(meta()).toMatchObject({ correctedWidth: 1, correctedHeight: 1 })
    expect(getAssetPixelSizeSnapshot('a1')).toBeUndefined()
  })

  it('does not overwrite known corrected dimensions', () => {
    restoreAspectFromDecode('a1', 6000, 3000)
    restoreAspectFromPreview('a1', jpegSof(50, 50), 'image/jpeg')
    expect(getAssetAspectSnapshot('a1')).toBe(2)
    expect(getAssetPixelSizeSnapshot('a1')).toEqual({
      widthPx: 6000,
      heightPx: 3000,
    })
  })

  it('reads the SOF of image/jpg and of a +jpeg type without the worker', () => {
    vi.stubGlobal('Worker', FakeWorker)
    restoreAspectFromPreview('a1', jpegSof(300, 100), 'image/jpg')
    expect(getAssetAspectSnapshot('a1')).toBe(3)

    resetBookStore()
    restoreAspectFromPreview('a1', jpegSof(100, 400), 'image/x-custom+jpeg')
    expect(getAssetAspectSnapshot('a1')).toBe(0.25)
    expect(processAssetMock).not.toHaveBeenCalled()
  })

  describe('through the photo worker', () => {
    beforeEach(() => {
      vi.stubGlobal('Worker', FakeWorker)
    })

    it('decodes a non-JPEG preview small in the background and takes its aspect', async () => {
      processAssetMock.mockResolvedValue({
        correctedWidth: 300,
        correctedHeight: 100,
      } as never)
      const buffer = jpegSof(10, 10)

      restoreAspectFromPreview('a1', buffer, 'image/png')

      // A PNG is never SOF-parsed, even when its bytes look like a JPEG.
      expect(meta()).toBeUndefined()
      expect(processAssetMock).toHaveBeenCalledTimes(1)
      const request = processAssetMock.mock.calls[0]?.[0]
      expect(request).toEqual({
        assetId: 'a1:aspect',
        file: expect.any(File) as File,
        priority: 'background',
        maxEdge: 64,
      })
      expect(request?.file.name).toBe('a1')
      expect(request?.file.type).toBe('image/png')
      expect(request?.file.size).toBe(buffer.byteLength)

      await vi.waitFor(() => {
        expect(getAssetAspectSnapshot('a1')).toBe(3)
      })
    })

    it('hands a JPEG with no readable SOF to the worker', () => {
      processAssetMock.mockReturnValue(new Promise(() => undefined))

      restoreAspectFromPreview('a1', new ArrayBuffer(8), 'image/jpeg')

      expect(processAssetMock).toHaveBeenCalledTimes(1)
      expect(meta()).toBeUndefined()
    })

    it('keeps the default aspect when the worker decode fails', async () => {
      processAssetMock.mockRejectedValue(new Error('decode failed'))

      restoreAspectFromPreview('a1', new ArrayBuffer(8), 'image/webp')

      expect(processAssetMock).toHaveBeenCalledTimes(1)
      await Promise.resolve()
      expect(meta()).toBeUndefined()
    })

    it('skips the worker once real dims are known', () => {
      restoreAspectFromDecode('a1', 600, 300)

      restoreAspectFromPreview('a1', new ArrayBuffer(8), 'image/png')

      expect(processAssetMock).not.toHaveBeenCalled()
    })

    it('skips the worker where there is none', () => {
      vi.stubGlobal('Worker', undefined)

      restoreAspectFromPreview('a1', new ArrayBuffer(8), 'image/png')

      expect(processAssetMock).not.toHaveBeenCalled()
      expect(meta()).toBeUndefined()
    })
  })
})

describe('restoreAspectFromDecode', () => {
  const meta = () => getBookStoreSnapshot().sessionMeta.get('a1')

  beforeEach(() => {
    resetBookStore()
    syncFrames()
  })

  afterEach(() => {
    resetBookStore()
    vi.unstubAllGlobals()
  })

  it('ignores a decode with no width or no height', () => {
    restoreAspectFromDecode('a1', 0, 100)
    restoreAspectFromDecode('a1', 100, 0)
    restoreAspectFromDecode('a1', -100, 100)

    expect(meta()).toBeUndefined()
  })

  it('writes the decoded dims over a placeholder', () => {
    setAssetSessionMeta('a1', {
      name: 'p.jpg',
      correctedWidth: 1,
      correctedHeight: 1,
      orientation: 6,
      aspect: 1,
    })

    restoreAspectFromDecode('a1', 200, 100)

    expect(meta()).toEqual({
      name: 'p.jpg',
      correctedWidth: 200,
      correctedHeight: 100,
      orientation: 1,
      aspect: 2,
    })
  })

  it('treats dims with one unknown side as not real', () => {
    setAssetSessionMeta('a1', {
      name: 'p.jpg',
      correctedWidth: 1,
      correctedHeight: 500,
      orientation: 1,
      aspect: 1,
    })
    restoreAspectFromDecode('a1', 200, 100)
    expect(getAssetPixelSizeSnapshot('a1')).toEqual({
      widthPx: 200,
      heightPx: 100,
    })

    setAssetSessionMeta('a1', {
      name: 'p.jpg',
      correctedWidth: 500,
      correctedHeight: 1,
      orientation: 1,
      aspect: 1,
    })
    restoreAspectFromDecode('a1', 300, 100)
    expect(getAssetPixelSizeSnapshot('a1')).toEqual({
      widthPx: 300,
      heightPx: 100,
    })
  })

  it('keeps the first real decode', () => {
    restoreAspectFromDecode('a1', 200, 100)
    restoreAspectFromDecode('a1', 100, 400)

    expect(getAssetPixelSizeSnapshot('a1')).toEqual({
      widthPx: 200,
      heightPx: 100,
    })
  })

  it('names the photo by its id when the session name is empty', () => {
    setAssetSessionMeta('a1', {
      name: '',
      correctedWidth: 1,
      correctedHeight: 1,
      orientation: 1,
      aspect: 1,
    })

    restoreAspectFromDecode('a1', 200, 100)

    expect(meta()?.name).toBe('a1')
  })
})

describe('restoreAspectFromImage', () => {
  const meta = () => getBookStoreSnapshot().sessionMeta.get('a1')

  beforeEach(() => {
    resetBookStore()
    syncFrames()
  })

  afterEach(() => {
    resetBookStore()
    vi.unstubAllGlobals()
  })

  it('replaces a placeholder aspect and keeps the dims unknown', () => {
    setAssetSessionMeta('a1', {
      name: 'p.jpg',
      correctedWidth: 1,
      correctedHeight: 1,
      orientation: 6,
      aspect: 1,
    })

    restoreAspectFromImage('a1', 960, 1280)

    expect(meta()).toEqual({
      name: 'p.jpg',
      correctedWidth: 1,
      correctedHeight: 1,
      orientation: 6,
      aspect: 0.75,
    })
  })

  it('seeds an aspect for an asset with no session meta', () => {
    restoreAspectFromImage('a1', 1280, 853)

    expect(meta()).toEqual({
      name: 'a1',
      correctedWidth: 1,
      correctedHeight: 1,
      orientation: 1,
      aspect: 1280 / 853,
    })
  })

  it('names a reloaded asset with no session meta by its file, never its id', () => {
    resetBookStore({
      book: makeBook({
        assets: { a1: { relativePath: 'trip/slice-0005.png' } },
        gallery: ['a1'],
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })

    restoreAspectFromImage('a1', 1280, 853)
    expect(meta()?.name).toBe('slice-0005.png')

    resetBookStore()
    restoreAspectFromDecode('a1', 200, 100)
    expect(meta()?.name).toBe('a1')
  })

  it('keeps real decoded dims', () => {
    restoreAspectFromDecode('a1', 200, 100)

    restoreAspectFromImage('a1', 853, 1280)

    expect(getAssetAspectSnapshot('a1')).toBe(2)
  })

  it('keeps an aspect within tier rounding and replaces one past it', () => {
    restoreAspectFromImage('a1', 1280, 853)
    const first = meta()

    restoreAspectFromImage('a1', 320, 213)
    expect(meta()).toBe(first)

    restoreAspectFromImage('a1', 1280, 840)
    expect(getAssetAspectSnapshot('a1')).toBe(1280 / 840)
  })

  it('ignores an image with no decoded size', () => {
    restoreAspectFromImage('a1', 0, 1280)
    restoreAspectFromImage('a1', 1280, 0)

    expect(meta()).toBeUndefined()
  })
})

describe('reload: thumbnail size never wins over the real size (review-f15)', () => {
  /** Frames queued but not run, like a busy reload where meta drains later. */
  let frames: FrameRequestCallback[] = []
  const runFrames = () => {
    for (let i = 0; i < 50 && frames.length > 0; i += 1) {
      const due = frames
      frames = []
      for (const cb of due) {
        cb(0)
      }
    }
  }
  const manifest = {
    'big.jpg': { byteSize: 1, mtimeMs: 1, width: 6000, height: 4000 },
  }
  const lowDpi = () =>
    getSpreadPaintSnapshot('spread-1')?.resolved.items[0]?.lowDpi

  beforeEach(() => {
    frames = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frames.push(cb)
      return frames.length
    })
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
    // A reloaded book: the placed photo fills a 300 mm page; sessionMeta is empty.
    resetBookStore({
      book: makeBook({
        assets: { a: { sourceRootId: 'root-1', relativePath: 'big.jpg' } },
        gallery: ['a'],
        spreads: [
          makeSpread({
            frames: [
              makeFrame({
                rect: { x: 0, y: 0, width: 300, height: 300 },
                assetId: 'a',
              }),
            ],
          }),
        ],
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  })

  afterEach(() => {
    resetBookStore()
    vi.unstubAllGlobals()
  })

  it('a cached thumb hydrating before the queued manifest flush keeps 6000×4000', () => {
    enqueueManifestGalleryList('root-1', manifest)
    restoreAspectFromPreview('a', jpegSof(320, 213), 'image/jpeg')
    runFrames()

    expect(getAssetPixelSizeSnapshot('a')).toEqual({
      widthPx: 6000,
      heightPx: 4000,
    })
    expect(lowDpi()).toBeUndefined()
  })

  it('a thumb aspect that flushed first is replaced by the manifest size', () => {
    restoreAspectFromPreview('a', jpegSof(320, 213), 'image/jpeg')
    runFrames()
    enqueueManifestGalleryList('root-1', manifest)
    runFrames()

    expect(getAssetPixelSizeSnapshot('a')).toEqual({
      widthPx: 6000,
      heightPx: 4000,
    })
    expect(lowDpi()).toBeUndefined()
  })

  it('a photo known only by its thumb takes the real decode size; no low-res mark', () => {
    restoreAspectFromPreview('a', jpegSof(320, 213), 'image/jpeg')
    runFrames()
    expect(getAssetPixelSizeSnapshot('a')).toBeUndefined()

    restoreAspectFromDecode('a', 6000, 4000)
    runFrames()

    expect(getAssetPixelSizeSnapshot('a')).toEqual({
      widthPx: 6000,
      heightPx: 4000,
    })
    expect(lowDpi()).toBeUndefined()
  })

  it('a real decode stays: a later thumb or tier never replaces it', () => {
    restoreAspectFromDecode('a', 6000, 4000)
    restoreAspectFromPreview('a', jpegSof(320, 320), 'image/jpeg')
    restoreAspectFromImage('a', 1280, 1280)
    runFrames()

    expect(getAssetPixelSizeSnapshot('a')).toEqual({
      widthPx: 6000,
      heightPx: 4000,
    })
    expect(getAssetAspectSnapshot('a')).toBe(1.5)
  })
})
