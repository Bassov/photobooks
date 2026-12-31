import assert from 'node:assert/strict'
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { readFileSync } from 'node:fs'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from '../../e2e/fixtures/ensurePhotoFixtures'
import { stubImageDecodeApis, stubImageDecoder } from './photo.test-helpers'

const exifrApi = vi.hoisted(() => ({
  orientation: vi.fn(),
  parse: vi.fn(),
}))

vi.mock('exifr', () => ({
  default: {
    orientation: (...args: unknown[]): unknown =>
      exifrApi.orientation(...args) as unknown,
    parse: (...args: unknown[]): unknown => exifrApi.parse(...args) as unknown,
  },
}))

import {
  bitmapResizeOptions,
  photoWorkerTransferList,
  processPhotoRequest,
} from './processPhoto'

// Once per file: the fixture writers are five synchronous node processes.
beforeAll(() => {
  ensurePhotoFixtures({ includeLargeJpeg: false })
})

function samplePngFile(): File {
  const bytes = readFileSync(photoFixturePaths.samplePng)
  return new File([bytes], 'sample.png', { type: 'image/png' })
}

function sampleOrient6File(): File {
  const bytes = readFileSync(photoFixturePaths.sampleOrient6)
  return new File([bytes], 'sample-orient6.jpg', { type: 'image/jpeg' })
}

function sampleLossyWebpFile(): File {
  const bytes = readFileSync(photoFixturePaths.sampleLossyWebp)
  return new File([bytes], 'sample-lossy.webp', { type: 'image/webp' })
}

