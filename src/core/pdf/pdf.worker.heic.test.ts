import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Book } from '../schema'
import { makeBook, makeFrame, makeSpread } from '../testing/fixtures'
import { colorJpeg } from '../testing/colorFixtures'
import { runPdfCheck, type PdfCheckMessage } from './pdf.worker'

/** An ISO-BMFF `ftyp` box with the `heic` brand: what an iPhone photo starts with. */
const HEIC = new Uint8Array([
  0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0, 0, 0, 0, 0x6d,
  0x69, 0x66, 0x31, 0x68, 0x65, 0x69, 0x63,
])

/** A JPEG `jpeg` and a HEIC `heic` on page 1, a second HEIC `heic2` on page 2 when asked. */
function heicBook(options: { second?: boolean; front?: string } = {}): Book {
  const book = makeBook({
    assets: {
      jpeg: { relativePath: 'trip/DSC_0001.JPG' },
      heic: { relativePath: 'trip/IMG_0001.HEIC' },
      heic2: { relativePath: 'IMG_0002.HEIC' },
    },
    spreads: [
      makeSpread({
        id: 's-1',
        frames: [
          makeFrame({ id: 'f-jpeg', assetId: 'jpeg' }),
          makeFrame({ id: 'f-heic', assetId: 'heic' }),
        ],
      }),
      ...(options.second === true
        ? [
            makeSpread({
              id: 's-2',
              frames: [makeFrame({ id: 'f-heic2', assetId: 'heic2' })],
            }),
          ]
        : []),
    ],
  })
  return options.front === undefined
    ? book
    : {
        ...book,
        cover: {
          ...book.cover,
          front: { text: '', assetId: options.front },
          spine: { ...book.cover.spine, text: '' },
        },
      }
}

const photos = {
  jpeg: new Blob([new Uint8Array(colorJpeg('plain'))]),
  heic: new Blob([HEIC]),
  heic2: new Blob([HEIC]),
}

async function rows(
  book: Book,
  layout: 'single' | '2up' = '2up',
  given: Record<string, Blob> = photos,
) {
  const posts: PdfCheckMessage[] = []
  await runPdfCheck({ book, photos: given, layout }, (message) => {
    posts.push(message)
  })
  const [message] = posts
  if (message === undefined || !('checked' in message)) {
    throw new Error('no checked message')
  }
  return message.checked.rows
}

/** The browser's decoder: opens everything but a HEIC, as Chromium does. */
function chromiumDecoder() {
  const close = vi.fn()
  const decode = vi.fn(async (blob: Blob) => {
    const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer())
    if (head[8] === 0x68) throw new DOMException('no decoder', 'InvalidState')
    return { width: 1, height: 1, close }
  })
  vi.stubGlobal('createImageBitmap', decode)
  return { decode, close }
}

describe('runPdfCheck: photos the browser cannot decode (HEIC)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('names a placed HEIC it cannot decode by file and page', async () => {
    chromiumDecoder()

    const found = await rows(heicBook())

    expect(found.find(({ id }) => id === 'asset-unreadable')).toEqual({
      id: 'asset-unreadable',
      severity: 'warning',
      scope: 'pages',
      count: 1,
      text: 'IMG_0001.HEIC can’t be read and prints as blank paper',
      pages: [1],
      pageList: ' · page 1',
    })
  })

  it('names every undecodable file once, on every page it prints', async () => {
    chromiumDecoder()

    const found = await rows(heicBook({ second: true }))

    expect(found.find(({ id }) => id === 'asset-unreadable')).toMatchObject({
      count: 2,
      text: '2 photos can’t be read and print as blank paper: IMG_0001.HEIC, IMG_0002.HEIC',
      pages: [1, 2],
    })
  })

  it('names a HEIC when the runtime has no decoder at all', async () => {
    vi.stubGlobal('createImageBitmap', undefined)

    const found = await rows(heicBook())

    expect(found.map(({ id }) => id)).toContain('asset-unreadable')
  })

  it('reports nothing for a HEIC the browser decodes, and closes its bitmap', async () => {
    const close = vi.fn()
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(() => Promise.resolve({ close })),
    )

    const found = await rows(heicBook())

    expect(found.map(({ id }) => id)).not.toContain('asset-unreadable')
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('does not decode a JPEG or a PNG to check it', async () => {
    const { decode } = chromiumDecoder()
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

    const found = await rows(heicBook(), '2up', {
      jpeg: photos.jpeg,
      heic: new Blob([png]),
    })

    expect(decode).not.toHaveBeenCalled()
    expect(found.map(({ id }) => id)).not.toContain('asset-unreadable')
  })

  it('keeps a missing photo missing: no file, no decode', async () => {
    const { decode } = chromiumDecoder()

    const found = await rows(heicBook(), '2up', { jpeg: photos.jpeg })

    expect(decode).not.toHaveBeenCalled()
    expect(found.map(({ id }) => id)).not.toContain('asset-unreadable')
  })

  it('names the front cover photo at 1 per sheet', async () => {
    chromiumDecoder()

    const found = await rows(heicBook({ front: 'heic2' }), 'single')

    expect(
      found
        .filter(({ scope }) => scope === 'cover')
        .map(({ id, text, severity }) => ({ id, text, severity })),
    ).toContainEqual({
      id: 'cover-asset-unreadable',
      severity: 'warning',
      text: 'Front cover photo IMG_0002.HEIC can’t be read and prints as blank paper',
    })
  })

  it('checks no cover for a booklet', async () => {
    chromiumDecoder()

    const found = await rows(heicBook({ front: 'heic2' }), '2up')

    expect(found.map(({ id }) => id)).not.toContain('cover-asset-unreadable')
  })
})
