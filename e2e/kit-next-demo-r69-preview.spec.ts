import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item rd-demo-r69-preview (Designer parity rd-demo 2026-12-08, review M225, tracker M228): the demo's Preview is
// the book's Preview. The bar's Preview, from the Whole book and from a spread, opens rd-shelf's Preview book of the
// session's book (the book in the hand under Preview's strip; no flat `.pk-spread`), and `Open the book` opens it in
// the reader: its pages 1296 wide at a 1440 window with the reader's strip under them (Studio `57b`). Closing the
// reader returns to Preview.

const NEXT = '/uikit/next/'
/** Studio `57b`: the reader's two pages, 72 to 1368 at a 1440 window. */
const PAGES_W = 1296

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const layer = (page: Page) => page.getByRole('dialog', { name: 'Preview' })
const site = (page: Page) => layer(page).locator('.pk-site.ps-pv')
const front = (page: Page) => site(page).locator('.ps-reader-front')

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

async function open(page: Page, place: string) {
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(demo(page)).toBeVisible()
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await page.evaluate(() => document.fonts.ready)
}

/** No animation of the page still running (the Preview's fade, the book's springs, the reader's reveal). */
async function settled(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(
              (a) =>
                a.playState === 'running' &&
                a.effect?.getTiming().iterations !== Infinity,
            ).length,
      ),
    )
    .toBe(0)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** The reader's open pages: the union of its two halves. */
async function pagesBox(page: Page) {
  const halves = await site(page).locator('.ps-rd-half').all()
  expect(halves.length).toBe(2)
  const [a, b] = await Promise.all(halves.map(box))
  if (!a || !b) throw new Error('no halves')
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  }
}

for (const place of ['Whole book', 'Spread']) {
  test(`M228 ${place}: Preview is the session's Preview book; Open the book opens the reader, closing it returns to Preview`, async ({
    page,
  }) => {
    await open(page, place)
    const title = (await bar(page).locator('.pk-title').textContent()) ?? ''
    expect(title).not.toBe('')
    await bar(page)
      .getByRole('button', { name: 'Preview', exact: true })
      .click()

    // Preview: its strip over the book in the hand, no flat spread
    await expect(layer(page)).toBeVisible()
    await expect(layer(page).locator('.pk-preview-top')).toBeVisible()
    await expect(layer(page).locator('.pk-preview-title')).toHaveText(title)
    await expect(site(page)).toHaveAttribute('data-state', 'hand')
    await expect(layer(page).locator('.pk-spread')).toHaveCount(0)
    await expect(page.locator('.pk-preview-spread')).toHaveCount(0)
    const book = site(page).locator('.ps-b3d-stage .ps-b3d')
    await expect(book).toBeVisible()
    await settled(page)
    // paint: the book's middle is the book, not the layer's ground
    const l = await box(layer(page))
    const bk = await box(book)
    const [mid] = await pixelsAt(layer(page), [
      { x: bk.x - l.x + bk.width / 2, y: bk.y - l.y + bk.height / 2 },
    ])
    expect(Math.min(...(mid ?? []).slice(0, 3))).toBeLessThan(0xd9 - 3)

    // Open the book: the reader of the session's book, pages 1296 wide with the reader's strip under them
    await layer(page).getByRole('button', { name: 'Open the book' }).click()
    await expect(site(page)).toHaveAttribute('data-state', 'reading')
    await expect(front(page)).toHaveClass(/\bis-on\b/)
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)
    await expect(front(page).locator('.ps-rd-title')).toHaveText(title)
    await settled(page)
    const pages = await pagesBox(page)
    expect(Math.abs(pages.width - PAGES_W)).toBeLessThanOrEqual(1)
    const strip = front(page).locator('.ps-rd-strip')
    await expect(strip).toBeVisible()
    expect((await box(strip)).y).toBeGreaterThanOrEqual(pages.y + pages.height)
    // paint: the page area is the book's paper, not the reader's dark room; the room is dark beside the pages
    const at = (x: number, y: number) => ({ x: x - l.x, y: y - l.y })
    const [paper, room] = await pixelsAt(layer(page), [
      // the right page's outer margin (the reader opens at the cover: the left page is the cloth)
      at(pages.x + pages.width - 12, pages.y + pages.height / 2),
      at(pages.x / 2 - 8, pages.y + pages.height / 2),
    ])
    const lum = ([r = 0, g = 0, b = 0]: readonly number[]) =>
      0.2126 * r + 0.7152 * g + 0.0722 * b
    expect(lum(paper ?? [])).toBeGreaterThan(200)
    expect(lum(room ?? [])).toBeLessThan(90)

    // Close the book: back to Preview, the book in the hand under its strip
    await front(page)
      .getByRole('button', { name: 'Close the book' })
      .first()
      .click()
    await expect(site(page)).toHaveAttribute('data-state', 'hand')
    await expect(layer(page)).toBeVisible()
    await expect(layer(page).locator('.pk-preview-top')).toBeVisible()

    await layer(page).getByRole('button', { name: 'Back to editing' }).click()
    await expect(layer(page)).toHaveCount(0)
  })
}
