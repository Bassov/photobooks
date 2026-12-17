import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  decodesForPrint,
  PRINT_JPEG_QUALITY,
  rasterizePhoto,
} from './rasterizePhoto'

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

describe('decodesForPrint', () => {
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  const HEIC = [0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]

  it('passes a JPEG or a PNG by its signature without decoding it', async () => {
    const { calls } = stubCanvas()

    expect(await decodesForPrint(new Blob([Uint8Array.of(0xff, 0xd8)]))).toBe(
      true,
    )
    expect(await decodesForPrint(new Blob([Uint8Array.from(PNG)]))).toBe(true)
    expect(calls).toEqual([])
  })

  it('decodes any other file and closes the bitmap', async () => {
    const { calls, bitmap } = stubCanvas()

    expect(await decodesForPrint(new Blob([Uint8Array.from(HEIC)]))).toBe(true)
    expect(calls).toEqual([['decode', HEIC.length]])
    expect(bitmap.close).toHaveBeenCalledTimes(1)
  })

  it('is false when the file does not decode', async () => {
    vi.stubGlobal('createImageBitmap', () =>
      Promise.reject(new Error('no HEIC decoder')),
    )

    expect(await decodesForPrint(new Blob([Uint8Array.from(HEIC)]))).toBe(false)
  })

  it('decodes a file whose head only starts like a signature', async () => {
    const { calls } = stubCanvas()
    const almost = [...PNG.slice(0, 7), 0]

    await decodesForPrint(new Blob([Uint8Array.of(0xff, 0)]))
    await decodesForPrint(new Blob([Uint8Array.of(0, 0xd8)]))
    await decodesForPrint(new Blob([Uint8Array.from(almost)]))

    expect(calls.map(([name]) => name)).toEqual(['decode', 'decode', 'decode'])
  })
})
