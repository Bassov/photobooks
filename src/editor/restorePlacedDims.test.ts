import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { resetAssetSources, retainAssetSource } from '../photo/assetSources'
import {
  getAssetPixelSizeSnapshot,
  getSpreadPaintSnapshot,
  resetBookStore,
  setAssetSessionMeta,
} from './bookStore'
import * as folderManifestWrite from './folderManifestWrite'
import { restoreAspectFromPreview } from './previewAspect'
import { restorePlacedPixelSizes } from './restorePlacedDims'

const parseJpegHead = vi.hoisted(() => vi.fn())
const processAsset = vi.hoisted(() => vi.fn())

vi.mock('../assets/extractAssetMetadata', () => ({
  extractAssetMetadata: () => Promise.resolve({}),
}))

vi.mock('../photo/jpegHead', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../photo/jpegHead')>()
  return {
    ...actual,
    parseJpegHead: (...args: unknown[]): unknown => parseJpegHead(...args),
  }
})

vi.mock('../photo/assetPool', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../photo/assetPool')>()
  return {
    ...actual,
    processAsset: (...args: unknown[]): unknown => processAsset(...args),
  }
})

/** Minimal JPEG with an SOF0 of the given size (the cached thumb). */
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

const identity = { sourceRootId: 'root-1', byteSize: 10, mtimeMs: 5 }

function file(name: string, type: string): File {
  return new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], name, { type })
}

const lowDpi = () =>
  getSpreadPaintSnapshot('spread-1')?.resolved.items[0]?.lowDpi

describe('restorePlacedPixelSizes', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    parseJpegHead.mockReset()
    parseJpegHead.mockResolvedValue({
      thumbJpeg: null,
      width: 6000,
      height: 4000,
      orientation: 1,
      correctedWidth: 6000,
      correctedHeight: 4000,
    })
    processAsset.mockReset()
    resetAssetSources()
    // Reloaded book: `big` fills a 300 mm page, `loose` sits in the gallery
    // only; the folder manifest had no size for either (session meta empty).
    resetBookStore({
      book: makeBook({
        assets: {
          big: { ...identity, relativePath: 'big.jpg' },
          loose: { ...identity, relativePath: 'loose.jpg' },
        },
        gallery: ['big', 'loose'],
        spreads: [
          makeSpread({
            frames: [
              makeFrame({
                rect: { x: 0, y: 0, width: 300, height: 300 },
                assetId: 'big',
              }),
            ],
          }),
        ],
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    retainAssetSource('big', file('big.jpg', 'image/jpeg'))
    retainAssetSource('loose', file('loose.jpg', 'image/jpeg'))
  })

  afterEach(() => {
    resetBookStore()
    resetAssetSources()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('a placed JPEG known only by its cached thumb reads its real size from the file header', async () => {
    const patch = vi.spyOn(folderManifestWrite, 'tryPatchManifestFromAsset')
    restoreAspectFromPreview('big', jpegSof(320, 213), 'image/jpeg')
    expect(getAssetPixelSizeSnapshot('big')).toBeUndefined()

    await restorePlacedPixelSizes()

    expect(getAssetPixelSizeSnapshot('big')).toEqual({
      widthPx: 6000,
      heightPx: 4000,
    })
    expect(lowDpi()).toBeUndefined()
    // The manifest learns the size, so the next reload starts with it.
    expect(patch).toHaveBeenCalledWith(
      expect.objectContaining({ relativePath: 'big.jpg' }),
      { width: 6000, height: 4000, orientation: 1 },
    )
  })

  it('reads only placed photos, never every gallery file', async () => {
    await restorePlacedPixelSizes()

    expect(parseJpegHead).toHaveBeenCalledTimes(1)
    expect(getAssetPixelSizeSnapshot('loose')).toBeUndefined()
  })

  it('leaves a placed photo with real dims untouched', async () => {
    setAssetSessionMeta('big', {
      name: 'big.jpg',
      correctedWidth: 4000,
      correctedHeight: 3000,
      orientation: 1,
      aspect: 4 / 3,
    })

    await restorePlacedPixelSizes()

    expect(parseJpegHead).not.toHaveBeenCalled()
    expect(getAssetPixelSizeSnapshot('big')).toEqual({
      widthPx: 4000,
      heightPx: 3000,
    })
  })

  it('decodes a placed non-JPEG for its size in the worker', async () => {
    retainAssetSource('big', file('big.png', 'image/png'))
    processAsset.mockResolvedValue({
      correctedWidth: 5000,
      correctedHeight: 2500,
      orientation: 1,
    })

    await restorePlacedPixelSizes()

    expect(processAsset).toHaveBeenCalledWith(
      expect.objectContaining({ assetId: 'big:dims', maxEdge: 64 }),
    )
    expect(parseJpegHead).not.toHaveBeenCalled()
    expect(getAssetPixelSizeSnapshot('big')).toEqual({
      widthPx: 5000,
      heightPx: 2500,
    })
  })

  it('a failed non-JPEG decode keeps the size unknown without throwing', async () => {
    retainAssetSource('big', file('big.png', 'image/png'))
    processAsset.mockRejectedValue(new Error('decode failed'))

    await expect(restorePlacedPixelSizes()).resolves.toBeUndefined()
    expect(getAssetPixelSizeSnapshot('big')).toBeUndefined()
  })

  it('skips a placed photo whose file is not reachable', async () => {
    resetAssetSources()

    await restorePlacedPixelSizes()

    expect(parseJpegHead).not.toHaveBeenCalled()
    expect(processAsset).not.toHaveBeenCalled()
  })

  it('stops when the restore is cancelled', async () => {
    await restorePlacedPixelSizes(() => true)

    expect(parseJpegHead).not.toHaveBeenCalled()
    expect(getAssetPixelSizeSnapshot('big')).toBeUndefined()
  })
})