describe('processPhotoRequest', () => {
  beforeEach(() => {
    exifrApi.orientation.mockReset()
    exifrApi.parse.mockReset()
    exifrApi.orientation.mockResolvedValue(1)
    exifrApi.parse.mockResolvedValue({})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('returns success with SOF size and orientation for JPEG fixture', async () => {
    const file = sampleOrient6File()
    exifrApi.orientation.mockResolvedValue(6)
    stubImageDecodeApis({ width: 40, height: 20 })

    const result = await processPhotoRequest({ id: 'req-1', file })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.id).toBe('req-1')
    expect(result.name).toBe('sample-orient6.jpg')
    expect(result.width).toBe(40)
    expect(result.height).toBe(20)
    expect(result.correctedWidth).toBe(20)
    expect(result.correctedHeight).toBe(40)
    expect(result.orientation).toBe(6)
    expect(result.previewMimeType).toBe('image/webp')
    expect(result.previewBuffer.byteLength).toBeGreaterThan(0)
  })

  it('maps string EXIF orientation labels from exifr.orientation', async () => {
    const file = samplePngFile()
    exifrApi.orientation.mockResolvedValue('Rotate 90 CW')
    stubImageDecodeApis({ width: 12, height: 8 })

    const result = await processPhotoRequest({ id: 'req-label', file })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.orientation).toBe(6)
    expect(result.correctedWidth).toBe(8)
    expect(result.correctedHeight).toBe(12)
  })

  it('falls back to Orientation from exifr.parse when label is unknown', async () => {
    const file = samplePngFile()
    exifrApi.orientation.mockResolvedValue('not a real label')
    exifrApi.parse.mockImplementation(
      (_buffer: unknown, options?: { pick?: string[] }) => {
        const pick = options?.pick ?? []
        if (pick.includes('Orientation') && !pick.includes('ImageWidth')) {
          return Promise.resolve({ Orientation: 8 })
        }
        return Promise.resolve({})
      },
    )
    stubImageDecodeApis({ width: 12, height: 8 })

    const result = await processPhotoRequest({ id: 'req-parse', file })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.orientation).toBe(8)
    expect(result.correctedWidth).toBe(8)
    expect(result.correctedHeight).toBe(12)
  })

  it('defaults orientation to 1 when exifr.orientation throws', async () => {
    const file = samplePngFile()
    exifrApi.orientation.mockRejectedValue(new Error('exifr failed'))
    stubImageDecodeApis({ width: 12, height: 8 })

    const result = await processPhotoRequest({ id: 'req-catch', file })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.orientation).toBe(1)
  })

  it('ignores non-numeric Orientation from exifr.parse', async () => {
    const file = samplePngFile()
    exifrApi.orientation.mockResolvedValue('not a real label')
    exifrApi.parse.mockImplementation(
      (_buffer: unknown, options?: { pick?: string[] }) => {
        const pick = options?.pick ?? []
        if (pick.includes('Orientation') && !pick.includes('ImageWidth')) {
          return Promise.resolve({ Orientation: 'Rotate 90 CW' })
        }
        return Promise.resolve({})
      },
    )
    stubImageDecodeApis({ width: 12, height: 8 })

    const result = await processPhotoRequest({ id: 'req-bad-orient', file })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.orientation).toBe(1)
  })

  it('returns failure when createImageBitmap rejects', async () => {
    const file = samplePngFile()
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockRejectedValue(new Error('decode failed')),
    )

    const result = await processPhotoRequest({ id: 'req-2', file })

    expect(result).toEqual({
      id: 'req-2',
      ok: false,
      error: 'decode failed',
    })
  })

  it('flags a file body that cannot be read as readFailed, not bad data', async () => {
    const file = samplePngFile()
    vi.spyOn(file, 'arrayBuffer').mockRejectedValue(
      new DOMException('The file could not be read', 'NotReadableError'),
    )
    const decode = vi.fn()
    vi.stubGlobal('createImageBitmap', decode)

    const result = await processPhotoRequest({ id: 'req-read', file })

    expect(result).toEqual({
      id: 'req-read',
      ok: false,
      error: 'The file could not be read',
      readFailed: true,
    })
    expect(decode).not.toHaveBeenCalled()
  })

  it('maps decode failure + HEIC signature to HEIC message', async () => {
    const size = 20
    const bytes = new Uint8Array(size)
    bytes[0] = 0
    bytes[1] = 0
    bytes[2] = 0
    bytes[3] = size
    bytes.set([0x66, 0x74, 0x79, 0x70], 4)
    bytes.set([0x68, 0x65, 0x69, 0x63], 8) // heic
    const file = new File([bytes], 'phone.jpg', { type: 'image/jpeg' })
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockRejectedValue(new Error('decode failed')),
    )

    const result = await processPhotoRequest({ id: 'req-heic-sig', file })

    expect(result.ok).toBe(false)
    assert.equal(result.ok, false)
    expect(result.error).toMatch(/HEIC isn't supported yet/)
    expect(result.error).toMatch(/Most Compatible/)
  })

  it('succeeds for WebP when EXIF size parse throws Unknown file format', async () => {
    const file = sampleLossyWebpFile()
    exifrApi.parse.mockRejectedValue(new Error('Unknown file format'))
    stubImageDecodeApis({ width: 30, height: 20 })

    const result = await processPhotoRequest({ id: 'req-webp', file })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.width).toBe(30)
    expect(result.height).toBe(20)
    expect(result.mimeType).toBe('image/webp')
  })

  it('still fails WebP when createImageBitmap rejects after size-parse throw', async () => {
    const file = sampleLossyWebpFile()
    exifrApi.parse.mockRejectedValue(new Error('Unknown file format'))
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockRejectedValue(new Error('decode failed')),
    )

    const result = await processPhotoRequest({ id: 'req-webp-decode', file })

    expect(result).toEqual({
      id: 'req-webp-decode',
      ok: false,
      error: 'decode failed',
    })
  })

  it('prefers EXIF ImageWidth/Height over bitmap when parse succeeds', async () => {
    const file = samplePngFile()
    exifrApi.parse.mockResolvedValue({ ImageWidth: 100, ImageHeight: 50 })
    stubImageDecodeApis({ width: 12, height: 8 })

    const result = await processPhotoRequest({ id: 'req-exif-size', file })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.width).toBe(100)
    expect(result.height).toBe(50)
  })

  it('prefers ExifImageWidth/Height when ImageWidth fields are absent', async () => {
    const file = samplePngFile()
    exifrApi.parse.mockResolvedValue({
      ExifImageWidth: 90,
      ExifImageHeight: 60,
    })
    stubImageDecodeApis({ width: 12, height: 8 })

    const result = await processPhotoRequest({ id: 'req-exif-alt', file })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.width).toBe(90)
    expect(result.height).toBe(60)
  })

  it('defaults mimeType to application/octet-stream when File.type is empty', async () => {
    const bytes = readFileSync(photoFixturePaths.samplePng)
    const file = new File([bytes], 'no-type.bin', { type: '' })
    stubImageDecodeApis({ width: 12, height: 8 })

    const result = await processPhotoRequest({ id: 'req-mime', file })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.mimeType).toBe('application/octet-stream')
  })

  it('passes imageOrientation none to createImageBitmap', async () => {
    const file = samplePngFile()
    const { createImageBitmap } = stubImageDecodeApis({
      width: 12,
      height: 8,
    })

    await processPhotoRequest({ id: 'req-orient-none', file })

    expect(createImageBitmap).toHaveBeenCalledWith(expect.any(Blob), {
      imageOrientation: 'none',
    })
  })

  it('passes resize options when maxEdge caps a known JPEG size', async () => {
    const file = sampleOrient6File()
    exifrApi.orientation.mockResolvedValue(1)
    exifrApi.parse.mockResolvedValue({})
    const { createImageBitmap } = stubImageDecodeApis({
      width: 40,
      height: 20,
    })

    await processPhotoRequest({
      id: 'req-resize',
      file,
      maxEdge: 10,
    })

    expect(createImageBitmap).toHaveBeenCalledWith(
      expect.any(Blob),
      expect.objectContaining({
        imageOrientation: 'none',
        resizeWidth: expect.any(Number),
        resizeHeight: expect.any(Number),
        resizeQuality: 'low',
      }),
    )

    createImageBitmap.mockClear()
    await processPhotoRequest({
      id: 'req-resize-thumb-edge',
      file,
      maxEdge: 320,
      cover: true,
    })
    expect(createImageBitmap).toHaveBeenCalledWith(
      expect.any(Blob),
      expect.objectContaining({
        resizeQuality: 'low',
      }),
    )
  })

  it('uses medium resize quality above the thumb max edge', async () => {
    const file = sampleOrient6File()
    exifrApi.orientation.mockResolvedValue(1)
    exifrApi.parse.mockResolvedValue({})
    const { createImageBitmap } = stubImageDecodeApis({
      width: 40,
      height: 20,
    })

    await processPhotoRequest({
      id: 'req-resize-medium',
      file,
      maxEdge: 321,
      cover: true,
    })

    expect(createImageBitmap).toHaveBeenCalledWith(
      expect.any(Blob),
      expect.objectContaining({
        resizeQuality: 'medium',
      }),
    )
  })

  it('skips resize options when source dimensions are unknown', async () => {
    const file = samplePngFile()
    exifrApi.orientation.mockResolvedValue(1)
    exifrApi.parse.mockResolvedValue({})
    const { createImageBitmap } = stubImageDecodeApis({
      width: 12,
      height: 8,
    })

    await processPhotoRequest({
      id: 'req-no-resize',
      file,
      maxEdge: 4,
    })

    expect(createImageBitmap).toHaveBeenCalledWith(expect.any(Blob), {
      imageOrientation: 'none',
    })
  })

  describe('bitmapResizeOptions', () => {
    it('returns undefined when no shrink is needed', () => {
      expect(bitmapResizeOptions(100, 80, 200, false)).toBeUndefined()
    })

    it('returns undefined for non-positive dimensions or maxEdge', () => {
      // Long edge would otherwise shrink — guard must reject before scaling.
      expect(bitmapResizeOptions(0, 200, 100, false)).toBeUndefined()
      expect(bitmapResizeOptions(200, 0, 100, false)).toBeUndefined()
      expect(bitmapResizeOptions(80, 60, 0, false)).toBeUndefined()
      expect(bitmapResizeOptions(-1, 60, 100, false)).toBeUndefined()
    })

    it('scales down to the max long edge', () => {
      expect(bitmapResizeOptions(400, 200, 100, false)).toEqual({
        resizeWidth: 100,
        resizeHeight: 50,
        resizeQuality: 'medium',
      })
    })

    it('upscales when cover is true', () => {
      expect(bitmapResizeOptions(50, 40, 100, true, 'high')).toEqual({
        resizeWidth: 100,
        resizeHeight: 80,
        resizeQuality: 'high',
      })
    })
  })

  it('applies orientation transform with rotate and flip scales', async () => {
    const file = samplePngFile()
    exifrApi.orientation.mockResolvedValue(2)
    const { ctx } = stubImageDecodeApis({ width: 40, height: 20 })

    const result = await processPhotoRequest({ id: 'req-flip', file })

    expect(result.ok).toBe(true)
    expect(ctx.rotate).toHaveBeenCalled()
    expect(ctx.scale).toHaveBeenCalledWith(-1, 1)
    expect(ctx.translate).toHaveBeenCalledWith(20, 10)
    expect(ctx.translate).toHaveBeenCalledWith(-20, -10)
  })

  it('strips JPEG EXIF before createImageBitmap for image/jpeg', async () => {
    const file = sampleOrient6File()
    const sourceSize = file.size
    exifrApi.orientation.mockResolvedValue(1)
    const { createImageBitmap } = stubImageDecodeApis({
      width: 40,
      height: 20,
    })

    await processPhotoRequest({ id: 'req-strip', file })

    const blob = createImageBitmap.mock.calls[0]?.[0] as Blob
    expect(blob.type).toBe('image/jpeg')
    expect(blob.size).toBeLessThan(sourceSize)
  })

  it('does not treat image/webp as JPEG for EXIF strip', async () => {
    const file = sampleLossyWebpFile()
    const sourceSize = file.size
    exifrApi.parse.mockRejectedValue(new Error('Unknown file format'))
    const { createImageBitmap } = stubImageDecodeApis({
      width: 30,
      height: 20,
    })

    await processPhotoRequest({ id: 'req-webp-nostrip', file })

    const blob = createImageBitmap.mock.calls[0]?.[0] as Blob
    expect(blob.type).toBe('image/webp')
    expect(blob.size).toBe(sourceSize)
  })

  it.each([1, 8] as const)(
    'accepts orientation %s from exifr.orientation',
    async (orientation) => {
      const file = samplePngFile()
      exifrApi.orientation.mockResolvedValue(orientation)
      stubImageDecodeApis({ width: 40, height: 20 })

      const result = await processPhotoRequest({
        id: `req-o${String(orientation)}`,
        file,
      })

      expect(result.ok).toBe(true)
      assert.equal(result.ok, true)
      expect(result.orientation).toBe(orientation)
    },
  )

  it.each([0, 9])('rejects out-of-range orientation number %s', async (raw) => {
    const file = samplePngFile()
    exifrApi.orientation.mockResolvedValue(raw)
    exifrApi.parse.mockResolvedValue({})
    stubImageDecodeApis({ width: 12, height: 8 })

    const result = await processPhotoRequest({
      id: `req-bad-${String(raw)}`,
      file,
    })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.orientation).toBe(1)
  })

  it('rejects out-of-range Orientation from exifr.parse object', async () => {
    const file = samplePngFile()
    exifrApi.orientation.mockResolvedValue(undefined)
    exifrApi.parse.mockResolvedValue({ Orientation: 0 })
    stubImageDecodeApis({ width: 12, height: 8 })

    const result = await processPhotoRequest({ id: 'req-parse-0', file })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.orientation).toBe(1)
  })

  it('applies flipY scale for orientation 4 and exact rotate for 6', async () => {
    const file = samplePngFile()
    exifrApi.orientation.mockResolvedValue(4)
    const flip = stubImageDecodeApis({ width: 40, height: 20 })
    await processPhotoRequest({ id: 'req-flip-y', file })
    expect(flip.ctx.scale).toHaveBeenCalledWith(1, -1)

    exifrApi.orientation.mockResolvedValue(6)
    const rot = stubImageDecodeApis({ width: 40, height: 20 })
    await processPhotoRequest({ id: 'req-rot-6', file })
    expect(rot.ctx.rotate).toHaveBeenCalledWith((90 * Math.PI) / 180)
    expect(rot.ctx.rotate).not.toHaveBeenCalledWith(90 * Math.PI * 180)
    expect(rot.ctx.rotate).not.toHaveBeenCalledWith(90 / Math.PI)
  })

  /**
   * Paints a 2x1 source (pixel 0 = 'A', pixel 1 = 'B') through the real
   * canvas transform the preview builds, one pixel centre at a time.
   */
  async function paintOrientedPixels(
    orientation: 5 | 6 | 7 | 8,
  ): Promise<{ w: number; h: number; at: (x: number, y: number) => string }> {
    const file = samplePngFile()
    exifrApi.orientation.mockResolvedValue(orientation)
    let canvasW = 0
    let canvasH = 0
    const { ctx } = stubImageDecodeApis({
      width: 2,
      height: 1,
      onCanvas: (w, h) => {
        canvasW = w
        canvasH = h
      },
    })
    // Affine [a, b, c, d, e, f]: device = (a*x + c*y + e, b*x + d*y + f).
    let m = [1, 0, 0, 1, 0, 0]
    const mul = (n: number[]): void => {
      const [a, b, c, d, e, f] = m as [
        number,
        number,
        number,
        number,
        number,
        number,
      ]
      const [na, nb, nc, nd, ne, nf] = n as [
        number,
        number,
        number,
        number,
        number,
        number,
      ]
      m = [
        a * na + c * nb,
        b * na + d * nb,
        a * nc + c * nd,
        b * nc + d * nd,
        a * ne + c * nf + e,
        b * ne + d * nf + f,
      ]
    }
    const painted = new Map<string, string>()
    ctx.scale.mockImplementation((sx: number, sy: number) => {
      mul([sx, 0, 0, sy, 0, 0])
    })
    ctx.translate.mockImplementation((tx: number, ty: number) => {
      mul([1, 0, 0, 1, tx, ty])
    })
    ctx.rotate.mockImplementation((rad: number) => {
      const cos = Math.cos(rad)
      const sin = Math.sin(rad)
      mul([cos, sin, -sin, cos, 0, 0])
    })
    ctx.drawImage.mockImplementation(() => {
      painted.clear()
      const source = ['A', 'B']
      source.forEach((value, sx) => {
        const px = sx + 0.5
        const py = 0.5
        const [a, b, c, d, e, f] = m as [
          number,
          number,
          number,
          number,
          number,
          number,
        ]
        const dx = Math.floor(a * px + c * py + e)
        const dy = Math.floor(b * px + d * py + f)
        painted.set(`${String(dx)},${String(dy)}`, value)
      })
      m = [1, 0, 0, 1, 0, 0]
    })
    const result = await processPhotoRequest({
      id: `req-paint-${String(orientation)}`,
      file,
    })
    expect(result.ok).toBe(true)
    return {
      w: canvasW,
      h: canvasH,
      at: (x, y) => painted.get(`${String(x)},${String(y)}`) ?? '',
    }
  }

  it('draws orientation 5 as the transpose: output (0,1) is source (1,0)', async () => {
    const out = await paintOrientedPixels(5)
    expect([out.w, out.h]).toEqual([1, 2])
    expect(out.at(0, 0)).toBe('A')
    expect(out.at(0, 1)).toBe('B')
  })

  it.each([
    // EXIF: 6 = rotate 90° CW, 7 = transverse, 8 = rotate 90° CCW.
    [6, 'A', 'B'],
    [7, 'B', 'A'],
    [8, 'B', 'A'],
  ] as const)(
    'draws orientation %i with top %s and bottom %s',
    async (orientation, top, bottom) => {
      const out = await paintOrientedPixels(orientation)
      expect([out.w, out.h]).toEqual([1, 2])
      expect(out.at(0, 0)).toBe(top)
      expect(out.at(0, 1)).toBe(bottom)
    },
  )

  it('cover scale uses division by long edge, draws, and encodes webp for PNG', async () => {
    const file = samplePngFile()
    const { ctx, getContext, convertToBlob } = stubImageDecodeApis({
      width: 40,
      height: 20,
    })

    const result = await processPhotoRequest({
      id: 'req-cover-math',
      file,
      maxEdge: 80,
      cover: true,
    })

    expect(getContext).toHaveBeenCalledWith('2d')
    expect(ctx.scale).toHaveBeenCalledWith(2, 2)
    expect(ctx.drawImage).toHaveBeenCalled()
    expect(convertToBlob).toHaveBeenCalledWith({
      type: 'image/webp',
      quality: 0.8,
    })
    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.previewMimeType).toBe('image/webp')
  })

  it('encodes JPEG sources as image/webp and reports blob type', async () => {
    const file = sampleOrient6File()
    const { convertToBlob } = stubImageDecodeApis({ width: 40, height: 20 })

    const result = await processPhotoRequest({ id: 'req-jpeg-enc', file })

    expect(convertToBlob).toHaveBeenCalledWith({
      type: 'image/webp',
      quality: 0.8,
    })
    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.previewMimeType).toBe('image/webp')
  })

  it('encodes image/jpg alias as image/webp preview', async () => {
    const bytes = readFileSync(photoFixturePaths.sampleOrient6)
    const file = new File([bytes], 'sample.jpg', { type: 'image/jpg' })
    const { convertToBlob } = stubImageDecodeApis({ width: 40, height: 20 })

    const result = await processPhotoRequest({ id: 'req-jpg-enc', file })

    expect(convertToBlob).toHaveBeenCalledWith({
      type: 'image/webp',
      quality: 0.8,
    })
    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.previewMimeType).toBe('image/webp')
  })

  it('encodes empty File.type as image/webp preview', async () => {
    const bytes = readFileSync(photoFixturePaths.sampleOrient6)
    const file = new File([bytes], 'sample.bin', { type: '' })
    const { convertToBlob } = stubImageDecodeApis({ width: 40, height: 20 })

    const result = await processPhotoRequest({ id: 'req-empty-mime-enc', file })

    expect(convertToBlob).toHaveBeenCalledWith({
      type: 'image/webp',
      quality: 0.8,
    })
    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.previewMimeType).toBe('image/webp')
  })

  it('dualTiers decodes once and returns thumb + working WebP', async () => {
    const file = sampleOrient6File()
    const { createImageBitmap, convertToBlob } = stubImageDecodeApis({
      width: 40,
      height: 20,
    })

    const result = await processPhotoRequest({
      id: 'req-dual',
      file,
      dualTiers: true,
    })

    expect(createImageBitmap).toHaveBeenCalledTimes(1)
    expect(convertToBlob).toHaveBeenCalledTimes(2)
    expect(convertToBlob).toHaveBeenCalledWith({
      type: 'image/webp',
      quality: 0.8,
    })
    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.previewMimeType).toBe('image/webp')
    expect(result.workingMimeType).toBe('image/webp')
    expect(result.workingBuffer?.byteLength).toBeGreaterThan(0)
    expect(Object.hasOwn(result, 'sourceBuffer')).toBe(false)
  })

  it('keeps the original body in the worker unless returnSource is set', async () => {
    stubImageDecodeApis({ width: 40, height: 20 })

    const thumb = await processPhotoRequest({
      id: 'req-no-src',
      file: sampleOrient6File(),
    })

    assert.equal(thumb.ok, true)
    expect(Object.hasOwn(thumb, 'sourceBuffer')).toBe(false)
  })

  it('returns the original body as sourceBuffer when returnSource is set', async () => {
    const file = sampleOrient6File()
    const expected = new Uint8Array(await file.arrayBuffer())
    stubImageDecodeApis({ width: 40, height: 20 })

    const thumb = await processPhotoRequest({
      id: 'req-src',
      file,
      returnSource: true,
    })
    const dual = await processPhotoRequest({
      id: 'req-src-dual',
      file,
      dualTiers: true,
      returnSource: true,
    })

    assert.equal(thumb.ok, true)
    assert.equal(dual.ok, true)
    expect(new Uint8Array(thumb.sourceBuffer ?? new ArrayBuffer(0))).toEqual(
      expected,
    )
    expect(new Uint8Array(dual.sourceBuffer ?? new ArrayBuffer(0))).toEqual(
      expected,
    )
  })

  it('photoWorkerTransferList hands over preview and source buffers', () => {
    const previewBuffer = new ArrayBuffer(2)
    const sourceBuffer = new ArrayBuffer(8)
    const base = {
      id: 't',
      ok: true as const,
      name: 'a.jpg',
      mimeType: 'image/jpeg',
      byteLength: 8,
      width: 1,
      height: 1,
      correctedWidth: 1,
      correctedHeight: 1,
      orientation: 1 as const,
      previewBuffer,
      previewMimeType: 'image/webp',
    }

    expect(photoWorkerTransferList(base)).toEqual([previewBuffer])
    const withSource = photoWorkerTransferList({ ...base, sourceBuffer })
    expect(withSource).toHaveLength(2)
    expect(withSource[0]).toBe(previewBuffer)
    expect(withSource[1]).toBe(sourceBuffer)
  })

  it('encodes WebP sources as image/webp and reports blob type', async () => {
    const file = sampleLossyWebpFile()
    exifrApi.parse.mockRejectedValue(new Error('Unknown file format'))
    const { convertToBlob } = stubImageDecodeApis({ width: 30, height: 20 })

    const result = await processPhotoRequest({ id: 'req-webp-enc', file })

    expect(convertToBlob).toHaveBeenCalledWith({
      type: 'image/webp',
      quality: 0.8,
    })
    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.previewMimeType).toBe('image/webp')
  })

  it('labels previewMimeType from blob.type when browser falls back', async () => {
    const file = samplePngFile()
    const { convertToBlob } = stubImageDecodeApis({ width: 12, height: 8 })
    convertToBlob.mockResolvedValue(
      new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
    )

    const result = await processPhotoRequest({ id: 'req-fallback', file })

    expect(convertToBlob).toHaveBeenCalledWith({
      type: 'image/webp',
      quality: 0.8,
    })
    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.previewMimeType).toBe('image/png')
  })

  it('treats image/jpg as JPEG for EXIF strip like image/jpeg', async () => {
    const bytes = readFileSync(photoFixturePaths.sampleOrient6)
    const file = new File([bytes], 'sample.jpg', { type: 'image/jpg' })
    exifrApi.orientation.mockResolvedValue(1)
    const { createImageBitmap } = stubImageDecodeApis({
      width: 40,
      height: 20,
    })

    await processPhotoRequest({ id: 'req-jpg-alias', file })

    const blob = createImageBitmap.mock.calls[0]?.[0] as Blob
    expect(blob.type).toBe('image/jpg')
    expect(blob.size).toBeGreaterThan(0)
  })

  it('returns generic failure message for non-Error throws', async () => {
    const file = samplePngFile()
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue('boom'))

    const result = await processPhotoRequest({ id: 'req-3', file })

    expect(result).toEqual({
      id: 'req-3',
      ok: false,
      error: 'Failed to load photo',
    })
  })

  it('falls back to bitmap size when SOF and EXIF sizes are absent', async () => {
    const file = samplePngFile()
    stubImageDecodeApis({ width: 12, height: 8 })

    const result = await processPhotoRequest({ id: 'req-4', file })

    expect(result.ok).toBe(true)
    assert.equal(result.ok, true)
    expect(result.width).toBe(12)
    expect(result.height).toBe(8)
    expect(result.correctedWidth).toBe(12)
    expect(result.correctedHeight).toBe(8)
    expect(result.orientation).toBe(1)
  })

  it('keeps the preview within the source size when cover is off', async () => {
    const file = samplePngFile()
    const sizes: number[] = []
    stubImageDecodeApis({
      width: 4,
      height: 2,
      onCanvas: (width, height) => {
        sizes.push(width, height)
      },
    })

    const result = await processPhotoRequest({
      id: 'req-cap',
      file,
      maxEdge: 8,
    })

    expect(result.ok).toBe(true)
    expect(sizes).toEqual([4, 2])
  })

  it('enlarges the preview to the requested edge when cover is on', async () => {
    const file = samplePngFile()
    const sizes: number[] = []
    stubImageDecodeApis({
      width: 4,
      height: 2,
      onCanvas: (width, height) => {
        sizes.push(width, height)
      },
    })

    const result = await processPhotoRequest({
      id: 'req-cover',
      file,
      maxEdge: 8,
      cover: true,
    })

    expect(result.ok).toBe(true)
    expect(sizes).toEqual([8, 4])
  })

  it('fails when OffscreenCanvas 2d context is unavailable', async () => {
    const file = sampleOrient6File()
    exifrApi.orientation.mockResolvedValue(6)

    const bitmap = {
      width: 40,
      height: 20,
      close: vi.fn(),
    }
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap))

    class BrokenCanvas {
      getContext(): null {
        return null
      }
    }
    vi.stubGlobal('OffscreenCanvas', BrokenCanvas)

    const result = await processPhotoRequest({ id: 'req-5', file })

    expect(result).toEqual({
      id: 'req-5',
      ok: false,
      error: 'OffscreenCanvas 2d context unavailable',
    })
    expect(bitmap.close).toHaveBeenCalledOnce()
  })
})

