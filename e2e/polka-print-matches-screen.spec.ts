import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'
import type { Page } from '@playwright/test'
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from '@cantoo/pdf-lib'
import jpeg from 'jpeg-js'
import { build } from 'vite'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { expectPolkaSurface, polkaUrl } from './fixtures/polkaHost'
import {
  openPolkaPrintFixture,
  polkaPrint,
  readExportBytes,
} from './fixtures/printJob'

/*
 * e2e-print-polka: `pdf-matches-screen` on Polka. The print PDF prints what the editor shows.
 *
 * M1, M2 (the old spec's two tests, hosted on `?ui=polka`): the PDF worker's painter (`paintBookPdf`, its default
 * OffscreenCanvas rasterizer) runs in the page from a test-only IIFE (never shipped) over a one-frame book: a red
 * JPEG at Saturation −100, or a blue WebP. The test decodes the photo the PDF draws and samples its pixels.
 *
 * M3 (Polka end to end): the painter book in Polka's editor, Saturation −100 on the four photos of pages 2–3;
 * Design paints them grey, Finish › Save PDF prints them grey, and the photos of pages 4–5 keep their colour.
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

interface HarnessWindow {
  __pdfHarness: (
    assetId: 'red' | 'webp',
    adjust?: { brightness: number; contrast: number; saturation: number },
  ) => Promise<HarnessResult>
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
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
        name: 'polka-print-matches-screen-harness',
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

interface Image {
  width: number
  height: number
  data: Uint8Array
}

/** An 8-bit RGB Flate image (a source PNG passed through) as RGBA. */
function flateRgb(stream: PDFRawStream): Image {
  const width = Number(stream.dict.get(PDFName.of('Width'))?.toString())
  const height = Number(stream.dict.get(PDFName.of('Height'))?.toString())
  const rgb = inflateSync(stream.contents)
  expect(rgb.length, 'raw 8-bit RGB').toBe(width * height * 3)
  const data = new Uint8Array(width * height * 4)
  for (let i = 0; i < width * height; i += 1) {
    data.set(rgb.subarray(i * 3, i * 3 + 3), i * 4)
    data[i * 4 + 3] = 255
  }
  return { width, height, data }
}

/** Pixels of each photo the PDF draws on page `index`, decoded. `jpegOnly`: every photo is a JPEG (an adjusted
 *  photo is drawn again and encoded); else an untouched PNG may pass through as Flate. */
function drawnPhotos(doc: PDFDocument, index = 0, jpegOnly = true): Image[] {
  const page = doc.getPage(index)
  const xObjects = page.node.Resources()?.lookup(PDFName.of('XObject'), PDFDict)
  return (xObjects?.entries() ?? []).flatMap(([, ref]) => {
    const stream = doc.context.lookup(ref)
    if (!(stream instanceof PDFRawStream)) return []
    if (stream.dict.get(PDFName.of('Subtype')) !== PDFName.of('Image'))
      return []
    const filter = stream.dict.get(PDFName.of('Filter'))
    if (!jpegOnly && filter === PDFName.of('FlateDecode'))
      return [flateRgb(stream)]
    expect(filter, `page ${String(index)}`).toBe(PDFName.of('DCTDecode'))
    return [jpeg.decode(stream.contents, { useTArray: true })]
  })
}

