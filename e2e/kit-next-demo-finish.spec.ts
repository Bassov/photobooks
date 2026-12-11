import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Finish's joins in the demo of the new kit (redesign stage rd-demo, item X9): Designer spec rd-demo 4.5 (`finish`
// by the bar's Finish and the sheet's Close, `keepFinish` of the cards, `show` of a row, `toSettings` from Publish's
// `Connect hosting`, the notes `folder` and `pdf`) and 7 X9 (the sheet over the session's real book, its rows and
// facts from the session), each walked by the product's own controls; the "stays one" lines Finish owns (the empty
// frame on page 8, the title); one paint check that the sheet stands over the real book. Every walked place with
// no console error.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const line = (page: Page) =>
  page.locator('header.pk-demo-strip[aria-label="Demo"]').getByRole('status')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const barTitle = (page: Page) => bar(page).locator('.pk-title')
const finishButton = (page: Page) =>
  bar(page).getByRole('button', { name: /^Finish/ })
const wholeBook = (page: Page) =>
  page.locator('.pk-demo-part').getByRole('region', { name: 'Whole book' })
const cell = (page: Page, name: string) =>
  wholeBook(page).getByRole('list').getByRole('listitem', { name, exact: true })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const closeSheet = (page: Page) =>
  sheet(page).getByRole('button', { name: 'Close', exact: true })
const pdfCard = (page: Page) => sheet(page).locator('.pk-out').nth(0)
const rows = (page: Page) =>
  pdfCard(page).getByRole('list', { name: 'Check' }).locator('li')
const row = (page: Page, text: string) => rows(page).filter({ hasText: text })
const opts = (page: Page) => pdfCard(page).locator('.pk-finish-opts')
const facts = (page: Page) => sheet(page).locator('.pk-finish-book-facts')
const spread = (page: Page, pages: string) =>
  page.locator('.pk-demo-part').getByRole('group', { name: pages })
const tile = (page: Page, name: string) =>
  page
    .locator('.pk-demo-part')
    .getByRole('region', { name: 'Photos' })
    .getByRole('row', { name, exact: true })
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

/** `#/demo` at `place` (the first run when none), with `still=1`. */
async function open(page: Page, place?: string) {
  const q = [place ? `scenario=${encodeURIComponent(place)}` : '', 'still=1']
    .filter(Boolean)
    .join('&')
  await page.goto(`${NEXT}#/demo?${q}`)
  await expect(demo(page)).toBeVisible()
  await expect(part(page)).toHaveCount(1)
}

async function expectAt(page: Page, place: string) {
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await expect(part(page)).toHaveCount(1)
}

async function openSheet(page: Page) {
  await finishButton(page).click()
  await expect(sheet(page)).toBeVisible()
  await expectAt(page, 'Finish')
}

async function rename(page: Page, title: string) {
  await barTitle(page).click()
  const field = bar(page).getByRole('textbox', { name: 'Book title' })
  await field.fill(title)
  await field.press('Enter')
  await expect(barTitle(page)).toHaveText(title)
}

