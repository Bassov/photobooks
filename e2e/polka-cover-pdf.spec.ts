import { PDFDocument } from '@cantoo/pdf-lib'
import type { Page, TestInfo } from '@playwright/test'
import { coverFront, titleInk } from '../src/core/coverDesign'
import { pageContent, pageLines } from '../src/core/pdf/pdfText.test-helpers'
import { bookCoverGeometry } from '../src/core/print/coverGeometry'
import type { Book } from '../src/core/schema'
import { expect, test } from './fixtures/coverage'
import { openPrintFixture, readExportBytes } from './fixtures/printJob'

// polka-cover-pdf (rd-prod-w5 P35p): a book with a cover design exports a
// cover PDF whose band, photo and title stand in `coverFront`'s boxes, the
// one source the product's cover screen (P35b) draws from too.

test.use({ viewport: { width: 1440, height: 900 } })

const TITLE = 'Summer by the sea'
const HALF_MM = 0.5

const folderFor = (testInfo: TestInfo) =>
  `cover-pdf-e2e-${String(testInfo.workerIndex)}-${String(Date.now())}`

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) {
      throw new Error('dispatchBookOpForTests missing')
    }
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The book store's snapshot (the e2e `Window` typing leaves it out). */
interface BookWindow {
  __photobooksProject?: { getBookStoreSnapshot: () => { book: unknown } }
}

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

const RECT = /(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re/g
const rectsIn = (text: string): Rect[] =>
  [...text.matchAll(RECT)].map(([, x, y, width, height]) => ({
    x: Number(x),
    y: Number(y),
    width: Number(width),
    height: Number(height),
  }))

function meet(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x)
  const y = Math.max(a.y, b.y)
  return {
    x,
    y,
    width: Math.min(a.x + a.width, b.x + b.width) - x,
    height: Math.min(a.y + a.height, b.y + b.height) - y,
  }
}

function expectNear(actual: Rect | undefined, expected: Rect) {
  const sides = (r: Rect | undefined) => [r?.x, r?.y, r?.width, r?.height]
  const want = sides(expected)
  sides(actual).forEach((value, index) => {
    expect(Math.abs((value ?? NaN) - (want[index] ?? NaN))).toBeLessThan(
      HALF_MM,
    )
  })
}

test('a band cover exports a PDF with the design’s band, photo and title', async ({
  page,
}, testInfo) => {
  const folder = folderFor(testInfo)
  await openPrintFixture(page, folder)
  await dispatch(page, { type: 'setCoverText', panel: 'front', text: TITLE })
  await dispatch(page, { type: 'setCoverStyle', patch: { design: 'band' } })
  const book = JSON.parse(
    await page.evaluate(() =>
      JSON.stringify(
        (
          window as unknown as BookWindow
        ).__photobooksProject?.getBookStoreSnapshot().book,
      ),
    ),
  ) as Book
  expect(book.cover.style.design).toBe('band')

  await page.getByTestId('print').click()
  const dialog = page.getByTestId('print-dialog')
  await expect(dialog).toHaveAttribute('data-step', 'opts')
  await expect(page.getByTestId('print-check')).not.toHaveAttribute(
    'data-state',
    'checking',
  )
  await page.getByTestId('print-go').click()
  await expect(dialog).toHaveAttribute('data-step', 'done', { timeout: 60_000 })
  const [coverFile = ''] = (
    (await page.getByTestId('print-done-cover').textContent()) ?? ''
  ).split(' · ')
  expect(coverFile).toMatch(/-cover\.pdf$/)

  // The file opens: one page, the title set in the band.
  const doc = await PDFDocument.load(
    await readExportBytes(page, folder, coverFile),
  )
  expect(doc.getPageCount()).toBe(1)
  const pdfPage = doc.getPage(0)
  const content = pageContent(doc, pdfPage)
  expect(pageLines(doc, pdfPage)).toContain(TITLE)

  const geometry = bookCoverGeometry(book)
  const board = geometry.rects.front
  const front = coverFront('band', {
    title: TITLE,
    aspect: geometry.trimW / geometry.trimH,
  })
  const onBoard = (box: { x: number; y: number; w: number; h: number }) => ({
    x: board.x + box.x * board.width,
    y: board.y + box.y * board.height,
    width: box.w * board.width,
    height: box.h * board.height,
  })

  // The band: filled white, on the front board where coverFront puts it.
  const white = /\b1 1 1 rg\s+((?:\S+ \S+ \S+ \S+ re\s+)+)f\b/.exec(content)
  const [frontBand] = rectsIn(white?.[1] ?? '')
  expectNear(
    frontBand && meet(frontBand, board),
    onBoard(front.band ?? front.title.box),
  )

  // The photo (when the fixture's front has one) is clipped above the band.
  const clips = [...content.matchAll(/(\S+ \S+ \S+ \S+ re)\s+W\s+n/g)]
    .slice(1)
    .flatMap(([, re]) => rectsIn(re ?? ''))
  const photos = [book.cover.front.assetId].filter((id) => id !== undefined)
  expect(clips).toHaveLength(photos.length)
  clips.forEach((clip) => {
    expectNear(
      meet(clip, board),
      onBoard(front.photo ?? front.band ?? front.title.box),
    )
  })

  // The title: the design's size, ink on the band, in the band's box.
  const sizeMm = front.title.size * geometry.trimW
  const sizes = [...content.matchAll(/(-?[\d.]+) Tf/g)].map(([, s]) =>
    Number(s),
  )
  expect(sizes.at(-1)).toBeCloseTo(sizeMm, 4)
  const ink = titleInk('band', book.cover.style.backFill, undefined)
  const channels = [1, 3, 5].map((at) =>
    (parseInt(ink.slice(at, at + 2), 16) / 255).toFixed(3),
  )
  const fills = [...content.matchAll(/(\S+) (\S+) (\S+) rg/g)]
  expect(
    fills
      .at(-1)
      ?.slice(1)
      .map((value) => Number(value).toFixed(3)),
  ).toEqual(channels)
  const [, tmY] = /1 0 0 -1 \S+ (\S+) Tm(?![\s\S]*\bTm\b)/.exec(content) ?? []
  const band = onBoard(front.band ?? front.title.box)
  expect(Number(tmY)).toBeGreaterThan(band.y)
  expect(Number(tmY)).toBeLessThan(band.y + band.height)
})
