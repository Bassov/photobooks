import { fileURLToPath } from 'node:url'
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from '@cantoo/pdf-lib'
import jpeg from 'jpeg-js'
import { build } from 'vite'
import { expect, test } from './fixtures/coverage'

/*
 * review-f6a-pdf-matches-screen: the print PDF prints what the editor shows.
 * The PDF worker's painter (`paintBookPdf`, its default OffscreenCanvas
 * rasterizer) runs in the page: a test-only IIFE (never shipped) bundles it
 * with a one-frame book: a red JPEG at Saturation −100, or a blue WebP. The
 * test decodes the photo the PDF draws and samples its pixels.
 */

const root = fileURLToPath(new URL('..', import.meta.url))
const src = (path: string): string => JSON.stringify(`${root}src/${path}`)

const HARNESS = `
import { paintBookPdf } from ${src('core/pdf/paintPdf.ts')}
import { genericPrintProfile } from ${src('core/print/genericProfile.ts')}
import { makeBook, makeFrame, makeSpread } from ${src('core/testing/fixtures.ts')}

async function encode(type, rgb) {
  const canvas = new OffscreenCanvas(64, 48)
  const g = canvas.getContext('2d')
  g.fillStyle = rgb
  g.fillRect(0, 0, 64, 48)
  const blob = await canvas.convertToBlob({ type, quality: 0.95 })
  return new Uint8Array(await blob.arrayBuffer())
}

window.__pdfHarness = async (assetId, adjust) => {
  const files = {
    red: await encode('image/jpeg', 'rgb(220, 40, 30)'),
    webp: await encode('image/webp', 'rgb(30, 90, 220)'),
  }
  const book = makeBook({
    assets: { [assetId]: {} },
    spreads: [
      makeSpread({
        frames: [
          makeFrame({
            assetId,
            rect: { x: 10, y: 10, width: 100, height: 75 },
            ...(adjust === undefined ? {} : { adjust }),
          }),
        ],
      }),
    ],
  })
  const chunks = []
  const result = await paintBookPdf({
    book,
    profile: genericPrintProfile(),
    photos: (assetId) => Promise.resolve(files[assetId]),
    marks: false,
    onChunk: (chunk) => chunks.push(chunk.slice()),
  })
  const bytes = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0))
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.length
  }
  return {
    skipped: result.skipped,
    pdf: Array.from(bytes),
    webpHead: new TextDecoder('latin1').decode(files.webp.slice(8, 12)),
  }
}
`

interface HarnessResult {
  skipped: { assetId: string; reason: string }[]
  pdf: number[]
  webpHead: string
}

declare global {
  interface Window {
    // Set by the injected bundle in `beforeEach`, before any evaluate.
    __pdfHarness: (
      assetId: 'red' | 'webp',
      adjust?: { brightness: number; contrast: number; saturation: number },
    ) => Promise<HarnessResult>
  }
}

let bundle: string

test.beforeAll(async () => {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    root,
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [
      {
        name: 'pdf-matches-screen-harness',
        resolveId: (id) => (id === 'virtual:harness' ? '\0harness' : null),
        load: (id) => (id === '\0harness' ? HARNESS : null),
      },
    ],
    build: {
      write: false,
      minify: false,
      rolldownOptions: {
        input: 'virtual:harness',
        output: { format: 'iife' },
      },
    },
  })
  const outputs = (Array.isArray(result) ? result : [result]).flatMap((out) =>
    'output' in out ? out.output : [],
  )
  bundle = outputs.map((o) => (o.type === 'chunk' ? o.code : '')).join('\n')
})

/** Pixels of each photo the PDF draws on its first page, decoded. */
async function drawnPhotos(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes)
  const page = doc.getPage(0)
  const xObjects = page.node.Resources()?.lookup(PDFName.of('XObject'), PDFDict)
  return (xObjects?.entries() ?? []).map(([, ref]) => {
    const stream = doc.context.lookup(ref)
    if (!(stream instanceof PDFRawStream)) throw new Error('not an image')
    expect(stream.dict.get(PDFName.of('Filter'))).toBe(PDFName.of('DCTDecode'))
    return jpeg.decode(stream.contents, { useTArray: true })
  })
}

/** RGB of a few spread-out pixels. */
function samples(image: { width: number; height: number; data: Uint8Array }) {
  return [0.2, 0.5, 0.8].flatMap((fy) =>
    [0.2, 0.5, 0.8].map((fx) => {
      const i =
        (Math.floor(fy * image.height) * image.width +
          Math.floor(fx * image.width)) *
        4
      return [
        image.data[i] ?? 0,
        image.data[i + 1] ?? 0,
        image.data[i + 2] ?? 0,
      ]
    }),
  )
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.addScriptTag({ content: bundle })
})

test('a red photo at Saturation −100 prints grey, as on screen', async ({
  page,
}) => {
  const painted = await page.evaluate(() =>
    window.__pdfHarness('red', {
      brightness: 0,
      contrast: 0,
      saturation: -100,
    }),
  )
  expect(painted.skipped).toEqual([])

  const photos = await drawnPhotos(new Uint8Array(painted.pdf))
  expect(photos).toHaveLength(1)
  for (const rgb of photos.flatMap(samples)) {
    // R = G = B within 2: no colour left.
    expect(
      Math.max(...rgb) - Math.min(...rgb),
      String(rgb),
    ).toBeLessThanOrEqual(2)
  }
})

test('a WebP photo prints instead of an empty frame', async ({ page }) => {
  const painted = await page.evaluate(() => window.__pdfHarness('webp'))
  expect(painted.webpHead).toBe('WEBP')
  expect(painted.skipped).toEqual([])

  const photos = await drawnPhotos(new Uint8Array(painted.pdf))
  expect(photos).toHaveLength(1)
  for (const [r = 0, g = 0, b = 0] of photos.flatMap(samples)) {
    expect(b - r, 'the photo keeps its blue').toBeGreaterThan(100)
    expect(g).toBeLessThan(b)
  }
})
