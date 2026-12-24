import { PDFDocument } from '@cantoo/pdf-lib'
import type { Browser, Locator, Page } from '@playwright/test'
// @ts-expect-error -- a plain .mjs script with no types (polka-cover-print-crop uses it too)
import { pdfjsDir, renderPdfPages } from '../scripts/pdf-pages.mjs'
import { pageContent } from '../src/core/pdf/pdfText.test-helpers'
import { bookCoverGeometry } from '../src/core/print/coverGeometry'
import type { RectMm } from '../src/core/geometry/types'
import { expect, test } from './fixtures/coverage'
import {
  dispatch,
  LIBRARY,
  makeBook,
  need,
  quartersPng,
  snapshot,
} from './fixtures/coverQuarters'
import { pixelsAt, type Point } from './fixtures/paintProbe'
import {
  closeFinishSheet,
  openFinishSheet,
  pdfCard,
} from './fixtures/polkaHost'
import { polkaPrint, readExportBytes } from './fixtures/printJob'

// cover-pdf-back-band: the cover's PDF of *Photo with a title band* paints what the Cover screen shows. The back is
// the cloth all over (no white band, no grey title in its corner), its small text and its yellow dot where the
// screen has them, the spine's capitals read down from under its top, and the wrap's fold marks frame the
// closed cover the Finish sheet states. The PDF is drawn with pdf.js and read at the screen's own spots.

test.use({ viewport: { width: 1440, height: 900 } })

type Rgb = readonly number[]

const near = (a: Rgb | undefined, b: Rgb, by: number) =>
  a !== undefined &&
  [0, 1, 2].every((i) => Math.abs((a[i] ?? NaN) - (b[i] ?? NaN)) <= by)

const hexRgb = (hex: string): Rgb =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))

/** Spots on the back, in fractions of the face: everywhere off its text's row and its dot, the old band's part too. */
const BACK_SPOTS: Point[] = [0.06, 0.3, 0.5, 0.7, 0.94].flatMap((x) =>
  [0.05, 0.2, 0.35, 0.6, 0.8, 0.86, 0.92, 0.97].map((y) => ({ x, y })),
)

/** A face's box in the page (CSS px). */
async function boxOf(locator: Locator) {
  return need(await locator.boundingBox(), 'a face')
}

/** The rendered PDF page's pixels at `points` (px of the page as rendered). */
async function pdfPixels(
  browser: Browser,
  png: Buffer,
  points: Point[],
): Promise<number[][]> {
  const blank = await browser.newPage()
  const read = await blank.evaluate(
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
    { b64: png.toString('base64'), points },
  )
  await blank.close()
  return read
}

/** Steps 1–2: the library `Polka`, the photo folder `Trip`; the Cover, *Photo with a title band*, IMG_1010 on the front. */
async function makeBandCover(page: Page) {
  await makeBook(page, [
    ['IMG_1010.png', quartersPng(1200, 800)],
    ['IMG_1011.png', quartersPng(1200, 800)],
  ])
  const photo = async () =>
    Object.entries((await snapshot(page)).book.assets).find(([, a]) =>
      a.relativePath?.endsWith('IMG_1010.png'),
    )?.[0]
  await expect.poll(photo, { timeout: 30_000 }).toBeDefined()
  await page
    .locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"] .pk-fp-paper')
    .click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  await page
    .getByRole('toolbar', { name: 'Cover' })
    .getByRole('button', { name: 'Photo with a title band' })
    .click()
  // the drop of IMG_1010 on the front: the op the tray's drop dispatches
  await dispatch(page, {
    type: 'setCoverPhoto',
    assetId: need(await photo(), 'IMG_1010'),
  })
  await expect
    .poll(async () => (await snapshot(page)).book.cover.style.design)
    .toBe('band')
  await expect(
    page.locator('.pk-coverset-face[data-face="front"] .pk-cover-top img'),
  ).toBeVisible()
}

