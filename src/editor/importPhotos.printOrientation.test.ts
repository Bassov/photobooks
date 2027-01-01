import {
  decodePDFRawStream,
  PDFArray,
  PDFDocument,
  PDFRawStream,
} from '@cantoo/pdf-lib'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { paintBookPdf } from '../core/pdf/paintPdf'
import { pdfChunks } from '../core/pdf/pdfChunks.test-helpers'
import { genericPrintProfile } from '../core/print/genericProfile'
import type { Book } from '../core/schema'
import { makeBook } from '../core/testing/fixtures'
import { resetAssetSources } from '../photo/assetSources'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getGalleryIdsSnapshot,
  resetBookStore,
} from './bookStore'
import { importPhotoFiles } from './importPhotos'
import { awaitPendingHashes } from './pendingHashes'
import { resetThumbCache } from './thumbCache'

const runImportBatch = vi.hoisted(() => vi.fn())

// The decode worker cannot start here: its result for a portrait phone photo is stood in.
vi.mock('../photo/assetPool', async () => {
  const actual =
    await vi.importActual<typeof import('../photo/assetPool')>(
      '../photo/assetPool',
    )
  return {
    ...actual,
    runImportBatch: (...args: unknown[]): unknown =>
      runImportBatch(...args) as unknown,
  }
})

/** EXIF APP1 (big-endian TIFF) with IFD0 holding only Orientation. */
function exifApp1(orientation: number): number[] {
  return [
    ...[0xff, 0xe1, 0, 34],
    ...[0x45, 0x78, 0x69, 0x66, 0, 0],
    ...[0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8],
    ...[0, 1],
    ...[0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0],
    ...[0, 0, 0, 0],
  ]
}

/** A JPEG header only (SOI, optional EXIF, SOF0, EOI): `width` × `height` raw pixels. */
function phoneJpeg(
  width: number,
  height: number,
  exif?: number,
): Uint8Array<ArrayBuffer> {
  return new Uint8Array([
    0xff,
    0xd8,
    ...(exif === undefined ? [] : exifApp1(exif)),
    ...[0xff, 0xc0, 0, 17, 8],
    ...[height >> 8, height & 0xff, width >> 8, width & 0xff],
    ...[3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1],
    0xff,
    0xd9,
  ])
}

async function firstPageContent(
  book: Book,
  bytes: Uint8Array,
): Promise<string> {
  const file = pdfChunks()
  await paintBookPdf({
    book,
    profile: genericPrintProfile(),
    photos: () => Promise.resolve(bytes),
    marks: true,
    onChunk: file.onChunk,
  })
  const doc = await PDFDocument.load(file.bytes())
  const contents = doc.getPage(0).node.normalizedEntries().Contents
  const streams =
    contents instanceof PDFArray
      ? contents.asArray().map((ref) => doc.context.lookup(ref))
      : []
  return streams
    .filter((stream): stream is PDFRawStream => stream instanceof PDFRawStream)
    .map((stream) =>
      new TextDecoder('latin1').decode(decodePDFRawStream(stream).decode()),
    )
    .join('\n')
}

describe('a portrait phone photo read from a folder, printed', () => {
  afterEach(async () => {
    await awaitPendingHashes()
    resetBookStore()
    resetThumbCache()
    resetAssetSources()
    runImportBatch.mockReset()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('prints upright: the PDF turns the raw JPEG by its EXIF orientation 6', async () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:thumb')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    resetBookStore({
      book: makeBook(),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    // As a phone stores it: landscape sensor pixels, EXIF 6 to stand it up.
    const bytes = phoneJpeg(400, 300, 6)
    const file = new File([bytes], 'IMG_0001.jpg', { type: 'image/jpeg' })
    runImportBatch.mockImplementation(
      (
        items: { assetId: string; file: File }[],
        options: { onResult?: (result: object) => void },
      ) => {
        const item = items[0]
        const result = {
          assetId: item?.assetId ?? '',
          name: 'IMG_0001.jpg',
          mimeType: 'image/jpeg',
          byteLength: bytes.byteLength,
          width: 400,
          height: 300,
          correctedWidth: 300,
          correctedHeight: 400,
          orientation: 6,
          previewBuffer: new Uint8Array([9]).buffer,
          previewMimeType: 'image/jpeg',
        }
        options.onResult?.(result)
        return Promise.resolve({ results: [result], errors: [] })
      },
    )

    expect((await importPhotoFiles([file])).imported).toBe(1)
    const assetId = getGalleryIdsSnapshot()[0] ?? ''
    await vi.waitFor(() => {
      // the head pass has read the file (it writes `meta` last)
      expect(getBookStoreSnapshot().book.assets[assetId]?.meta).toBeDefined()
    })
    const spread = getBookStoreSnapshot().book.spreads[0]
    dispatchBookOp({
      type: 'place',
      spreadId: spread?.id ?? '',
      frameId: spread?.frames[0]?.id ?? '',
      assetId,
    })
    const { book } = getBookStoreSnapshot()
    expect(book.spreads[0]?.frames[0]?.assetId).toBe(assetId)

    const printed = await firstPageContent(book, bytes)
    // The same page with the turn known for sure (written by hand) and with none at all.
    const asset = book.assets[assetId] ?? {}
    const turned = await firstPageContent(
      {
        ...book,
        assets: { ...book.assets, [assetId]: { ...asset, orientation: 6 } },
      },
      bytes,
    )
    const unturned = await firstPageContent(book, phoneJpeg(400, 300))
    expect(turned).not.toBe(unturned)
    expect(printed).toBe(turned)
  })
})