describe('processPhotoRequest with ImageDecoder', () => {
  beforeEach(() => {
    exifrApi.orientation.mockReset()
    exifrApi.parse.mockReset()
    exifrApi.orientation.mockResolvedValue(6)
    exifrApi.parse.mockResolvedValue({})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('draws the browser-oriented frame without a full-file read', async () => {
    const file = sampleOrient6File()
    const fullRead = vi.spyOn(file, 'arrayBuffer')
    const canvases: [number, number][] = []
    const { createImageBitmap, ctx } = stubImageDecodeApis({
      onCanvas: (w, h) => canvases.push([w, h]),
    })
    const { frame } = stubImageDecoder({
      displayWidth: 20,
      displayHeight: 40,
      rotation: 90,
    })

    const result = await processPhotoRequest({
      id: 'req-scaled',
      file,
      maxEdge: 320,
    })

    expect(createImageBitmap).not.toHaveBeenCalled()
    expect(fullRead).not.toHaveBeenCalled()
    expect(ctx.drawImage).toHaveBeenCalledWith(frame, 0, 0)
    expect(ctx.rotate).toHaveBeenCalledWith(0)
    expect(canvases).toEqual([[20, 40]])
    expect(frame.close).toHaveBeenCalledOnce()
    assert.equal(result.ok, true)
    expect(result).toMatchObject({
      id: 'req-scaled',
      name: 'sample-orient6.jpg',
      mimeType: 'image/jpeg',
      byteLength: file.size,
      width: 40,
      height: 20,
      correctedWidth: 20,
      correctedHeight: 40,
      orientation: 6,
      previewMimeType: 'image/webp',
    })
    expect(Object.hasOwn(result, 'workingBuffer')).toBe(false)
    expect(Object.hasOwn(result, 'sourceBuffer')).toBe(false)
  })

  it('builds 1280 and thumb tiers from one decoded frame', async () => {
    const canvases: [number, number][] = []
    const { createImageBitmap, convertToBlob } = stubImageDecodeApis({
      onCanvas: (w, h) => canvases.push([w, h]),
    })
    const { inits } = stubImageDecoder({
      displayWidth: 20,
      displayHeight: 40,
      rotation: 90,
    })

    const result = await processPhotoRequest({
      id: 'req-scaled-dual',
      file: sampleOrient6File(),
      dualTiers: true,
      cover: true,
    })

    expect(inits).toHaveLength(1)
    expect(createImageBitmap).not.toHaveBeenCalled()
    expect(convertToBlob).toHaveBeenCalledTimes(2)
    expect(canvases).toEqual([
      [640, 1280],
      [160, 320],
    ])
    assert.equal(result.ok, true)
    expect(result.workingMimeType).toBe('image/webp')
    expect(result.workingBuffer?.byteLength).toBeGreaterThan(0)
  })

  it('applies the EXIF transform once when the frame is not oriented', async () => {
    const canvases: [number, number][] = []
    const { ctx } = stubImageDecodeApis({
      onCanvas: (w, h) => canvases.push([w, h]),
    })
    stubImageDecoder({ displayWidth: 40, displayHeight: 20, rotation: 0 })

    await processPhotoRequest({ id: 'req-manual', file: sampleOrient6File() })

    expect(ctx.rotate).toHaveBeenCalledOnce()
    expect(ctx.rotate).toHaveBeenCalledWith(Math.PI / 2)
    expect(canvases).toEqual([[20, 40]])
  })

  it('returns the original body when returnSource is set', async () => {
    const file = sampleOrient6File()
    const expected = new Uint8Array(await file.arrayBuffer())
    const { createImageBitmap } = stubImageDecodeApis()
    stubImageDecoder({ rotation: 90, displayWidth: 20, displayHeight: 40 })

    const result = await processPhotoRequest({
      id: 'req-scaled-src',
      file,
      returnSource: true,
    })

    expect(createImageBitmap).not.toHaveBeenCalled()
    assert.equal(result.ok, true)
    expect(new Uint8Array(result.sourceBuffer ?? new ArrayBuffer(0))).toEqual(
      expected,
    )
  })

  it('falls back to createImageBitmap when ImageDecoder throws', async () => {
    const { createImageBitmap } = stubImageDecodeApis()
    stubImageDecoder({ decodeError: new Error('decode failed') })

    const result = await processPhotoRequest({
      id: 'req-fallback',
      file: sampleOrient6File(),
    })

    expect(createImageBitmap).toHaveBeenCalledOnce()
    assert.equal(result.ok, true)
    expect(result.orientation).toBe(6)
  })

  it('keeps PNG on the createImageBitmap path', async () => {
    const { createImageBitmap } = stubImageDecodeApis()
    const { inits } = stubImageDecoder()

    const result = await processPhotoRequest({
      id: 'req-png',
      file: samplePngFile(),
    })

    expect(inits).toHaveLength(0)
    expect(createImageBitmap).toHaveBeenCalledOnce()
    expect(result.ok).toBe(true)
  })
})
