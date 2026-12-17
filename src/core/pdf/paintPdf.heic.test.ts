import { PDFDocument, PDFName, PDFRawStream } from '@cantoo/pdf-lib'
import jpeg from 'jpeg-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { genericPrintProfile } from '../print/genericProfile'
import { makeBook, makeFrame, makeSpread } from '../testing/fixtures'
import { paintBookPdf } from './paintPdf'
import { pdfChunks } from './pdfChunks.test-helpers'

/** An ISO-BMFF `ftyp` box with the `heic` brand: what an iPhone photo starts with. */
const HEIC = new Uint8Array([
  0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0, 0, 0, 0, 0x6d,
  0x69, 0x66, 0x31, 0x68, 0x65, 0x69, 0x63,
])

/** What the stubbed canvas encodes: a 3 × 2 grey JPEG. */
const RASTER = Uint8Array.from(
  jpeg.encode({ data: Buffer.alloc(3 * 2 * 4, 90), width: 3, height: 2 }, 90)
    .data,
)

/** The browser's decoder and canvas: `decodes` false = no HEIC decoder (Chromium). */
function stubBrowser(decodes: boolean) {
  const close = vi.fn()
  const createImageBitmap = vi.fn(() =>
    decodes
      ? Promise.resolve({ width: 3, height: 2, close })
      : Promise.reject(new DOMException('no decoder', 'InvalidStateError')),
  )
  class OffscreenCanvas {
    getContext() {
      return {
        fillRect: vi.fn(),
        drawImage: vi.fn(),
        fillStyle: '',
        filter: '',
      }
    }
    convertToBlob() {
      return Promise.resolve(new Blob([RASTER]))
    }
  }
  vi.stubGlobal('createImageBitmap', createImageBitmap)
  vi.stubGlobal('OffscreenCanvas', OffscreenCanvas)
  return { createImageBitmap, close }
}

async function paintHeic() {
  const book = makeBook({
    assets: { heic: { relativePath: 'IMG_0001.HEIC' } },
    spreads: [
      makeSpread({ frames: [makeFrame({ id: 'f-heic', assetId: 'heic' })] }),
    ],
  })
  const file = pdfChunks()
  const result = await paintBookPdf({
    book,
    profile: genericPrintProfile(),
    photos: () => Promise.resolve(HEIC),
    marks: false,
    onChunk: file.onChunk,
  })
  const doc = await PDFDocument.load(file.bytes())
  const images = doc.context
    .enumerateIndirectObjects()
    .map(([, object]) => object)
    .filter(
      (object): object is PDFRawStream =>
        object instanceof PDFRawStream &&
        object.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'),
    )
  return { result, images }
}

describe('paintBookPdf: a placed HEIC photo', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('embeds it as the decoded JPEG where the browser decodes HEIC', async () => {
    const { createImageBitmap, close } = stubBrowser(true)

    const { result, images } = await paintHeic()

    expect(createImageBitmap).toHaveBeenCalledTimes(1)
    expect(close).toHaveBeenCalledTimes(1)
    expect(result.skipped).toEqual([])
    expect(
      images.map((image) => Buffer.from(image.contents).equals(RASTER)),
    ).toEqual([true])
  })

  it('lists it as unsupported, with no image, where the browser cannot', async () => {
    stubBrowser(false)

    const { result, images } = await paintHeic()

    expect(result.skipped).toEqual([{ assetId: 'heic', reason: 'unsupported' }])
    expect(images).toHaveLength(0)
  })
})