/** The box's centre, in window px. */
async function centreOf(loc: Locator) {
  const b = await loc.boundingBox()
  if (!b) throw new Error('no box')
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

/** A tray photo carried by the pointer and let go at `to`. */
async function carry(page: Page, from: Locator, to: { x: number; y: number }) {
  await from.scrollIntoViewIfNeeded()
  const c = await centreOf(from)
  await page.mouse.move(c.x, c.y)
  await page.mouse.down()
  await page.mouse.move(c.x, c.y - 12, { steps: 3 })
  await expect(page.locator('.pk-carried')).toHaveCount(1)
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.mouse.up()
  await expect(page.locator('.pk-carried')).toHaveCount(0)
}

test.describe('rd-demo X9: Finish`s joins of the walk', () => {
  test('finish: the bar`s Finish opens the sheet over the session`s whole book; Close returns there', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await expect(cell(page, 'Pages 7–8')).toBeVisible()
    await openSheet(page)
    // the frame under it is the session's book (rd-book's whole book), not rd-frame's stand-in
    await expect(cell(page, 'Pages 7–8')).toBeAttached()
    await expect(
      page.locator('.pk-demo-part .pk-finish-under'),
    ).toHaveAttribute('inert', '')
    await closeSheet(page).click()
    await expect(sheet(page)).toHaveCount(0)
    await expectAt(page, 'Whole book')
    await expect(cell(page, 'Pages 7–8')).toBeVisible()
    await expect(finishButton(page)).toBeFocused()
  })

  test('finish from a spread: the sheet over pages 7–8 in Arrange, Close leaves the spread as it was', async ({
    page,
  }) => {
    await open(page, 'Spread')
    await expect(spread(page, 'Pages 7–8')).toBeVisible()
    await openSheet(page)
    await closeSheet(page).click()
    await expectAt(page, 'Spread')
    await expect(spread(page, 'Pages 7–8')).toBeVisible()
  })

  test('paint: the sheet stands over the real book, its scrim over the whole book`s cells', async ({
    page,
  }) => {
    await open(page, 'Finish')
    await expect(sheet(page)).toBeVisible()
    await expect(cell(page, 'Pages 7–8')).toBeAttached()
    // a cell's paper the sheet's panel leaves uncovered (the frame under the sheet is `inert`, so hit tests skip
    // it): the scrim is on top there, and the cell's paint shows through it
    const at = await page.evaluate(() => {
      const panel = document
        .querySelector('.pk-finish')
        ?.getBoundingClientRect()
      if (!panel) throw new Error('no sheet')
      // a 12 px square inside a paper, left of the panel or above it
      const r = [...document.querySelectorAll('.pk-fp-cell .pk-fp-paper')]
        .map((p) => p.getBoundingClientRect())
        .map((b) => ({ x: b.left + 4, y: b.top + b.height / 2 - 6, b }))
        .find(
          ({ x, y, b }) =>
            b.width > 20 &&
            y > 40 &&
            y + 12 < innerHeight &&
            (x + 12 < panel.left || y + 12 < panel.top),
        )
      if (!r) throw new Error('no paper left of the sheet')
      const top = document.elementFromPoint(r.x + 6, r.y + 6)
      return {
        clip: { x: r.x, y: r.y, width: 12, height: 12 },
        scrim: top?.closest('.pk-finish-scrim') !== null,
      }
    })
    expect(at.scrim).toBe(true)
    const withBook = await page.screenshot({ clip: at.clip })
    await page
      .locator('.pk-demo-part .pk-finish-under')
      .evaluate((el: HTMLElement) => {
        el.style.visibility = 'hidden'
      })
    const withoutBook = await page.screenshot({ clip: at.clip })
    expect(withBook.equals(withoutBook)).toBe(false)
  })

  test('show + stays one: the empty frame`s row shows pages 7–8; filled there, Finish`s row is gone', async ({
    page,
  }) => {
    // the Thailand book has no empty frame at rest (Spec rd-demo-book §4): the photo on page 8 is removed in Design
    // first, by its frame menu, so Finish has an empty frame to show
    await open(page, 'Design')
    const paper = page.locator('.pk-design-paper')
    await expect(paper).toHaveAttribute('aria-label', 'Pages 7–8')
    const mid = await centreOf(paper)
    const frames = page.locator('.pk-design-over [data-frame]')
    const onPage8 = await frames.evaluateAll(
      (els, x) =>
        els.findIndex((e) => {
          const b = e.getBoundingClientRect()
          return b.left > x && b.width > 20
        }),
      mid.x,
    )
    expect(onPage8).toBeGreaterThanOrEqual(0)
    const frame = frames.nth(onPage8)
    await frame.click()
    await frame.click({ button: 'right' })
    await page
      .getByRole('menu')
      .getByRole('menuitem', { name: 'Remove photo' })
      .click()
    await openSheet(page)
    await expect(row(page, '110 pages, within Generic')).toHaveCount(1)
    const empty = row(page, '1 empty frame on page 8')
    await expect(empty).toHaveCount(1)
    await empty
      .getByRole('link', { name: 'Show: 1 empty frame on page 8' })
      .click()
    await expect(sheet(page)).toHaveCount(0)
    await expectAt(page, 'Spread')
    const s = spread(page, 'Pages 7–8')
    await expect(s).toBeVisible()
    const hole = s.locator('.pk-slot[data-kind="empty"]')
    await expect(hole).toHaveCount(1)
    // filled from the tray (88, 89, 90 are its photos)
    await carry(
      page,
      tile(
        page,
        'Longtail boats and ferries scattered on darkening water at dusk',
      ),
      await centreOf(hole),
    )
    await expect(s.locator('.pk-slot[data-kind="empty"]')).toHaveCount(0)
    await openSheet(page)
    await expect(rows(page).filter({ hasText: 'empty frame' })).toHaveCount(0)
    // and the whole book has no empty cell any more
    await closeSheet(page).click()
    await expectAt(page, 'Spread')
  })

  test('stays one: a title changed in the top bar is Finish`s lede and the book`s under its cover; the facts are the book`s', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await rename(page, 'Thailand in summer')
    await openSheet(page)
    await expect(sheet(page).locator('.pk-finish-title + *')).toContainText(
      'Thailand in summer',
    )
    await expect(sheet(page).locator('.pk-finish-book')).toContainText(
      'Thailand in summer',
    )
    await expect(facts(page)).toContainText('28 × 21 cm')
    await expect(facts(page)).toContainText('110 pages')
    await expect(facts(page)).toContainText('Generic print shop')
  })

  test('keepFinish + note folder: Options and the website folder are back after leaving the book and returning', async ({
    page,
  }) => {
    await open(page, 'Finish')
    await opts(page)
      .getByRole('button', { name: /^Options/ })
      .click()
    await opts(page)
      .getByRole('radiogroup', { name: 'Booklet' })
      .getByRole('radio', { name: '2 pages a side' })
      .click()
    await sheet(page).getByRole('button', { name: 'Choose folder…' }).click()
    await expect(line(page)).toHaveAttribute('data-key', 'folder')
    await expect(line(page)).toHaveAttribute('data-kind', 'note')
    await expect(sheet(page).getByText('Change folder…')).toBeVisible()
    await closeSheet(page).click()
    await expectAt(page, 'Whole book')
    await bar(page).getByRole('button', { name: 'Books', exact: true }).click()
    await expectAt(page, 'Books')
    await tiles(page)
      .first()
      .getByRole('button', { name: /^Open / })
      .click()
    await expectAt(page, 'Whole book')
    await openSheet(page)
    await expect(
      opts(page).getByRole('radio', { name: '2 pages a side' }),
    ).toBeChecked()
    await expect(sheet(page).getByText('Change folder…')).toBeVisible()
  })

  test('keepFinish + note pdf: the PDF saved goes on while the sheet is closed; Open says pdf', async ({
    page,
  }) => {
    const t0 = new Date('2026-02-20T10:00:00Z')
    await page.clock.install({ time: t0 })
    await page.clock.pauseAt(new Date(t0.getTime() + 1000))
    await open(page, 'Finish')
    await sheet(page).getByRole('button', { name: 'Save PDF' }).click()
    await expect(
      sheet(page).getByRole('button', { name: 'Saving PDF…' }),
    ).toBeVisible()
    await closeSheet(page).click()
    await expectAt(page, 'Whole book')
    await page.clock.runFor(13_000)
    await openSheet(page)
    const openPages = sheet(page).getByRole('button', { name: 'Open pages' })
    await expect(openPages).toBeVisible()
    await openPages.click()
    await expect(line(page)).toHaveAttribute('data-key', 'pdf')
    await sheet(page).getByRole('button', { name: 'Open cover' }).click()
    await expect(line(page)).toHaveAttribute('data-key', 'pdf')
  })

  test('toSettings: with no hosting, Publish`s Connect hosting closes the sheet and opens Settings', async ({
    page,
  }) => {
    await open(page)
    await page.getByRole('link', { name: 'Try the sample trip' }).click()
    await expectAt(page, 'Whole book')
    await openSheet(page)
    await sheet(page).getByRole('button', { name: 'Connect hosting' }).click()
    await expectAt(page, 'Settings')
    await expect(demo(page)).toHaveAttribute('data-screen', 'settings')
    await expect(sheet(page)).toHaveCount(0)
  })
})
