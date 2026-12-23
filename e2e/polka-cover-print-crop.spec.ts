import { crc32, deflateSync } from 'node:zlib'
import { PDFDocument } from '@cantoo/pdf-lib'
import type { Page } from '@playwright/test'
// @ts-expect-error -- a plain .mjs script with no types (polka-rest-output uses it too)
import { pdfjsDir, renderPdfPages } from '../scripts/pdf-pages.mjs'
import { bookCoverGeometry } from '../src/core/print/coverGeometry'
import type { Book } from '../src/core/schema'
import { expect, test } from './fixtures/coverage'
import { expectBookMade } from './fixtures/madeBook'
import { pixelsAt } from './fixtures/paintProbe'
import { polkaBookReady } from './fixtures/polkaHost'
import { polkaPrint, readExportBytes } from './fixtures/printJob'

// cover-print-follows-screen: the cover's PDF shows the part of the front photo the Cover screen shows, turned the
// same way. A photo of four coloured quarters is turned once on the Cover screen, zoomed to 200 % and moved off
// its middle; the saved cover PDF, drawn with pdf.js, has the screen's colour at every probe point of the front.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

test.use({ viewport: { width: 1440, height: 900 } })

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const LIBRARY = 'Polka'
const TRIP = 'Trip'

type Rgb = readonly [number, number, number]
/** The quarters: top-left, top-right, bottom-left, bottom-right. */
const QUARTERS: Record<string, Rgb> = {
  red: [230, 40, 40],
  yellow: [240, 220, 40],
  green: [40, 200, 70],
  blue: [40, 80, 230],
}
const [TL, TR, BL, BR] = Object.values(QUARTERS) as [Rgb, Rgb, Rgb, Rgb]

function pngChunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(4)
  head.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([head, body, crc])
}

/** A `w` × `h` RGB PNG in four flat quarters. */
function quartersPng(w: number, h: number): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  const row = (left: Rgb, right: Rgb) =>
    Buffer.from([
      0,
      ...Array.from({ length: w }, (_, x) => [
        ...(x < w / 2 ? left : right),
      ]).flat(),
    ])
  const top = row(TL, TR)
  const bottom = row(BL, BR)
  const raw = Buffer.concat(
    Array.from({ length: h }, (_, y) => (y < h / 2 ? top : bottom)),
  )
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

/** The nearest quarter's name, or `none` past 90 per channel on average. */
function quarterOf(px: readonly number[]): string {
  let best = 'none'
  let least = 3 * 90
  for (const [name, rgb] of Object.entries(QUARTERS)) {
    const d = rgb.reduce((sum, v, i) => sum + Math.abs(v - (px[i] ?? 0)), 0)
    if (d < least) {
      least = d
      best = name
    }
  }
  return best
}

interface Api {
  getBookStoreSnapshot: () => { book: Book; importRunning: boolean }
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
}

const snapshot = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book, importRunning } = a.getBookStoreSnapshot()
    return { book: JSON.parse(JSON.stringify(book)) as Book, importRunning }
  })

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    a.dispatchBookOpForTests(bookOp)
  }, op)
}

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

/** `?ui=polka`, the library `Polka`, a book from the OPFS folder `Trip` holding `files` (as polka-missing-files). */
async function makeBook(page: Page, files: [string, Buffer][]) {
  await page.addInitScript(
    (given) => {
      window.__pickerCalls = 0
      window.__pickerAnswers = given
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        value: async () => {
          const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
          window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
          if (answer === undefined) {
            throw new DOMException('closed', 'AbortError')
          }
          const root = await navigator.storage.getDirectory()
          return root.getDirectoryHandle(answer, { create: true })
        },
      })
    },
    [LIBRARY, TRIP],
  )
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await page.evaluate(
    async ({ name, files }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle(name, { create: true })
      for (const [file, bytes] of files) {
        const handle = await dir.getFileHandle(file, { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes))
        await writable.close()
      }
    },
    {
      name: TRIP,
      files: files.map(([name, bytes]) => [name, [...bytes]] as const),
    },
  )
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect
    .poll(async () => (await snapshot(page)).importRunning, {
      timeout: 30_000,
    })
    .toBe(false)
  await expectBookMade(page, files.length)
}

const front = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"]')
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const ring = (page: Page) => page.locator('.pk-coverphoto-ring')

/** Probe points on the front in fractions of the trim: a 7 × 7 grid inside it. */
const GRID = [0.08, 0.22, 0.36, 0.5, 0.64, 0.78, 0.92]
const SPOTS = GRID.flatMap((y) => GRID.map((x) => ({ x, y })))
/** A spot's neighbours this far off on each axis: a spot is read only where the screen is one quarter around it. */
const NEAR = 0.03

