import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Settings' joins in the demo of the new kit (redesign stage rd-demo, item X10): Designer spec rd-demo 4.5
// (`toSettings` from Start's and the book's "…" and Finish's `Connect hosting`, `backFromSettings` to where it was
// opened from, `keepSettings` of the section's values, the folder, the hosting key and the print shops, the notes
// `hosting` and `leaves`) and 7 X10, each walked by the product's own controls; the "stays one" lines Settings
// owns (the library's name, hosting on Publish, the shop's name in Finish's facts). Every walked place with no
// console error.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const line = (page: Page) =>
  page.locator('header.pk-demo-strip[aria-label="Demo"]').getByRole('status')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const startMore = (page: Page) =>
  page
    .locator('.pk-demo-part .pk-startbar')
    .getByRole('button', { name: 'More', exact: true })
const bookMore = (page: Page) =>
  bar(page).getByRole('button', { name: 'More', exact: true })
const back = (page: Page, name: 'Books' | 'Back to the book') =>
  page.locator('.pk-set-bar').getByRole('button', { name })
const section = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Settings' }).getByRole('link', { name })
const field = (page: Page, name: string) =>
  page.getByRole('textbox', { name, exact: true })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const facts = (page: Page) => sheet(page).locator('.pk-finish-book-facts')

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

/** The demo at `place` (the first run with none), with no motion between screens. */
async function open(page: Page, place?: string) {
  const q = place ? `scenario=${encodeURIComponent(place)}&still=1` : 'still=1'
  await page.goto(`${NEXT}#/demo?${q}`)
  await expect(demo(page)).toBeVisible()
  await expect(part(page)).toHaveCount(1)
}

async function expectAt(page: Page, place: string) {
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await expect(part(page)).toHaveCount(1)
}

/** The menu's `Settings` from Start's or the book's "…". */
async function settingsFrom(page: Page, more: ReturnType<typeof startMore>) {
  await more.click()
  await page.getByRole('menuitem', { name: 'Settings' }).click()
  await expectAt(page, 'Settings')
}

/** Finish's sheet from the bar's Finish (waits while the book is made). */
async function openSheet(page: Page) {
  await bar(page)
    .getByRole('button', { name: /^Finish/ })
    .click()
  await expect(sheet(page)).toBeVisible()
}