test('the cover PDF of Photo with a title band paints the back, the spine and the marks as the Cover screen', async ({
  page,
  browser,
}) => {
  await makeBandCover(page)
  const { book } = await snapshot(page)
  const cloth = hexRgb(book.cover.style.backFill)
  expect(book.cover.back.text).not.toBe('')
  expect(book.cover.spine.text).not.toBe('')

  // the screen: the back's cloth at every spot, its yellow dot, its text's row, the spine's run
  const back = page.locator('.pk-coverset-face[data-face="back"]')
  const backBox = await boxOf(back)
  const at = (p: Point) => ({ x: p.x * backBox.width, y: p.y * backBox.height })
  const screenBack = await pixelsAt(back, BACK_SPOTS.map(at))
  screenBack.forEach((px) => {
    expect(near(px, cloth, 6)).toBe(true)
  })
  const dotBox = await boxOf(back.locator('.pk-cover-dot'))
  const dot = {
    x: (dotBox.x + dotBox.width / 2 - backBox.x) / backBox.width,
    y: (dotBox.y + dotBox.height / 2 - backBox.y) / backBox.height,
  }
  const [screenDot] = await pixelsAt(back, [at(dot)])
  expect(near(screenDot, [255, 212, 0], 30)).toBe(true)
  const textBox = await boxOf(back.locator('.pk-cover-backtext > *').first())
  const textRow = {
    top: (textBox.y - backBox.y) / backBox.height,
    bottom: (textBox.y + textBox.height - backBox.y) / backBox.height,
  }
  const spine = page.locator('.pk-coverset-face[data-face="spine"]')
  const spineBox = await boxOf(spine)
  const runBox = await boxOf(spine.locator('.pk-coverset-spinetext'))
  const screenRun = {
    top: (runBox.y - spineBox.y) / spineBox.height,
    bottom: (runBox.y + runBox.height - spineBox.y) / spineBox.height,
  }
  expect(await spine.locator('.pk-coverset-spinetext').innerText()).toBe(
    book.cover.spine.text.toUpperCase(),
  )

  // step 3: Finish; the size it states for the cover under the open Options ("The cover in another, 30.8 × 21 cm
  // with its spine."), then Save PDF and the cover's file
  await openFinishSheet(page)
  await pdfCard(page)
    .getByRole('button', { name: /^Options/ })
    .click()
  const note = pdfCard(page).locator('.pk-finish-optnote')
  await expect(note).toContainText('cm with its spine')
  const stated = /(\d+(?:[.,]\d+)?) × (\d+(?:[.,]\d+)?) cm/.exec(
    await note.innerText(),
  )
  await closeFinishSheet(page)
  const [, coverFile = ''] = await polkaPrint(page)
  expect(coverFile).toMatch(/-cover\.pdf$/)
  const cm = (s: string | undefined) => Number((s ?? '').replace(',', '.'))
  const statedMm = { w: cm(stated?.[1]) * 10, h: cm(stated?.[2]) * 10 }
  const bytes = await readExportBytes(page, LIBRARY, coverFile)
  const doc = await PDFDocument.load(bytes)
  const pdfPage = doc.getPage(0)
  const media = pdfPage.getMediaBox()
  const trim = pdfPage.getTrimBox()
  const rendered = (await renderPdfPages({
    browser,
    bytes: Buffer.from(bytes),
    libDir: (pdfjsDir as () => string)(),
    scale: 1,
    range: [1, 1],
  })) as { pages: { png: Buffer }[] }
  const png = need(rendered.pages[0], 'the rendered page').png

  // sheet mm → the rendered page's px (pt from the media's bottom-left, mm from the trim box's top-left)
  const geometry = bookCoverGeometry(book)
  const PT = 72 / 25.4
  const onSheet = (board: RectMm, p: Point) => ({
    x: Math.floor(trim.x - media.x + (board.x + p.x * board.width) * PT),
    y: Math.floor(
      media.y +
        media.height -
        (trim.y + trim.height) +
        (board.y + p.y * board.height) * PT,
    ),
  })
  const onBack = (p: Point) => onSheet(geometry.rects.back, p)

  // the back: the cloth at every screen spot (no white band, no front layout), the yellow dot at the screen's
  const printed = await pdfPixels(
    browser,
    png,
    [...BACK_SPOTS, dot].map(onBack),
  )
  expect(BACK_SPOTS.filter((_, i) => !near(printed[i], cloth, 10))).toEqual([])
  expect(near(printed.at(-1), [255, 212, 0], 30)).toBe(true)

  // the back's text: light ink in the screen's text row across the back's middle, nowhere under it
  const rows = (from: number, to: number, x0: number, x1: number) =>
    Array.from({ length: 40 }, (_, i) => from + ((to - from) * i) / 39).flatMap(
      (y) =>
        Array.from({ length: 30 }, (_, j) => ({
          x: x0 + ((x1 - x0) * j) / 29,
          y,
        })),
    )
  const inRow = rows(textRow.top, textRow.bottom, 0.4, 0.6)
  const rowInk = await pdfPixels(browser, png, inRow.map(onBack))
  expect(rowInk.filter((px) => !near(px, cloth, 40)).length).toBeGreaterThan(10)

  // the spine: its capitals' ink along the spine's middle starts and ends where the screen's run does
  const down = Array.from({ length: 400 }, (_, i) => ({ x: 0.5, y: i / 399 }))
  const across = [0.3, 0.4, 0.5, 0.6, 0.7]
  const spineInk = await pdfPixels(
    browser,
    png,
    across.flatMap((x) =>
      down.map((p) => onSheet(geometry.rects.spine, { x, y: p.y })),
    ),
  )
  const inked = down
    .map((p, i) => ({
      y: p.y,
      ink: across.some(
        (_, k) => !near(spineInk[k * down.length + i], cloth, 40),
      ),
    }))
    .filter(({ ink }) => ink)
    .map(({ y }) => y)
  expect(inked.length).toBeGreaterThan(5)
  expect(Math.abs((inked[0] ?? NaN) - screenRun.top)).toBeLessThan(0.015)
  expect(Math.abs((inked.at(-1) ?? NaN) - screenRun.bottom)).toBeLessThan(0.02)

  // the marks: the wrap's folds frame the closed cover the Finish sheet states (31 × 21 cm in the steps)
  const content = pageContent(doc, pdfPage)
  const marks = content.slice(content.lastIndexOf(' w'))
  const starts = [...marks.matchAll(/(-?[\d.]+) (-?[\d.]+) m/g)].map(
    ([, x, y]) => ({
      x: Number(x),
      y: Number(y),
    }),
  )
  const above = [
    ...new Set(starts.filter((p) => p.y < 0).map((p) => p.x)),
  ].sort((a, b) => a - b)
  const beside = [
    ...new Set(starts.filter((p) => p.x < 0).map((p) => p.y)),
  ].sort((a, b) => a - b)
  const { wrap, coverW, trimH, sheetW, sheetH } = geometry
  expect(above).toEqual(
    [
      0,
      wrap,
      geometry.rects.spine.x,
      geometry.rects.spine.x + geometry.spine,
      wrap + coverW,
      sheetW,
    ].map((x) => expect.closeTo(x, 3)),
  )
  expect(beside).toEqual(
    [0, wrap, wrap + trimH, sheetH].map((y) => expect.closeTo(y, 3)),
  )
  const span = (xs: number[], from: number, to: number) =>
    need(xs[to], 'a fold') - need(xs[from], 'a fold')
  expect(Math.abs(span(above, 1, 4) - statedMm.w)).toBeLessThan(0.5)
  expect(Math.abs(span(beside, 1, 2) - statedMm.h)).toBeLessThan(0.5)
})
