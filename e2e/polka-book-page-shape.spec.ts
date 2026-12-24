import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { expectBookMade } from './fixtures/madeBook'
import { pixelsAt } from './fixtures/paintProbe'
import { standInPng } from './fixtures/samplePhotos'

// A book made from a photo folder is A5 portrait (14.8 × 21 cm): the whole book draws every cell in that shape
// (whole-book-page-shape). Folders are OPFS folders behind the folder dialog's double (as
// `polka-missing-files.spec.ts`); the photos are portrait stand-ins of two grounds.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
    __pairShapes?: number[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const PHOTOS = 12
/** A5 portrait: a spread's and a page's width to height. */
const PAIR = 296 / 210
const PAGE = 148 / 210

test.use({ viewport: { width: 1440, height: 900 } })

async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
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
  }, answers)
}

/** The OPFS folder `name` holding `count` portrait photos, red and green by turns. */
async function folder(page: Page, name: string, count: number) {
  const files = Array.from(
    { length: count },
    (_, i) =>
      [
        `p${String(i + 1).padStart(2, '0')}.png`,
        [...standInPng(800, 1200, i % 2 === 0 ? '#c0392b' : '#28b463')],
      ] as const,
  )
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
    { name, files },
  )
}

const plan = (page: Page) => page.getByRole('region', { name: 'Whole book' })
const paperOf = (page: Page, cell: string) =>
  plan(page).locator(`.pk-fp-cell${cell} .pk-fp-paper`).first()
const pairCell = '[data-kind="spread"]:not([data-side])'
const firstPage = '[data-kind="spread"][data-side="right"]'

/** A box's width to its height. */
async function aspectOf(box: Locator) {
  const b = await box.boundingBox()
  if (b === null) throw new Error('no box')
  return b.width / b.height
}

/** A pixel that is a photo's ground, not the white page. */
const isPhoto = ([r = 255, g = 255, b = 255]: number[]) =>
  Math.min(r, g, b) < 200

/** Every cell has the book's shape and its pages show their photos whole. */
async function expectBookShape(page: Page) {
  const pair = paperOf(page, pairCell)
  const one = paperOf(page, firstPage)
  await expect(pair.locator('.po-paper')).toBeVisible()
  await expect(one.locator('.po-paper')).toBeVisible()
  // the cards: a spread, page 1, the cover and an endpaper
  expect(await aspectOf(pair)).toBeCloseTo(PAIR, 1)
  expect(await aspectOf(one)).toBeCloseTo(PAGE, 1)
  expect(await aspectOf(paperOf(page, '[data-kind="cover"]'))).toBeCloseTo(
    PAGE,
    1,
  )
  expect(await aspectOf(paperOf(page, '[data-kind="endpaper"]'))).toBeCloseTo(
    PAIR,
    1,
  )
  // the drawn spread is as wide as its card; page 1's page is its whole card
  for (const card of [pair, one]) {
    const outer = await card.boundingBox()
    const drawn = await card.locator('.pk-spread').boundingBox()
    if (outer === null || drawn === null) throw new Error('no paper')
    expect(Math.abs(drawn.x - outer.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(drawn.width - outer.width)).toBeLessThanOrEqual(1)
  }
  // paint: each page's centre is its photo, not white paper
  await expect
    .poll(async () => {
      const box = await pair.boundingBox()
      const solo = await one.boundingBox()
      if (box === null || solo === null) return [false]
      const [left = [], right = []] = await pixelsAt(pair, [
        { x: box.width * 0.25, y: box.height / 2 },
        { x: box.width * 0.75, y: box.height / 2 },
      ])
      const [first = []] = await pixelsAt(one, [
        { x: solo.width / 2, y: solo.height / 2 },
      ])
      return [isPhoto(left), isPhoto(right), isPhoto(first)]
    })
    .toEqual([true, true, true])
}

test('a book made from a folder: the whole book draws A5 portrait cells, before and after a reload', async ({
  page,
}) => {
  await stubPicker(page, ['My books', 'Trip'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await folder(page, 'Trip', PHOTOS)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expectBookMade(page, PHOTOS)
  await expect(page.getByText('14.8 × 21 cm')).toBeVisible()
  await expectBookShape(page)

  await page.keyboard.press('Control+s')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  // every frame after the reload: the spread card's shape whenever one is drawn (the first drawn frame included)
  await page.addInitScript((cell) => {
    const shapes: number[] = []
    window.__pairShapes = shapes
    const look = () => {
      const paper = document.querySelector(`.pk-fp-cell${cell} .pk-fp-paper`)
      const box = paper?.getBoundingClientRect()
      if (box !== undefined && box.height > 0)
        shapes.push(box.width / box.height)
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  }, pairCell)
  await page.reload()
  await expect(plan(page)).toBeVisible({ timeout: 30_000 })
  await expectBookShape(page)
  // the reopened book is never drawn in another shape first (the session's 300 × 300 mm stand-in is 2)
  const shapes = await page.evaluate(() => window.__pairShapes ?? [])
  expect(shapes.length).toBeGreaterThan(0)
  expect(shapes.filter((shape) => Math.abs(shape - PAIR) > 0.05)).toEqual([])
})
