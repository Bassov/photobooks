import { PDFDocument } from '@cantoo/pdf-lib'
// @ts-expect-error -- a plain .mjs script with no types (polka-rest-output uses it too)
import { pdfjsDir, renderPdfPages } from '../scripts/pdf-pages.mjs'
import { bookCoverGeometry } from '../src/core/print/coverGeometry'
import { expect, test } from './fixtures/coverage'
import {
  coverFront,
  insideQuarters,
  LIBRARY,
  makeCroppedCover,
  need,
  quarterOf,
  snapshot,
} from './fixtures/coverQuarters'
import { polkaBookReady } from './fixtures/polkaHost'
import { polkaPrint, readExportBytes } from './fixtures/printJob'

// cover-print-follows-screen: the cover's PDF shows the part of the front photo the Cover screen shows, turned the
// same way. A photo of four coloured quarters is turned once on the Cover screen, zoomed to 200 % and moved off
// its middle; the saved cover PDF, drawn with pdf.js, has the screen's colour at every probe point of the front.

test.use({ viewport: { width: 1440, height: 900 } })

test('a cover photo turned once, at 200 % and off its middle, prints the part the Cover screen shows', async ({
  page,
  browser,
}) => {
  await makeCroppedCover(page)

  // the screen's colour around every spot; a spot on a quarter's edge is left out
  const inside = await insideQuarters(coverFront(page))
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