test('a cover photo turned once, at 200 % and off its middle, prints the part the Cover screen shows', async ({
  page,
  browser,
}) => {
  await makeBook(page, [
    ['a-quarters.png', quartersPng(1200, 800)],
    ['b-quarters.png', quartersPng(1200, 800)],
  ])
  const made = (await snapshot(page)).book
  const photo = need(
    Object.entries(made.assets).find(([, a]) =>
      a.relativePath?.endsWith('a-quarters.png'),
    )?.[0],
    'the quarters photo',
  )
  await dispatch(page, { type: 'setCoverStyle', patch: { design: 'photo' } })
  await dispatch(page, { type: 'setCoverText', panel: 'front', text: '' })
  await dispatch(page, { type: 'setCoverPhoto', assetId: photo })

  // the Cover screen
  await page
    .locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"] .pk-fp-paper')
    .click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  const face = need(await front(page).boundingBox(), 'the front')
  await page.mouse.click(face.x + face.width * 0.5, face.y + face.height * 0.5)
  await expect(ring(page)).toBeVisible()

  // turned once (a turn lays it back at 100 % in the middle), then 200 % and moved off its middle
  await bar(page).getByRole('button', { name: 'Rotate' }).click()
  await expect
    .poll(
      async () => (await snapshot(page)).book.cover.front.crop?.quarterTurns,
    )
    .toBe(1)
  await bar(page).getByRole('slider', { name: 'Zoom' }).focus()
  for (let step = 0; step < 4; step += 1) {
    await page.keyboard.press('Shift+ArrowRight')
  }
  await expect
    .poll(async () => (await snapshot(page)).book.cover.front.crop?.zoom)
    .toBe(2)
  const from = { x: face.x + face.width * 0.4, y: face.y + face.height * 0.6 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (const k of [0.25, 0.5, 0.75, 1]) {
    await page.mouse.move(
      from.x + face.width * 0.12 * k,
      from.y + face.height * 0.1 * k,
    )
  }
  await page.mouse.up()
  const crop = need((await snapshot(page)).book.cover.front.crop, 'the crop')
  expect(crop).toMatchObject({ zoom: 2, quarterTurns: 1 })
  expect(Math.abs(crop.center.x - 0.5)).toBeGreaterThan(0.03)
  expect(Math.abs(crop.center.y - 0.5)).toBeGreaterThan(0.03)
  await page.keyboard.press('Escape')
  await expect(ring(page)).toHaveCount(0)
  await page.mouse.move(2, 2)

  // the screen's colour around every spot; a spot on a quarter's edge is left out
  const probes = SPOTS.flatMap((s) =>
    [
      [0, 0],
      [-NEAR, 0],
      [NEAR, 0],
      [0, -NEAR],
      [0, NEAR],
    ].map(([dx = 0, dy = 0]) => ({
      x: Math.round((s.x + dx) * face.width),
      y: Math.round((s.y + dy) * face.height),
    })),
  )
  const shown = (await pixelsAt(front(page), probes)).map(quarterOf)
  const inside = SPOTS.flatMap((spot, i) => {
    const around = shown.slice(i * 5, i * 5 + 5)
    const [at = 'none'] = around
    return at !== 'none' && around.every((q) => q === at)
      ? [{ spot, quarter: at }]
      : []
  })
  // the screen shows parts of three quarters or more, each over some spots
  const seen = new Set(inside.map((s) => s.quarter))
  expect(seen.size).toBeGreaterThanOrEqual(3)
  expect(inside.length).toBeGreaterThanOrEqual(20)

  // the cover's PDF
  await page.keyboard.press('Control+s')
  await polkaBookReady(page, { saved: true })
  const book = (await snapshot(page)).book
  const [, coverFile = ''] = await polkaPrint(page)
  expect(coverFile).toMatch(/-cover\.pdf$/)
  const bytes = await readExportBytes(page, LIBRARY, coverFile)
  const pdfPage = (await PDFDocument.load(bytes)).getPage(0)
  const media = pdfPage.getMediaBox()
  const trim = pdfPage.getTrimBox()
  const SCALE = 1
  const rendered = (await renderPdfPages({
    browser,
    bytes: Buffer.from(bytes),
    libDir: (pdfjsDir as () => string)(),
    scale: SCALE,
    range: [1, 1],
  })) as { pages: { png: Buffer }[] }
  const png = need(rendered.pages[0], 'the rendered page').png

  // a spot on the front's trim → the rendered page's px (pt from the media's bottom-left; mm on the sheet from
  // the trim box's top-left)
  const board = bookCoverGeometry(book).rects.front
  const PT = 72 / 25.4
  const at = ({ x, y }: { x: number; y: number }) => ({
    x: Math.floor(
      (trim.x - media.x + (board.x + x * board.width) * PT) * SCALE,
    ),
    y: Math.floor(
      (media.y +
        media.height -
        (trim.y + trim.height) +
        (board.y + y * board.height) * PT) *
        SCALE,
    ),
  })
  const blank = await browser.newPage()
  const printed = await blank.evaluate(
    async ({ b64, points }) => {
      const blob = new Blob([
        Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)),
      ])
      const image = await createImageBitmap(blob)
      const canvas = new OffscreenCanvas(image.width, image.height)
      const ctx = canvas.getContext('2d')
      if (ctx === null) throw new Error('no 2d')
      ctx.drawImage(image, 0, 0)
      return points.map(({ x, y }) => [...ctx.getImageData(x, y, 1, 1).data])
    },
    {
      b64: png.toString('base64'),
      points: inside.map(({ spot }) => at(spot)),
    },
  )
  await blank.close()
  expect(
    printed.map(quarterOf).map((quarter, i) => ({
      spot: inside[i]?.spot,
      quarter,
    })),
  ).toEqual(inside.map(({ spot, quarter }) => ({ spot, quarter })))
})
