import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { resetAssetSources, retainAssetSource } from '../photo/assetSources'
import {
  getAssetPixelSizeSnapshot,
  getBookStoreSnapshot,
  getSpreadPaintSnapshot,
  resetBookStore,
  setAssetSessionMeta,
} from './bookStore'
import * as folderManifestWrite from './folderManifestWrite'
import { restoreAspectFromPreview } from './previewAspect'
import { restoreMissingPixelSizes, SIZE_SLICE } from './restorePlacedDims'

const parseJpegHead = vi.hoisted(() => vi.fn())
const processAsset = vi.hoisted(() => vi.fn())
const yieldForPaint = vi.hoisted(() => vi.fn(() => Promise.resolve()))

vi.mock('./relink/yieldForPaint', () => ({ yieldForPaint }))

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

const running = (): boolean => false

/** A tray of two slices and one photo more, none measured; their ids in tray order. */
function bigTray(): string[] {
  const ids = Array.from(
    { length: SIZE_SLICE * 2 + 1 },
    (_, i) => `p${String(i)}`,
  )
  resetBookStore({
    book: makeBook({
      assets: Object.fromEntries(
        ids.map((id) => [id, { ...identity, relativePath: `${id}.jpg` }]),
      ),
      gallery: ids,
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  for (const id of ids) retainAssetSource(id, file(`${id}.jpg`, 'image/jpeg'))
  return ids
}

/** `id`'s real size is known (the manifest had it): the restore reads no file for it. */
function measured(id: string): void {
  setAssetSessionMeta(id, {
    name: `${id}.jpg`,
    correctedWidth: 4000,
    correctedHeight: 3000,
    orientation: 1,
    aspect: 4 / 3,
  })
}

const lowDpi = () =>
  getSpreadPaintSnapshot('spread-1')?.resolved.items[0]?.lowDpi

describe('restoreMissingPixelSizes', () => {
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
    yieldForPaint.mockClear()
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

    await restoreMissingPixelSizes(running, [])

    expect(getAssetPixelSizeSnapshot('big')).toEqual({
      widthPx: 6000,
      heightPx: 4000,
    })
    expect(lowDpi()).toBeUndefined()
    expect(processAsset).not.toHaveBeenCalled()
    // The manifest learns the size, so the next reload starts with it.
    expect(patch).toHaveBeenCalledWith(
      expect.objectContaining({ relativePath: 'big.jpg' }),
      { width: 6000, height: 4000, orientation: 1 },
    )
  })

  it('a tray photo the manifest has no size for reads it too (a reload lost its size patch), placed first', async () => {
    const patch = vi.spyOn(folderManifestWrite, 'tryPatchManifestFromAsset')

    await restoreMissingPixelSizes(running, [])

    expect(parseJpegHead).toHaveBeenCalledTimes(2)
    expect(getAssetPixelSizeSnapshot('loose')).toEqual({
      widthPx: 6000,
      heightPx: 4000,
    })
    expect(patch.mock.calls.map(([asset]) => asset?.relativePath)).toEqual([
      'big.jpg',
      'loose.jpg',
    ])
  })

  it('reads no file of a photo whose size is known, nor of one the rescan reads next', async () => {
    measured('loose')

    await restoreMissingPixelSizes(running, [{ relativePath: 'big.jpg' }])

    expect(parseJpegHead).not.toHaveBeenCalled()
    expect(getAssetPixelSizeSnapshot('big')).toBeUndefined()
  })

  it.each([
    ['its size', 6000, 4000, 1],
    ['a 1 px placeholder', 1, 1, 2],
  ])(
    'a tray photo whose book record keeps %s: the file is read only for a placeholder (a placed one is read anyway)',
    async (_label, widthPx, heightPx, reads) => {
      const { book } = getBookStoreSnapshot()
      resetBookStore({
        book: {
          ...book,
          assets: Object.fromEntries(
            Object.entries(book.assets).map(([id, asset]) => [
              id,
              { ...asset, widthPx, heightPx },
            ]),
          ),
        },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })

      await restoreMissingPixelSizes(running, [])

      expect(parseJpegHead).toHaveBeenCalledTimes(reads)
    },
  )

  it('measures a big tray slice by slice, handing the main thread back before each slice', async () => {
    const ids = bigTray()

    await restoreMissingPixelSizes(running, [])

    expect(parseJpegHead).toHaveBeenCalledTimes(ids.length)
    // the head pass yields after each photo; the restore once per slice (three)
    expect(yieldForPaint).toHaveBeenCalledTimes(ids.length + 3)
    expect(getAssetPixelSizeSnapshot(ids[SIZE_SLICE * 2] ?? '')).toEqual({
      widthPx: 6000,
      heightPx: 4000,
    })
  })

  it('stops while a slice looks its files up once the run is cancelled', async () => {
    bigTray()
    let asked = 0
    // the slice's start sees the run going, its first file's lookup sees it cancelled
    const cancelled = () => {
      asked += 1
      return asked > 1
    }

    await restoreMissingPixelSizes(cancelled, [])

    expect(parseJpegHead).not.toHaveBeenCalled()
  })

  it('stops at the next slice once the run is cancelled', async () => {
    const ids = bigTray()
    // cancelled once two slices are read: the third never starts
    const cancelled = () => parseJpegHead.mock.calls.length >= SIZE_SLICE * 2

    await restoreMissingPixelSizes(cancelled, [])

    expect(parseJpegHead).toHaveBeenCalledTimes(SIZE_SLICE * 2)
    expect(getAssetPixelSizeSnapshot(ids[SIZE_SLICE - 1] ?? '')).toEqual({
      widthPx: 6000,
      heightPx: 4000,
    })
    expect(getAssetPixelSizeSnapshot(ids[SIZE_SLICE * 2] ?? '')).toBeUndefined()
  })

  it('leaves a placed photo with real dims untouched', async () => {
    measured('big')
    measured('loose')

    await restoreMissingPixelSizes(running, [])

    expect(parseJpegHead).not.toHaveBeenCalled()
    expect(getAssetPixelSizeSnapshot('big')).toEqual({
      widthPx: 4000,
      heightPx: 3000,
    })
  })

  it.each([
    ['a width-only placeholder', 1, 4000],
    ['a height-only placeholder', 6000, 1],
  ])(
    'reads the real size over %s',
    async (_label, correctedWidth, correctedHeight) => {
      measured('loose')
      setAssetSessionMeta('big', {
        name: 'big.jpg',
        correctedWidth,
        correctedHeight,
        orientation: 1,
        aspect: 1.5,
      })

      await restoreMissingPixelSizes(running, [])

      expect(parseJpegHead).toHaveBeenCalledTimes(1)
      expect(getAssetPixelSizeSnapshot('big')).toEqual({
        widthPx: 6000,
        heightPx: 4000,
      })
    },
  )

  it('treats 2 px as a real size (only 1 px is the placeholder)', async () => {
    measured('loose')
    setAssetSessionMeta('big', {
      name: 'big.jpg',
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      aspect: 1,
    })

    await restoreMissingPixelSizes(running, [])

    expect(parseJpegHead).not.toHaveBeenCalled()
  })

  it('skips a placement whose asset record is missing', async () => {
    resetBookStore({
      book: makeBook({
        assets: {},
        gallery: [],
        spreads: [makeSpread({ frames: [makeFrame({ assetId: 'ghost' })] })],
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    retainAssetSource('ghost', file('ghost.jpg', 'image/jpeg'))

    await restoreMissingPixelSizes(running, [])

    expect(parseJpegHead).not.toHaveBeenCalled()
    expect(getAssetPixelSizeSnapshot('ghost')).toBeUndefined()
  })

  it('decodes a placed non-JPEG for its size in the worker', async () => {
    const patch = vi.spyOn(folderManifestWrite, 'tryPatchManifestFromAsset')
    measured('loose')
    retainAssetSource('big', file('big.png', 'image/png'))
    processAsset.mockResolvedValue({
      correctedWidth: 5000,
      correctedHeight: 2500,
      orientation: 1,
    })

    await restoreMissingPixelSizes(running, [])

    expect(processAsset).toHaveBeenCalledWith(
      expect.objectContaining({ assetId: 'big:dims', maxEdge: 64 }),
    )
    expect(parseJpegHead).not.toHaveBeenCalled()
    expect(getAssetPixelSizeSnapshot('big')).toEqual({
      widthPx: 5000,
      heightPx: 2500,
    })
    expect(patch).toHaveBeenCalledWith(
      expect.objectContaining({ relativePath: 'big.jpg' }),
      { width: 5000, height: 2500, orientation: 1 },
    )
  })

  it('a failed non-JPEG decode keeps the size unknown without throwing', async () => {
    retainAssetSource('big', file('big.png', 'image/png'))
    processAsset.mockRejectedValue(new Error('decode failed'))

    await expect(restoreMissingPixelSizes(running, [])).resolves.toBeUndefined()
    expect(getAssetPixelSizeSnapshot('big')).toBeUndefined()
  })

  it('skips a placed photo whose file is not reachable', async () => {
    resetAssetSources()

    await restoreMissingPixelSizes(running, [])

    expect(parseJpegHead).not.toHaveBeenCalled()
    expect(processAsset).not.toHaveBeenCalled()
  })

  it('stops when the restore is cancelled', async () => {
    await restoreMissingPixelSizes(() => true, [])

    expect(parseJpegHead).not.toHaveBeenCalled()
    expect(getAssetPixelSizeSnapshot('big')).toBeUndefined()
  })
})
