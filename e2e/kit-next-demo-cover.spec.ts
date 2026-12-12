import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer spec rd-demo 4.5 / 6 / 7 X7: the cover's joins of the walk on `#/demo` of the new kit. CoverDemo holds
// rd-book's frame, the Cover and the Endpaper screens: every move between them is `at` (the strip's select follows),
// every change of the cover is `keepBook` (the whole book's cells, the book opened again from Books).

const NEXT = '/uikit/next/'
/** rd-cover's second colour (hand-off rd-cover-2 4.1), as painted. */
const BLUE = '#1f5a73'
const BLUE_RGB = [31, 90, 115]

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const barTitle = (page: Page) => bar(page).locator('.pk-title')
const backTo = (page: Page, word: 'Books' | 'Whole book') =>
  bar(page).getByRole('button', { name: word, exact: true })
const wholeBook = (page: Page) =>
  page.locator('.pk-demo-part').getByRole('region', { name: 'Whole book' })
const coverCell = (page: Page, name: 'Cover' | 'Back cover') =>
  wholeBook(page).getByRole('link', { name, exact: true })
const endpaperCells = (page: Page) =>
  wholeBook(page)
    .getByRole('list')
    .getByRole('listitem', { name: 'Endpaper', exact: true })
const onTable = (page: Page) =>
  page.locator('.pk-demo-part .pk-ontable-paper .pk-spread')
const faces = (page: Page) =>
  page.locator('.pk-demo-part').getByRole('group', { name: 'Cover' })
const coverBar = (page: Page) =>
  page.getByRole('toolbar', { name: 'Cover', exact: true })
const endpaperBar = (page: Page) =>
  page.getByRole('toolbar', { name: 'Endpaper', exact: true })
const swatch = (page: Page, colour: string) =>
  coverBar(page)
    .getByRole('group', { name: 'Colour', exact: true })
    .getByRole('button', { name: colour, exact: true })
const tiles = (page: Page) =>
  page.getByRole('list', { name: 'Your books' }).getByRole('listitem')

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

/** `#/demo` at a place of the select, `still=1` (no cross-fade, the making lands at once). */
async function open(page: Page, place: string) {
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(demo(page)).toBeVisible()
  await expect(part(page)).toHaveCount(1)
}

async function expectAt(page: Page, place: string) {
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await expect(part(page)).toHaveCount(1)
}

/** The cloth's paint in a cell, a little in from its corner (the weave moves it by a shade at most). */
async function clothOf(cell: Locator) {
  const [px] = await pixelsAt(cell, [{ x: 12, y: 12 }])
  return (px ?? []).slice(0, 3)
}

/** The cloth colour a cell's cover is drawn with. */
const clothVar = (cell: Locator) =>
  cell
    .locator('.pk-cover')
    .first()
    .evaluate((el) => (el as HTMLElement).style.getPropertyValue('--cloth'))

const nearColour = (got: number[], want: number[]) =>
  got.length === 3 && got.every((v, i) => Math.abs(v - (want[i] ?? -99)) <= 8)