/** RGB of a few spread-out pixels. */
function samples(image: Image) {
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

/** Max − min channel: 0 for grey. */
const spreadOf = (rgb: number[]) => Math.max(...rgb) - Math.min(...rgb)

test.describe('harness on Polka (pdf-matches-screen)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(polkaUrl())
    await expect(page.locator('main.po-root')).toBeVisible()
    await page.addScriptTag({ content: bundle })
  })

  test('M1 a red photo at Saturation −100 prints grey, as on screen', async ({
    page,
  }) => {
    const painted = await page.evaluate(() =>
      (window as unknown as HarnessWindow).__pdfHarness('red', {
        brightness: 0,
        contrast: 0,
        saturation: -100,
      }),
    )
    expect(painted.skipped).toEqual([])

    const doc = await PDFDocument.load(new Uint8Array(painted.pdf))
    const photos = drawnPhotos(doc)
    expect(photos).toHaveLength(1)
    for (const rgb of photos.flatMap(samples)) {
      // R = G = B within 2: no colour left.
      expect(spreadOf(rgb), String(rgb)).toBeLessThanOrEqual(2)
    }
  })

  test('M2 a WebP photo prints instead of an empty frame', async ({ page }) => {
    const painted = await page.evaluate(() =>
      (window as unknown as HarnessWindow).__pdfHarness('webp'),
    )
    expect(painted.webpHead).toBe('WEBP')
    expect(painted.skipped).toEqual([])

    const doc = await PDFDocument.load(new Uint8Array(painted.pdf))
    const photos = drawnPhotos(doc)
    expect(photos).toHaveLength(1)
    for (const [r = 0, g = 0, b = 0] of photos.flatMap(samples)) {
      expect(b - r, 'the photo keeps its blue').toBeGreaterThan(100)
      expect(g).toBeLessThan(b)
    }
  })
})

/** The painter book's spread 1 (pages 2–3): four photo frames. */
const SPREAD = 'painter-spread-1'

interface BookRead {
  spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
}

async function photoFrames(page: Page, spreadId: string): Promise<string[]> {
  return page.evaluate((id) => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: BookRead }
    }
    const spread = api
      .getBookStoreSnapshot()
      .book.spreads.find((s) => s.id === id)
    return (spread?.frames ?? [])
      .filter((f) => f.assetId !== undefined)
      .map((f) => f.id)
  }, spreadId)
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The screen's RGB at a frame's middle on the Design table. */
async function screenRgb(page: Page, frameId: string): Promise<number[]> {
  const table = page.locator('.pk-design-table')
  const frame = page.locator(`.pk-design-frame[data-frame="${frameId}"]`)
  const [t, f] = await Promise.all([table.boundingBox(), frame.boundingBox()])
  if (t === null || f === null) throw new Error('frame not drawn')
  const [px] = await pixelsAt(table, [
    { x: f.x + f.width / 2 - t.x, y: f.y + f.height / 2 - t.y },
  ])
  if (px === undefined) throw new Error('no pixel')
  return px.slice(0, 3)
}

test('M3 Polka: Saturation −100 on pages 2–3 paints grey in Design and prints grey; pages 4–5 keep colour', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const folder = `polka-print-matches-${String(testInfo.workerIndex)}`
  await openPolkaPrintFixture(page, folder)
  await expectPolkaSurface(page, 'editor')
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as TestWindow).__polkaFrame !== undefined,
      ),
    )
    .toBe(true)

  const frames = await photoFrames(page, SPREAD)
  expect(frames).toHaveLength(4)
  for (const frameId of frames)
    await dispatch(page, {
      type: 'setFrameAdjust',
      spreadId: SPREAD,
      frameId,
      patch: { saturation: -100 },
    })

  // on screen: Design draws the four photos grey
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
    .click()
  await expect(page.locator('.pk-design-table')).toBeVisible()
  await page.mouse.move(2, 450)
  for (const frameId of frames)
    await expect
      .poll(async () => spreadOf(await screenRgb(page, frameId)), {
        message: `screen ${frameId}`,
      })
      .toBeLessThanOrEqual(3)

  // in print: pages 2–3 grey, pages 4–5 in colour
  // each page of a spread holds the spread's four photos
  const [pages = ''] = await polkaPrint(page)
  const doc = await PDFDocument.load(await readExportBytes(page, folder, pages))
  const adjusted = [1, 2].flatMap((i) => drawnPhotos(doc, i))
  expect(adjusted).toHaveLength(8)
  for (const rgb of adjusted.flatMap(samples))
    expect(spreadOf(rgb), `pages 2–3 ${String(rgb)}`).toBeLessThanOrEqual(2)
  const untouched = [3, 4].flatMap((i) => drawnPhotos(doc, i, false))
  expect(untouched).toHaveLength(8)
  expect(
    Math.max(...untouched.flatMap(samples).map(spreadOf)),
    'pages 4–5 keep their colour',
  ).toBeGreaterThan(20)
})
