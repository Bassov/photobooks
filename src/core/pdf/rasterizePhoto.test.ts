import { afterEach, describe, expect, it, vi } from 'vitest'
import { PRINT_JPEG_QUALITY, rasterizePhoto } from './rasterizePhoto'

const BYTES = Uint8Array.of(1, 2, 3)

/** Canvas stand-ins that log each 2D call; `context` null = no 2D canvas. */
function stubCanvas(context: 'none' | '2d' = '2d') {
  const calls: unknown[][] = []
  const bitmap = { width: 4, height: 3, close: vi.fn() }
  const ctx = {
    set fillStyle(value: string) {
      calls.push(['fillStyle', value])
    },
    set filter(value: string) {
      calls.push(['filter', value])
    },
    fillRect: (...args: unknown[]) => calls.push(['fillRect', ...args]),
    drawImage: (...args: unknown[]) => calls.push(['drawImage', ...args]),
  }
  const createImageBitmap = vi.fn((blob: Blob) => {
    calls.push(['decode', blob.size])
    return Promise.resolve(bitmap)
  })
  class OffscreenCanvas {
    constructor(width: number, height: number) {
      calls.push(['canvas', width, height])
    }
    getContext() {
      return context === '2d' ? ctx : null
    }
    convertToBlob(options: unknown) {
      calls.push(['encode', options])
      return Promise.resolve(new Blob([Uint8Array.of(0xff, 0xd8)]))
    }
  }
  vi.stubGlobal('createImageBitmap', createImageBitmap)
  vi.stubGlobal('OffscreenCanvas', OffscreenCanvas)
  return { calls, bitmap }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('rasterizePhoto', () => {
  it('paints the photo through the filter on white and encodes a JPEG', async () => {
    const { calls, bitmap } = stubCanvas()

    const out = await rasterizePhoto(BYTES, 'saturate(0)')

    expect(out).toEqual(Uint8Array.of(0xff, 0xd8))
    expect(calls).toEqual([
      ['decode', 3],
      ['canvas', 4, 3],
      ['fillStyle', '#ffffff'],
      ['fillRect', 0, 0, 4, 3],
      ['filter', 'saturate(0)'],
      ['drawImage', bitmap, 0, 0],
      ['encode', { type: 'image/jpeg', quality: PRINT_JPEG_QUALITY }],
    ])
    expect(bitmap.close).toHaveBeenCalledOnce()
  })

  it('paints an unadjusted photo without a filter', async () => {
    const { calls } = stubCanvas()

    await rasterizePhoto(BYTES, undefined)

    expect(calls).toContainEqual(['filter', 'none'])
  })

  it('is undefined without a 2D context', async () => {
    const { bitmap } = stubCanvas('none')

    expect(await rasterizePhoto(BYTES, undefined)).toBeUndefined()
    expect(bitmap.close).toHaveBeenCalledOnce()
  })

  it('is undefined when the file does not decode', async () => {
    vi.stubGlobal('createImageBitmap', () =>
      Promise.reject(new DOMException('bad', 'InvalidStateError')),
    )

    expect(await rasterizePhoto(BYTES, undefined)).toBeUndefined()
  })
})