test.describe('rd-demo X7: the cover`s joins of the walk', () => {
  test('at: the whole book`s Cover cell opens the Cover, its Whole book returns', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await expectAt(page, 'Whole book')
    await coverCell(page, 'Cover').click()
    await expect(faces(page)).toBeVisible()
    await expectAt(page, 'Cover')
    await backTo(page, 'Whole book').click()
    await expect(wholeBook(page)).toBeVisible()
    await expectAt(page, 'Whole book')
    // the session's whole book: its own `‹ Books` (the walk's), not rd-cover's stand-in
    await expect(backTo(page, 'Books')).toBeVisible()
  })

  test('at: Cover, the front endpaper, pages 1–2 by the pagers, then Back to the whole book', async ({
    page,
  }) => {
    await open(page, 'Cover')
    await expect(faces(page)).toBeVisible()
    await coverBar(page).getByRole('button', { name: 'Next spread' }).click()
    await expect(endpaperBar(page).locator('.pk-pager-label')).toHaveText(
      'Front endpaper',
    )
    await expectAt(page, 'Cover')
    await endpaperBar(page).getByRole('button', { name: 'Next spread' }).click()
    await expect(onTable(page)).toHaveAttribute('aria-label', 'Pages 1–2')
    await expectAt(page, 'Spread')
    await backTo(page, 'Whole book').click()
    await expect(wholeBook(page)).toBeVisible()
    await expectAt(page, 'Whole book')
  })

  test('at: the whole book`s back Endpaper cell opens its screen, Whole book returns', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await endpaperCells(page).nth(1).locator('.pk-fp-paper').click()
    await expect(endpaperBar(page).locator('.pk-pager-label')).toHaveText(
      'Back endpaper',
    )
    await expectAt(page, 'Cover')
    await backTo(page, 'Whole book').click()
    await expectAt(page, 'Whole book')
  })

  test('the Cover starts from the session: a title renamed and a spread added are its bar`s', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await barTitle(page).click()
    const field = bar(page).getByRole('textbox', { name: 'Book title' })
    await field.fill('Thailand in summer')
    await field.press('Enter')
    await expect(barTitle(page)).toHaveText('Thailand in summer')
    const last = wholeBook(page)
      .getByRole('list')
      .getByRole('listitem', { name: 'Pages 25–26', exact: true })
    await last.locator('.pk-fp-paper').hover()
    await last
      .getByRole('button', { name: /: Add spread after, Duplicate, Delete$/ })
      .click()
    await page
      .getByRole('menu')
      .getByRole('menuitem', { name: 'Add spread after' })
      .click()
    await expect(bar(page)).toContainText('112 pages')
    await coverCell(page, 'Cover').click()
    await expectAt(page, 'Cover')
    await expect(barTitle(page)).toHaveText('Thailand in summer')
    await expect(bar(page)).toContainText('112 pages')
    await expect(bar(page).locator('.pk-size')).toHaveText(
      '28 × 21 cm112 pages',
    )
    // Back: the session's whole book with the spread added
    await backTo(page, 'Whole book').click()
    await expect(
      wholeBook(page)
        .getByRole('list')
        .getByRole('listitem', { name: /^Pages 27–28/ }),
    ).toBeVisible()
  })

  test('keepBook + stays one: a cover colour picked is the whole book`s cells and the book opened again', async ({
    page,
  }) => {
    await open(page, 'Cover')
    await swatch(page, BLUE).click()
    await expect(swatch(page, BLUE)).toHaveAttribute('aria-pressed', 'true')
    await backTo(page, 'Whole book').click()
    await expectAt(page, 'Whole book')
    // the Cover cell draws the session's cover (DOM) and the Back cover cell paints its cloth (pixels)
    await expect.poll(() => clothVar(coverCell(page, 'Cover'))).toBe(BLUE)
    const back = coverCell(page, 'Back cover')
    const cloth = await clothOf(back)
    expect(nearColour(cloth, BLUE_RGB), `back cover ${String(cloth)}`).toBe(
      true,
    )
    // Books and the book opened again: the same cover
    await backTo(page, 'Books').click()
    await expectAt(page, 'Books')
    const first = tiles(page).first()
    await expect(first.locator('.pk-book-title')).toHaveText(
      'Thailand, summer 2026',
    )
    await first
      .getByRole('button', { name: 'Open Thailand, summer 2026', exact: true })
      .click()
    await expectAt(page, 'Whole book')
    await expect.poll(() => clothVar(coverCell(page, 'Cover'))).toBe(BLUE)
    await coverCell(page, 'Cover').click()
    await expectAt(page, 'Cover')
    await expect(swatch(page, BLUE)).toHaveAttribute('aria-pressed', 'true')
  })
})
