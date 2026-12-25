import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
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