test.describe('Settings’ joins of the walk (rd-demo 4.5, X10)', () => {
  test('backFromSettings: Start’s “…” › Settings, ‹ Books: Books as they were', async ({
    page,
  }) => {
    await open(page, 'Books')
    await settingsFrom(page, startMore(page))
    await expect(
      page.getByRole('heading', { name: 'Library', level: 1 }),
    ).toBeVisible()
    await back(page, 'Books').click()
    await expectAt(page, 'Books')
    await expect(demo(page)).toHaveAttribute('data-screen', 'start')
    await expect(
      page.getByRole('list', { name: 'Your books' }).getByRole('listitem'),
    ).toHaveCount(9)
  })

  test('toSettings, backFromSettings: the book’s “…” › Settings, ‹ Back to the book: the same place', async ({
    page,
  }) => {
    await open(page, 'Spread')
    await settingsFrom(page, bookMore(page))
    await back(page, 'Back to the book').click()
    await expectAt(page, 'Spread')
    await expect(
      page.locator('.pk-demo-part').getByRole('group', { name: 'Pages 7–8' }),
    ).toBeVisible()
  })

  test('keepSettings: the site’s value and the section kept after leaving and returning', async ({
    page,
  }) => {
    await open(page, 'Books')
    await settingsFrom(page, startMore(page))
    await section(page, 'Site').click()
    const title = field(page, 'Site title')
    await title.fill('Islands')
    await title.press('Enter')
    await back(page, 'Books').click()
    await expectAt(page, 'Books')
    await settingsFrom(page, startMore(page))
    await section(page, 'Site').click()
    await expect(field(page, 'Site title')).toHaveValue('Islands')
  })

  test('hosting: Finish’s Connect hosting › a key connected (note hosting) › back: the book, the sheet closed, Publish connected', async ({
    page,
  }) => {
    await open(page)
    await page.getByRole('link', { name: 'Try the sample trip' }).click()
    await expectAt(page, 'Whole book')
    await openSheet(page)
    await sheet(page).getByRole('button', { name: 'Connect hosting' }).click()
    await expectAt(page, 'Settings')
    await field(page, 'Account ID').fill('0f3a9c51e2b74d0a8c66f1e9d3b241c2')
    await field(page, 'Bucket').fill('thailand-books')
    await field(page, 'Access key ID').fill('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
    await field(page, 'Secret access key').fill('b'.repeat(64))
    await field(page, 'Site address').fill('photos.example.com')
    await page.locator('.pk-set-foot .pk-btn').click()
    await expect(line(page)).toHaveAttribute('data-key', 'hosting')
    await expect(line(page)).toHaveText(
      'The demo does not call Cloudflare. The check answered as a good key would.',
    )
    await back(page, 'Back to the book').click()
    await expectAt(page, 'Whole book')
    await expect(sheet(page)).toHaveCount(0)
    await openSheet(page)
    await expect(
      sheet(page).getByRole('button', { name: 'Connect hosting' }),
    ).toHaveCount(0)
    await expect(
      sheet(page).getByRole('button', { name: 'Publish', exact: true }),
    ).toBeVisible()
  })

  test('hosting forgotten in Settings: Publish reads Connect hosting', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await settingsFrom(page, bookMore(page))
    await section(page, 'Hosting').click()
    await page.getByRole('button', { name: 'Forget key…' }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Forget key', exact: true })
      .click()
    await expect(field(page, 'Account ID')).toBeVisible()
    await back(page, 'Back to the book').click()
    await expectAt(page, 'Whole book')
    await openSheet(page)
    await expect(
      sheet(page).getByRole('button', { name: 'Connect hosting' }),
    ).toBeVisible()
  })

  test('leaves: a link that leaves Polka stays in the demo and names its host', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await settingsFrom(page, bookMore(page))
    await section(page, 'Hosting').click()
    await page.getByRole('button', { name: 'Forget key…' }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Forget key', exact: true })
      .click()
    await page
      .getByRole('link', { name: /^Cloudflare’s page about R2 tokens/ })
      .click()
    await expect(line(page)).toHaveAttribute('data-key', 'leaves')
    await expect(line(page)).toHaveText(
      'This link leaves Polka for developers.cloudflare.com. The demo stays here.',
    )
    expect(page.context().pages()).toHaveLength(1)
    await expect(page).toHaveURL(/#\/demo/)
    await expectAt(page, 'Settings')
  })

  test('stays one: the library folder changed in Settings › Library is Start’s', async ({
    page,
  }) => {
    await open(page, 'Books')
    await expect(page.locator('.pk-demo-part .pk-bookshead-t')).toContainText(
      'Polka',
    )
    await settingsFrom(page, startMore(page))
    await page.getByRole('button', { name: 'Change folder…' }).click()
    await page
      .getByRole('dialog', { name: 'Change the library folder?' })
      .getByRole('button', { name: 'Choose a folder…' })
      .click()
    await expect(page.getByText('Books are now kept in Albums')).toBeVisible()
    await back(page, 'Books').click()
    await expectAt(page, 'Books')
    await expect(page.locator('.pk-demo-part .pk-bookshead-t')).toContainText(
      'Albums',
    )
  })

  test('stays one: the shop for new books changed in Settings is a new book’s, in Finish’s facts', async ({
    page,
  }) => {
    await open(page, 'Books')
    await settingsFrom(page, startMore(page))
    await section(page, 'Print shops').click()
    const forNew = page.locator('.pk-demo-part .pk-select-btn')
    await forNew.click()
    await page
      .getByRole('listbox')
      .getByRole('option', { name: 'Lulu Photo book' })
      .click()
    await expect(forNew).toHaveText('Lulu Photo book')
    await back(page, 'Books').click()
    await expectAt(page, 'Books')
    await page.locator('.pk-demo-part .pk-bookshead-new').click()
    await expect(demo(page)).toHaveAttribute('data-screen', 'book')
    await openSheet(page)
    await expect(facts(page)).toContainText('Lulu Photo book')
  })
})
