import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from '@cantoo/pdf-lib'
import jpeg from 'jpeg-js'
import { describe, expect, it, vi } from 'vitest'
import { genericPrintProfile } from '../print/genericProfile'
import type { Book, FrameAdjust } from '../schema'
import { makeBook, makeFrame, makeSpread } from '../testing/fixtures'
import { paintBookPdf } from './paintPdf'
import { pdfChunks } from './pdfChunks.test-helpers'
import type { PhotoRasterizer } from './rasterizePhoto'

/** A solid `width` × `height` baseline JPEG. */
function solidJpeg(width: number, height: number, rgb: number[]): Uint8Array {
  const data = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i += 1) {
    data.set([...rgb, 255], i * 4)
  }
  return Uint8Array.from(jpeg.encode({ data, width, height }, 90).data)
}

/** 1 × 1 RGBA PNG. */
const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  ),
  (char) => char.charCodeAt(0),
)

/** A WebP file head (RIFF…WEBP): pdf-lib embeds neither as JPEG nor PNG. */
const WEBP = Uint8Array.from('RIFF\x1a\0\0\0WEBPVP8L\x0d\0\0\0/\0\0\0', (c) =>
  c.charCodeAt(0),
)

const RED = solidJpeg(6, 4, [200, 30, 30])
/** What the stand-in rasterizer prints: a 3 × 2 grey JPEG. */
const RASTER = solidJpeg(3, 2, [90, 90, 90])

const GREY: FrameAdjust = { brightness: 0, contrast: 0, saturation: -100 }

function bookOf(frames: { assetId: string; adjust?: FrameAdjust }[]): Book {
  return makeBook({
    assets: Object.fromEntries(frames.map(({ assetId }) => [assetId, {}])),
    spreads: [
      makeSpread({
        frames: frames.map((frame, index) =>
          makeFrame({
            id: `frame-${String(index)}`,
            rect: { x: 10 + index * 60, y: 10, width: 50, height: 50 },
            ...frame,
          }),
        ),
      }),
    ],
  })
}

async function paint(
  book: Book,
  bytes: Record<string, Uint8Array>,
  rasterize?: PhotoRasterizer,
) {
  const photos = vi.fn((assetId: string) => Promise.resolve(bytes[assetId]))
  const file = pdfChunks()
  const result = await paintBookPdf({
    book,
    profile: genericPrintProfile(),
    photos,
    ...(rasterize === undefined ? {} : { rasterize }),
    marks: false,
    onChunk: file.onChunk,
  })
  const doc = await PDFDocument.load(file.bytes())
  const all = doc.context
    .enumerateIndirectObjects()
    .map(([, object]) => object)
    .filter(
      (object): object is PDFRawStream =>
        object instanceof PDFRawStream &&
        object.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'),
    )
  // A PNG's alpha is a second image (its SMask): count the photos only.
  const masks = new Set(all.map((image) => image.dict.get(PDFName.of('SMask'))))
  const images = all.filter(
    (image) => ![...masks].some((ref) => doc.context.lookup(ref) === image),
  )
  return { result, images, photos }
}

const same = (a: Uint8Array, b: Uint8Array) =>
  Buffer.from(a).equals(Buffer.from(b))

const widthOf = (image: PDFRawStream) =>
  (image.dict.get(PDFName.of('Width')) as PDFNumber).asNumber()

describe('paintBookPdf adjusted and other-format photos', () => {
  it('embeds unadjusted JPEG and PNG files without re-encoding them', async () => {
    const rasterize = vi.fn<PhotoRasterizer>()
    const book = bookOf([
      { assetId: 'jpeg' },
      { assetId: 'png', adjust: { brightness: 0, contrast: 0, saturation: 0 } },
    ])

    const { result, images } = await paint(
      book,
      { jpeg: RED, png: PNG },
      rasterize,
    )

    expect(rasterize).not.toHaveBeenCalled()
    expect(result.skipped).toEqual([])
    expect(images).toHaveLength(2)
    expect(images.filter((image) => same(image.contents, RED))).toHaveLength(1)
    expect(images.map(widthOf).sort()).toEqual([1, 6])
  })

  it("prints an adjusted frame through the editor's Adjust filter", async () => {
    const rasterize = vi.fn<PhotoRasterizer>(() => Promise.resolve(RASTER))
    const book = bookOf([{ assetId: 'photo', adjust: GREY }])

    const { result, images } = await paint(book, { photo: RED }, rasterize)

    expect(rasterize).toHaveBeenCalledExactlyOnceWith(
      RED,
      'brightness(1) contrast(1) saturate(0)',
    )
    expect(result.skipped).toEqual([])
    expect(images).toHaveLength(1)
    expect(images.map((image) => same(image.contents, RASTER))).toEqual([true])
  })

  it('reads a photo once and embeds it once per distinct look', async () => {
    const rasterize = vi.fn<PhotoRasterizer>(() => Promise.resolve(RASTER))
    const book = bookOf([
      { assetId: 'photo' },
      { assetId: 'photo', adjust: GREY },
      { assetId: 'photo', adjust: GREY },
    ])

    const { images, photos } = await paint(book, { photo: RED }, rasterize)

    expect(photos).toHaveBeenCalledOnce()
    expect(rasterize).toHaveBeenCalledOnce()
    expect(images.map(widthOf).sort()).toEqual([3, 6])
  })

  it('prints a WebP photo as its rasterized JPEG', async () => {
    const rasterize = vi.fn<PhotoRasterizer>(() => Promise.resolve(RASTER))

    const { result, images } = await paint(
      bookOf([{ assetId: 'webp' }]),
      { webp: WEBP },
      rasterize,
    )

    expect(rasterize).toHaveBeenCalledExactlyOnceWith(WEBP, undefined)
    expect(result.skipped).toEqual([])
    expect(images.map((image) => same(image.contents, RASTER))).toEqual([true])
  })

  it('skips a photo the rasterizer cannot read, once', async () => {
    const rasterize = vi.fn<PhotoRasterizer>(() => Promise.resolve(undefined))
    const book = bookOf([
      { assetId: 'webp' },
      { assetId: 'webp', adjust: GREY },
      { assetId: 'jpeg', adjust: GREY },
    ])

    const { result, images } = await paint(
      book,
      { webp: WEBP, jpeg: RED },
      rasterize,
    )

    expect(rasterize).toHaveBeenCalledTimes(3)
    expect(result.skipped).toEqual([
      { assetId: 'webp', reason: 'unsupported' },
      { assetId: 'jpeg', reason: 'unsupported' },
    ])
    expect(images).toHaveLength(0)
  })

  it('skips a photo when the default rasterizer has no canvas', async () => {
    const { result } = await paint(bookOf([{ assetId: 'webp' }]), {
      webp: WEBP,
    })

    expect(result.skipped).toEqual([{ assetId: 'webp', reason: 'unsupported' }])
  })
})
